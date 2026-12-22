# Graph

`Graph` is the core runtime class.

```ts
import { Graph } from "@graphlet/core";

const graph = new Graph(
  [
    ["step1", ["step2"]],
    ["step2", []]
  ] as const,
  {
    initial: "step1"
  }
);
```

## Constructor

```ts
new Graph(entries, options);
```

## Entries

```ts
[
  [node, nextNodes]
]
```

Example:

```ts
[
  ["step1", ["step2", "step3"]],
  ["step2", []],
  ["step3", []]
]
```

## Options

```ts
{
  initial?: Node;
  context?: Context;
  guards?: Array<[from, to, guard]>;
  middleware?: Array<(params) => boolean>;
  plugins?: Array<GraphPlugin>;
}
```

Guard entries:

```ts
[
  "login",
  "profile",
  ({ context }) => context.authorized
]
```

A guard receives `{ from, to, context }` and allows the transition only when it returns `true`.

See [Guards](/guide/guards).

A middleware function receives the transition that is about to commit:

```ts
{
  from: Node;
  to: Node;
  context: Context;
  payload: Payload | undefined;
  source: "goTo" | "next";
}
```

Functions run in registration order. The transition commits only when every function returns `true`. Any other return value rejects it. Middleware does not run for inspection, `back()` or `reset()`.

See [Middleware](/guide/middleware).

`plugins` is an optional list of plugins. Each plugin's `setup` runs during construction, from first to last. An omitted `plugins` option installs nothing.

See [Plugins](/guide/plugins) and [Plugin API](/api/plugins).

## current

Returns the current node.

```ts
graph.current();
```

## is

Checks if the current node is the given node.

```ts
graph.is("step1");
```

## getInitial

Returns the initial node.

```ts
graph.getInitial();
```

## isInitial

Checks if the current node is the initial node.

```ts
graph.isInitial();
```

## isTerminal

Checks if a node has no outgoing edges. Defaults to the current node.

Guards are ignored.

```ts
graph.isTerminal();
graph.isTerminal("step2");
```

## isBlocked

Checks if a node has outgoing edges, but none of them are currently allowed. Defaults to the current node.

A terminal node is not blocked.

```ts
graph.isBlocked();
graph.isBlocked("step1");
```

## canNext

Checks if `next()` can move. This is `true` only when exactly one next node is currently allowed.

```ts
graph.canNext();
```

## hasAvailableNext

Checks if a node has at least one currently allowed next node. Defaults to the current node.

```ts
graph.hasAvailableNext();
graph.hasAvailableNext("step1");
```

## getSnapshot

Returns the current runtime snapshot.

```ts
graph.getSnapshot();
```

Snapshot shape:

```ts
{
  current: Node;
  next: Node[];
  context: Context;
  history: Node[];
}
```

`next` lists structural next nodes. Guards do not filter this list. Use `getAvailableNext()` for currently allowed targets.

## getNodes

Returns all nodes.

```ts
graph.getNodes();
```

## getNext

Returns structural next nodes.

```ts
graph.getNext();
graph.getNext("step3");
```

This list ignores guards.

## getAvailableNext

Returns next nodes whose guards currently pass.

```ts
graph.getAvailableNext();
graph.getAvailableNext("step3");
```

## getEdges

Returns all edges.

```ts
graph.getEdges();
```

Example:

```ts
[
  ["step1", "step2"],
  ["step1", "step3"]
]
```

## hasNode

Checks if a node exists.

```ts
graph.hasNode("step1");
```

## hasEdge

Checks if a structural edge exists. Guards are ignored.

```ts
graph.hasEdge("step1", "step2");
```

## assertNode

Throws if a node does not exist.

```ts
graph.assertNode("step1");
```

## canGo

Checks if a transition from one node to another is currently allowed.

The edge must exist and the guard, if any, must pass. This check does not run middleware.

```ts
graph.canGo("step1", "step2");
```

## canGoTo

Checks if a transition from the current node to the target node is currently allowed.

```ts
graph.canGoTo("step2");
```

## goTo

Moves to another node if the transition is allowed.

```ts
graph.goTo("step2");
```

With payload:

```ts
graph.goTo("step2", {
  source: "button"
});
```

Success result:

```ts
{
  ok: true,
  from: "step1",
  to: "step2",
  current: "step2",
  payload: {
    source: "button"
  }
}
```

Failure result:

```ts
{
  ok: false,
  reason: "TRANSITION_NOT_ALLOWED",
  from: "step1",
  to: "step5"
}
```

If the edge exists but the guard returns `false`:

```ts
{
  ok: false,
  reason: "GUARD_REJECTED",
  from: "login",
  to: "profile"
}
```

If the edge and guard allow the transition, but middleware does not return `true`:

```ts
{
  ok: false,
  reason: "MIDDLEWARE_REJECTED",
  from: "welcome",
  to: "profile"
}
```

Failure reasons:

```ts
"UNKNOWN_NODE"
"TRANSITION_NOT_ALLOWED"
"GUARD_REJECTED"
"MIDDLEWARE_REJECTED"
```

Middleware runs only after the other three checks pass. Calling `goTo()`, `next()`, `setContext()`, `back()`, `clearHistory()`, `reset()` or `disposePlugins()` from inside middleware throws `Cannot mutate graph while middleware is running`.

## next

Moves to the only currently allowed next node.

```ts
graph.next();
```

With payload:

```ts
graph.next({
  source: "button"
});
```

Success result is the same as `goTo()`:

```ts
{
  ok: true,
  from: "step1",
  to: "step2",
  current: "step2",
  payload: {
    source: "button"
  }
}
```

Failure result:

```ts
{
  ok: false,
  reason: "AMBIGUOUS_TRANSITION",
  from: "step1",
  available: ["step2", "step3"]
}
```

If one next node is allowed, but middleware does not return `true`:

```ts
{
  ok: false,
  reason: "MIDDLEWARE_REJECTED",
  from: "step1",
  available: ["step2"]
}
```

Failure reasons:

```ts
"TERMINAL_NODE"
"NO_AVAILABLE_TRANSITIONS"
"AMBIGUOUS_TRANSITION"
"MIDDLEWARE_REJECTED"
```

See [Inspection](/guide/inspection).

## getContext

Returns current context.

```ts
graph.getContext();
```

## setContext

Updates context.

```ts
graph.setContext(nextContext);
```

Or with updater:

```ts
graph.setContext((ctx) => ({
  ...ctx,
  completed: [...ctx.completed, graph.current()]
}));
```

## getHistory

Returns visited nodes.

```ts
graph.getHistory();
```

## getPrevious

Returns the previous node in history, or `undefined` when there is none.

```ts
graph.getPrevious();
```

## hasVisited

Checks if a node is in the current history.

```ts
graph.hasVisited("step1");
```

After `back()` or `clearHistory()`, a node that is no longer in history is not visited.

## canGoBack

Checks if `back()` can be called successfully.

```ts
graph.canGoBack();
```

## back

Moves to previous node in history.

```ts
graph.back();
```

## clearHistory

Clears history and keeps only the current node.

```ts
graph.clearHistory();
```

## reset

Returns graph to initial node and resets history.

```ts
graph.reset();
```

## subscribe

Subscribes to graph changes.

```ts
const unsubscribe = graph.subscribe((snapshot, event) => {
  console.log(snapshot);
  console.log(event);
});

unsubscribe();
```

Plugin subscriptions use the same events. See [Plugins](/guide/plugins#subscribing-to-events).

## hasPlugin

Returns whether a plugin with this exact name is currently registered.

```ts
graph.hasPlugin("logger");
```

The result is `true` after construction when that name was installed, and `false` when it was not or after `disposePlugins()`.

## getPlugins

Returns the names of the plugins that are still registered, in registration order.

```ts
graph.getPlugins();
// ["logger", "analytics"]
```

The array is a copy. Changing it does not add or remove plugins.

## disposePlugins

Runs plugin cleanup and unregisters every plugin.

```ts
graph.disposePlugins();
```

Cleanup runs in reverse registration order. Subscriptions created through the plugin API are removed. Listeners registered with `graph.subscribe()` stay in place.

A second call does nothing. The current node, context, history, guards and middleware are left as they are. The graph can still transition. Disposed plugins are not installed again.

Calling it from inside middleware throws `Cannot mutate graph while middleware is running`. The plugins stay registered.

See [Plugin cleanup](/guide/plugins#plugin-cleanup).