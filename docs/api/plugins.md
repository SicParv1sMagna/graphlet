# Plugin API

Plugins are public types and one helper from `@graphlet/core`. `Graph` installs them. `PluginManager` is internal and is not exported.

```ts
import {
  definePlugin,
  DuplicatePluginError,
  InvalidPluginError
} from "@graphlet/core";

import type {
  GraphOptions,
  GraphPlugin,
  MiddlewareParams,
  PluginAPI,
  PluginCleanup
} from "@graphlet/core";
```

Behavior, events and examples live in the [Plugins](/guide/plugins) guide.

## definePlugin

```ts
function definePlugin<Node = unknown, Payload = unknown, Context = unknown>(
  plugin: GraphPlugin<Node, Payload, Context>
): GraphPlugin<Node, Payload, Context>;
```

| Parameter | Meaning                                               |
| --------- | ----------------------------------------------------- |
| `Node`    | Node type. Default `unknown`.                         |
| `Payload` | Transition payload. Default `unknown`.                |
| `Context` | Context stored on the graph. Default `unknown`.       |
| `plugin`  | Plugin object. The function returns that same object. |

`Graph<Node, Payload, Context>` defaults `Context` to `undefined`. Pass `Context` when the graph stores one. The helper does not validate `name` or `setup`. `new Graph()` does that while installing `plugins`.

```ts
const logger = definePlugin({
  name: "logger",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      console.log(event.type, snapshot.current);
    });
  }
});
```

## GraphPlugin

```ts
type GraphPlugin<Node, Payload = unknown, Context = undefined> = {
  readonly name: string;

  readonly setup: (
    graph: PluginAPI<Node, Payload, Context>
  ) => void | PluginCleanup;
};
```

| Property | Description                                                                     |
| -------- | ------------------------------------------------------------------------------- |
| `name`   | Exact plugin name. It must be a non-empty string and unique on the graph.       |
| `setup`  | Called once, with a frozen `PluginAPI`. Returns nothing, or a cleanup function. |

## PluginAPI

```ts
type PluginAPI<Node, Payload = unknown, Context = undefined> = {
  readonly current: () => Node;
  readonly getSnapshot: () => GraphSnapshot<Node, Context>;
  readonly getContext: () => Readonly<Context>;
  readonly getHistory: () => Node[];
  readonly getNodes: () => Node[];
  readonly getEdges: () => Array<[Node, Node]>;
  readonly subscribe: (
    listener: GraphListener<Node, Payload, Context>
  ) => PluginCleanup;
};
```

| Method          | Return type                    | Description                                                                                               |
| --------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `current()`     | `Node`                         | Current node.                                                                                             |
| `getSnapshot()` | `GraphSnapshot<Node, Context>` | New snapshot. `next` and `history` are copies. `context` is the stored value, not a deep copy.            |
| `getContext()`  | `Readonly<Context>`            | Stored context. Readonly is a type constraint. The object is not frozen and nested values are not copied. |
| `getHistory()`  | `Node[]`                       | Copy of the history.                                                                                      |
| `getNodes()`    | `Node[]`                       | Copy of the nodes, in entry order.                                                                        |
| `getEdges()`    | `Array<[Node, Node]>`          | Copy of the edges.                                                                                        |
| `subscribe()`   | `PluginCleanup`                | Adds a listener, emits `init` immediately, and returns an unsubscribe function.                           |

The listener is `(snapshot, event) => void`. `event` is `GraphEvent<Node, Payload, Context>`.

This interface has no transition or context mutators. See [Plugin API](/guide/plugins#plugin-api) in the guide.

## PluginCleanup

```ts
type PluginCleanup = () => void;
```

A function returned from `setup`, or the function returned by `PluginAPI.subscribe()`. `disposePlugins()` runs plugin cleanup and removes subscriptions created with the plugin API.

## GraphOptions.plugins

```ts
type GraphOptions<Node, Context = undefined, Payload = unknown> = {
  initial?: Node;
  context?: Context;
  guards?: GuardEntries<Node, Context>;
  middleware?: ReadonlyArray<
    (params: MiddlewareParams<Node, Payload, Context>) => boolean
  >;
  plugins?: ReadonlyArray<GraphPlugin<Node, Payload, Context>>;
};
```

`plugins` is optional. The constructor uses `options.plugins ?? []`, so a missing option installs nothing and `getPlugins()` is `[]`.

Plugins are validated, then `setup` runs from first to last. See [Graph](/api/graph) for `hasPlugin()`, `getPlugins()` and `disposePlugins()`.

The middleware function type is not exported under its own name. `MiddlewareParams` is exported.

## Plugin errors

```ts
import { DuplicatePluginError, InvalidPluginError } from "@graphlet/core";
```

Both extend `GraphError`.

### DuplicatePluginError

```ts
new DuplicatePluginError(name);
// Plugin already registered: <name>
```

Thrown when `plugins` contains the same name twice. Validation runs before `setup`.

### InvalidPluginError

Thrown when a plugin is not usable.

| Situation                                            | Message                                       |
| ---------------------------------------------------- | --------------------------------------------- |
| `name` is not a string, or is empty or whitespace    | `Plugin name cannot be empty`                 |
| `setup` is not a function                            | `Plugin "<name>" must have a setup function`  |
| `setup` returns a non-function value                 | `Plugin "<name>" returned an invalid cleanup` |
| `subscribe()` is used after that plugin was disposed | `Plugin "<name>" has been disposed`           |

A failed `setup` throws the original error after earlier plugins are disposed. If cleanup during that rollback also throws, the caller receives an `AggregateError`.

| Message                                    | When                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------ |
| `Plugin "<name>" initialization failed`    | That plugin's `setup` failed and cleaning its subscriptions also failed. |
| `Plugin initialization and cleanup failed` | `setup` failed and disposing earlier plugins also failed.                |
| `Plugin cleanup failed`                    | One or more cleanup functions threw during `disposePlugins()`.           |

`AggregateError.errors` contains each collected failure. Remaining cleanup functions still run.
