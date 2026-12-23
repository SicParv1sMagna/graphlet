# Plugins

A plugin observes a Graphlet graph from construction until `disposePlugins()`.

Plugins are optional. A graph with no `plugins` option runs as before.

See the [Plugin API](/api/plugins) and the [plugin examples](/examples/plugins).

## Introduction

A plugin is a named object with a `setup` function. Graphlet calls `setup` while `new Graph()` is still running and passes a read-only view of the graph. `setup` may subscribe to events and may return a cleanup function.

Plugins cover work that should not decide whether a transition is allowed: logging, analytics, debugging, monitoring and other integrations. Guards and middleware still decide whether `goTo()` and `next()` commit. A plugin only sees state and events.

The same plugin runs in any environment that can construct a `Graph`. It does not import React or Svelte, and the adapters do not need to know the plugin exists.

## Basic usage

```ts
import { Graph, definePlugin } from "@graphlet/core";

const logger = definePlugin({
  name: "logger",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      console.log(event.type, snapshot.current);
    });
  }
});

const graph = new Graph(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ] as const,
  {
    initial: "welcome",
    plugins: [logger]
  }
);

graph.goTo("profile");
```

`definePlugin()` returns the object you pass in. It does not register the plugin. Registration happens only through `plugins` on the graph.

The argument to `setup` is a `PluginAPI`, not the `Graph` instance. The examples name that argument `graph` because that is the value the plugin is allowed to use.

During construction the logger subscription receives an `init` event. `goTo("profile")` then delivers a `transition` event.

## Creating a plugin

```ts
const plugin = definePlugin({
  name: "my-plugin",

  setup(graph) {
    // Initialize plugin
  }
});
```

`name` identifies the plugin. `hasPlugin()` and `getPlugins()` use it exactly, including case. A name must be a non-empty string. A name that is only whitespace is rejected. Two plugins on the same graph cannot share a name.

`setup` runs once for that graph, in array order. Use it to read the initial state and to subscribe. Return nothing, or return a cleanup function. Any other return value is rejected.

A plain object with `name` and `setup` is also a valid plugin. `definePlugin()` is the helper that keeps the object typed.

## Plugin API

`setup` receives a frozen `PluginAPI`.

| Method          | Return type                    | Description                                                                                                |
| --------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `current()`     | `Node`                         | Returns the current node.                                                                                  |
| `getSnapshot()` | `GraphSnapshot<Node, Context>` | Returns a new snapshot. `next` and `history` are copies. `context` is the stored context value.            |
| `getContext()`  | `Readonly<Context>`            | Returns the stored context. The type is readonly. The value is not frozen and is not deeply copied.        |
| `getHistory()`  | `Node[]`                       | Returns a copy of the history.                                                                             |
| `getNodes()`    | `Node[]`                       | Returns a copy of the nodes, in entry order.                                                               |
| `getEdges()`    | `Array<[Node, Node]>`          | Returns a copy of the edges.                                                                               |
| `subscribe()`   | `PluginCleanup`                | Subscribes to graph events and returns an unsubscribe function. The listener runs immediately with `init`. |

`PluginAPI` does not include `goTo()`, `next()`, `setContext()`, `back()`, `reset()`, `clearHistory()` or `disposePlugins()`. A plugin cannot accept or reject a transition through this interface. Application code that still holds the `Graph` instance can.

`getContext()` is typed as `Readonly<Context>`. That type stops assignment through the reference in TypeScript. It does not freeze the object, and nested objects stay mutable. `getSnapshot().context` is typed as `Context` and is the same stored value. Mutating it changes what the graph stores and does not emit a `context` event.

`getHistory()`, `getNodes()`, `getEdges()` and the snapshot's `next` and `history` arrays are copies. Mutating them does not change the graph.

## Subscribing to events

```ts
const plugin = definePlugin({
  name: "event-listener",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      switch (event.type) {
        case "init":
          break;

        case "transition":
          break;

        case "context":
          break;

        case "back":
          break;

        case "reset":
          break;

        case "history.clear":
          break;
      }
    });
  }
});
```

`subscribe()` calls the listener before it returns:

```ts
{
  type: "init",
  current: Node
}
```

That call happens inside `setup`, before the constructor returns, and before plugins later in the array run `setup`. Each subscription receives its own `init`. Earlier plugins are not notified again when a later plugin subscribes.

The listener arguments are `(snapshot, event)`. `snapshot` is the state after the change. `event` is a `GraphEvent`:

```ts
type GraphEvent<Node, Payload = unknown, Context = undefined> =
  | { type: "init"; current: Node }
  | { type: "pending"; current: Node; pending: boolean }
  | { type: "transition"; from: Node; to: Node; payload?: Payload }
  | {
      type: "context";
      current: Node;
      previousContext: Context;
      context: Context;
    }
  | { type: "back"; from: Node; to: Node }
  | { type: "reset"; from: Node; to: Node }
  | { type: "history.clear"; current: Node };
```

A successful `goTo()` or `next()` emits `transition`. The event object includes `payload`, which is `undefined` when the caller omitted it. `setContext()` emits `context`. A successful `back()` emits `back`. `clearHistory()` emits `history.clear`. `reset()` emits `reset`. `reset()` restores the initial node and history. It does not replace context.

A synchronous refusal does not emit an event. That includes an unknown node, a missing edge, a rejected guard, rejected middleware and a rejected `next()`. After an asynchronous guard has started, a refusal, throw or cancel emits `pending` with `false`. A failed `back()` does not emit an event.

Event shapes are the same ones described in [Subscriptions](/guide/subscriptions).

## Plugin cleanup

```ts
const plugin = definePlugin({
  name: "custom-plugin",

  setup(graph) {
    const unsubscribe = graph.subscribe((snapshot) => {
      console.log(snapshot.current);
    });

    return () => {
      unsubscribe();
    };
  }
});
```

Return a function from `setup` when the plugin allocates something Graphlet does not track. `disposePlugins()` runs that function.

Subscriptions created with the plugin `subscribe()` are tracked. `disposePlugins()` removes them even when `setup` does not return their unsubscribe function. Calling that function yourself removes the listener early. Returning it as well is safe: disposal removes each tracked subscription once.

`disposePlugins()` disposes plugins in reverse registration order. Inside one plugin, tracked subscriptions are removed first, then the returned cleanup runs.

```ts
graph.disposePlugins();
graph.disposePlugins();
```

The second call does nothing. Cleanup is not run again.

Disposal clears the plugin registry before cleanup functions run. After `disposePlugins()`, including when a cleanup throws, `getPlugins()` is empty. The current node, context, history, guards and middleware stay unchanged. Listeners registered with `graph.subscribe()` on the `Graph` instance stay registered. The graph can still transition. Disposed plugins are not installed again.

::: tip External resources
Graphlet does not track timers, DOM listeners, sockets or other resources a plugin creates. Release them in the cleanup function.
:::

Calling `subscribe()` on a disposed plugin API throws `InvalidPluginError`. Calling `disposePlugins()` from inside middleware throws `Cannot mutate graph while middleware is running`, and the plugins stay registered.

## Configurable plugins

Close over options in a factory. Call the factory for each graph that should get its own plugin.

```ts
import { definePlugin } from "@graphlet/core";

interface LoggerOptions {
  prefix?: string;
  enabled?: boolean;
}

export function logger(options: LoggerOptions = {}) {
  const { prefix = "[Graphlet]", enabled = true } = options;

  return definePlugin({
    name: "logger",

    setup(graph) {
      if (!enabled) return;

      return graph.subscribe((snapshot, event) => {
        console.log(prefix, event.type, snapshot.current);
      });
    }
  });
}
```

```ts
const graph = new Graph(entries, {
  plugins: [
    logger({
      prefix: "[Checkout]"
    })
  ]
});
```

When `enabled` is `false`, `setup` returns nothing and no listener is registered. The plugin is still registered under its name until `disposePlugins()`.

Two `logger()` calls both use the name `"logger"`. Putting both on one graph throws `DuplicatePluginError`. Give configurable variants different names when they must be installed together.

## Multiple plugins

```ts
const graph = new Graph(entries, {
  plugins: [logger(), analytics(), monitor()]
});
```

`logger`, `analytics` and `monitor` stand for plugin factories defined by the application. Each call returns one plugin. [Examples](/examples/plugins) shows complete factories.

Graphlet checks every plugin before calling any `setup`. It then calls `setup` from first to last. `disposePlugins()` runs cleanup from last to first.

A listener subscribed by an earlier plugin runs its `init` event before a later plugin's `setup`. Later graph events are delivered to all current listeners in subscription order. Plugin listeners subscribed during construction run before a listener added later with `graph.subscribe()`.

## TypeScript

`definePlugin<Node, Payload, Context>()` types the plugin API and the events it receives.

```ts
import { Graph, definePlugin } from "@graphlet/core";

enum Step {
  Welcome = "welcome",
  Profile = "profile",
  Done = "done"
}

type Payload = {
  source: "button" | "link";
};

type Context = {
  userId: string;
};

const audit = definePlugin<Step, Payload, Context>({
  name: "audit",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      const userId = snapshot.context.userId;

      switch (event.type) {
        case "transition": {
          const source = event.payload;
          console.log(event.from, event.to, source, userId);
          break;
        }

        case "context": {
          console.log(event.previousContext.userId, event.context.userId);
          break;
        }

        case "init":
        case "back":
        case "reset":
        case "history.clear":
          console.log(event.type, graph.current());
          break;
      }
    });
  }
});

const graph = new Graph<Step, Payload, Context>(
  [
    [Step.Welcome, [Step.Profile]],
    [Step.Profile, [Step.Done]],
    [Step.Done, []]
  ],
  {
    initial: Step.Welcome,
    context: {
      userId: "user-1"
    },
    plugins: [audit]
  }
);
```

`audit` can be passed to any `Graph<Step, Payload, Context>`. The generic parameter order is `Node`, then `Payload`, then `Context`. That matches `Graph<Node, Payload, Context>`.

`definePlugin()` defaults are `Node = unknown`, `Payload = unknown` and `Context = unknown`. `Graph` defaults `Context` to `undefined`. Pass `Context` explicitly when the graph stores a context value.

## Error handling

::: warning Names must be unique
A repeated name throws `DuplicatePluginError` (`Plugin already registered: <name>`) before any `setup` runs.
:::

```ts
import { DuplicatePluginError, InvalidPluginError } from "@graphlet/core";
```

```ts
new Graph(entries, {
  plugins: [
    { name: "logger", setup() {} },
    { name: "logger", setup() {} }
  ]
});
// DuplicatePluginError: Plugin already registered: logger
```

An empty name, including a whitespace-only name, throws `InvalidPluginError` with `Plugin name cannot be empty`.

A plugin whose `setup` is not a function throws `InvalidPluginError` with `Plugin "<name>" must have a setup function`.

If `setup` returns a value other than `undefined` or a function, Graphlet throws `InvalidPluginError` with `Plugin "<name>" returned an invalid cleanup`. Subscriptions that plugin already created are removed. Plugins that were set up earlier are disposed in reverse order. The constructor throws, so the caller does not receive a graph.

If `setup` throws, that error propagates after the same rollback. Plugins earlier in the array have their cleanup run. The original error is what the caller sees when rollback cleanup succeeds.

```ts
new Graph(entries, {
  plugins: [
    {
      name: "first",
      setup: () => cleanup
    },
    {
      name: "broken",
      setup() {
        throw new Error("Setup failed");
      }
    }
  ]
});
// throws Error: Setup failed
// cleanup from "first" has run
```

If a cleanup throws, Graphlet still runs the remaining cleanup functions. It then throws an `AggregateError`.

- `disposePlugins()` uses the message `Plugin cleanup failed`. The registry is already clear.
- A `setup` failure whose own subscription cleanup also throws uses `Plugin "<name>" initialization failed`.
- A `setup` failure whose rollback of earlier plugins also throws uses `Plugin initialization and cleanup failed`.

`AggregateError` is the standard JavaScript error. `@graphlet/core` does not export a plugin-specific aggregate type. `errors` lists every failure that was collected.

A throw inside a listener during `init` fails `setup`, so installation rolls back and the constructor throws. A throw inside a listener after the graph exists does not undo the transition that already committed, and listeners that have not run yet are skipped.

## Best practices

- Give each plugin one job.
- Use a stable, descriptive name. Names are exact and unique per graph.
- Prefer a factory when a plugin takes options or keeps its own state. Call the factory once per graph if that state lives in the closure. Reusing one plugin object shares the closure between graphs, because each graph calls `setup` on that same object.
- Release timers, DOM listeners and other external resources in the cleanup function.
- Do not mutate context objects from a plugin. Use `setContext()` from application code so a `context` event is emitted.
- Do not log secrets held in context or payload.
- Listeners run synchronously on the graph operation. Keep them short.
- Catch failures from external integrations inside the listener.

## Guards, middleware and plugins

| Capability                   | Guards                | Middleware                  | Plugins         |
| ---------------------------- | --------------------- | --------------------------- | --------------- |
| Scope                        | Individual transition | Forward transition requests | Graph lifecycle |
| Access to context            | Yes                   | Yes                         | Yes             |
| Access to transition payload | No                    | Yes                         | Through events  |
| Can reject transitions       | Yes                   | Yes                         | No              |
| Used by `canGo()`            | Yes                   | No                          | No              |
| Used by `getAvailableNext()` | Yes                   | No                          | No              |
| Receives graph events        | No                    | No                          | Yes             |
| Supports cleanup             | No                    | No                          | Yes             |

A guard is attached to one edge. `canGo()`, `canGoTo()` and `getAvailableNext()` all consult it. It sees `{ from, to, context, signal }` and does not see the payload.

Middleware runs for `goTo()` and `next()` after the edge and guard have allowed the move. It sees `from`, `to`, `context`, `payload` and `source`. It does not run for inspection, `back()`, `reset()`, `clearHistory()` or `setContext()`. It can reject the transition. It is not consulted by `canGo()` or `getAvailableNext()`.

A plugin covers the graph lifetime: setup, events and cleanup. It can read context and, on a `transition` event, the payload. Other events do not carry a payload. It cannot reject a transition.

Use a guard when one edge needs a yes or no that inspection methods should agree with. Use middleware when every forward transition needs one more check, especially a check that reads the payload. Use a plugin to observe the graph or to attach work that must be released later.

`goTo()` and `next()` share the commit path. Rejection stops before it.

`goTo()`:

```txt
goTo()
  |-- unknown node ---------------- UNKNOWN_NODE        (no event)
  |-- missing edge ---------------- TRANSITION_NOT_ALLOWED (no event)
  |-- guard does not return true -- GUARD_REJECTED       (no transition event)
  v
middleware
  |-- a function does not return true -- MIDDLEWARE_REJECTED (no event)
  v
commit current node
  v
append history
  v
notify subscribers
```

`next()` asks for the currently allowed next nodes first. Guards are applied there, in edge order. If none remain, the result is `TERMINAL_NODE` or `NO_AVAILABLE_TRANSITIONS`, not `GUARD_REJECTED`. If more than one remains, the result is `AMBIGUOUS_TRANSITION`. Middleware runs only when exactly one target remains. A synchronous rejection does not notify subscribers. After an asynchronous check has started, refusal emits `pending` with `false`. Success uses the same commit, history and notify steps as `goTo()`.

`back()`, `reset()`, `setContext()` and `clearHistory()` do not run guards or middleware. A failed `back()` returns `EMPTY_HISTORY` and does not notify. Every successful one of these calls notifies subscribers.

Plugin listeners are not a later pass. They are subscribers registered through the plugin API, and they run inside that single notify loop, in subscription order.

## React and Svelte

Plugins belong to the core `Graph` runtime.

`createReactGraph()` and `createComponentGraph()` accept `plugins` and pass them to `Graph`.

See [React Adapter](/api/react) and [Svelte Adapter](/api/svelte).
