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
[[node, nextNodes]];
```

Example:

```ts
[
  ["step1", ["step2", "step3"]],
  ["step2", []],
  ["step3", []]
];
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
["login", "profile", ({ context }) => context.authorized];
```

A guard receives `{ from, to, context, signal }` and allows the transition only when it returns `true`. The return type is `boolean | Promise<boolean>`. A function that returns a `Promise` can be asynchronous even without the `async` keyword.

```ts
type MaybePromise<T> = T | Promise<T>;

type GuardParams<Node, Context = undefined> = {
  readonly signal: AbortSignal;
  readonly from: Node;
  readonly to: Node;
  readonly context: Context;
};
```

`GuardParams.signal` is required when you construct guard arguments yourself. Graphlet always supplies a signal. A synchronous guard still returns `boolean`.

There is one `guards` option. There are no `asyncGuards`, `goToAsync` or `nextAsync` APIs.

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

These inspection methods can run guards again. They do not change `pending` and they do not run middleware. When a matching guard can return a `Promise`, the result is `MaybePromise<boolean>`.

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
type GraphSnapshot<Node, Context = undefined> = {
  pending: boolean;
  current: Node;
  next: Node[];
  context: Context;
  history: Node[];
};
```

`pending` is `true` while `goTo()` or `next()` is waiting on a guard that returned a `Promise`. Inspection methods do not set it.

`next` lists structural next nodes. Guards do not filter this list. Use `getAvailableNext()` for currently allowed targets.

Manual `GraphSnapshot` fixtures must include `pending`.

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

Returns next nodes whose guards currently pass. Outgoing edges are checked in order. The result is `MaybePromise<Node[]>` when a matching guard can return a `Promise`.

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
];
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

The edge must exist and the guard, if any, must pass. This check does not run middleware and does not change `pending`.

```ts
graph.canGo("step1", "step2");
```

With a stored `as const` guards tuple and a pair of known literal nodes, the return type is exact:

```ts
const guards = [
  ["step1", "step2", () => true],
  [
    "step2",
    "step3",
    ({ signal }) =>
      fetch("/api/ready", { signal }).then((response) => response.ok)
  ]
] as const;

const graph = new Graph(
  [
    ["step1", ["step2"]],
    ["step2", ["step3"]],
    ["step3", []]
  ] as const,
  { guards }
);

graph.canGo("step1", "step2");
// boolean

graph.canGo("step2", "step3");
// Promise<boolean>
```

A dynamic `from` or `to` is `MaybePromise<boolean>`.

## canGoTo

Checks if a transition from the current node to the target node is currently allowed.

```ts
graph.canGoTo("step2");
```

## goTo

Moves to another node if the transition is allowed.

The result is `MaybePromise<GoToResult<...>>` when the target or the stored guards can involve an asynchronous check. A synchronous early refusal, such as a missing edge or `TRANSITION_PENDING`, can still return immediately.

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

If another `goTo()` or `next()` is already waiting on a guard:

```ts
{
  ok: false,
  reason: "TRANSITION_PENDING",
  from: "step1",
  to: "step2"
}
```

If the wait is cancelled:

```ts
{
  ok: false,
  reason: "TRANSITION_CANCELLED",
  from: "step1",
  to: "step2"
}
```

Failure reasons:

```ts
"UNKNOWN_NODE";
"TRANSITION_NOT_ALLOWED";
"GUARD_REJECTED";
"TRANSITION_PENDING";
"TRANSITION_CANCELLED";
"MIDDLEWARE_REJECTED";
```

A result with `ok: false` is a refused transition. A thrown error or a rejected guard `Promise` is not converted into that result: the call throws, `pending` returns to `false`, and the current node stays unchanged.

Middleware runs only after the edge and guard checks pass. Calling `goTo()`, `next()`, `setContext()`, `back()`, `clearHistory()`, `reset()` or `disposePlugins()` from inside middleware throws `Cannot mutate graph while middleware is running`.

In potentially asynchronous places, use `await`.

## next

Moves to the only currently allowed next node. Outgoing edges are checked in order.

The result is `MaybePromise<NextResult<...>>` when a guard on the current node can return a `Promise`. A synchronous early refusal can still return immediately.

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
"TERMINAL_NODE";
"NO_AVAILABLE_TRANSITIONS";
"AMBIGUOUS_TRANSITION";
"TRANSITION_PENDING";
"TRANSITION_CANCELLED";
"MIDDLEWARE_REJECTED";
```

See [Inspection](/guide/inspection).

## isPending

Returns whether `goTo()` or `next()` is waiting on a guard that returned a `Promise`.

```ts
graph.isPending();
```

## cancelPending

Cancels the current wait. Returns `true` when a pending check was cancelled, otherwise `false`.

```ts
graph.cancelPending();
```

The waiting `goTo()` or `next()` resolves with `TRANSITION_CANCELLED`. A late guard result cannot change the graph, even if that operation ignored `signal`. Subscribers receive `pending` with `false`.

## getContext

Returns current context.

```ts
graph.getContext();
```

## setContext

Updates context. A pending check is cancelled. Direct mutation of the stored context object does not notify the graph and does not cancel the wait.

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

Moves to previous node in history. A successful `back()` cancels a pending check.

```ts
graph.back();
```

## clearHistory

Clears history and keeps only the current node. A pending check is cancelled.

```ts
graph.clearHistory();
```

## reset

Returns graph to initial node and resets history. A pending check is cancelled.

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

```ts
type PendingEvent<Node> = {
  type: "pending";
  current: Node;
  pending: boolean;
};

type GraphEvent<Node, Payload = unknown, Context = undefined> =
  | PendingEvent<Node>
  | TransitionEvent<Node, Payload>
  | ResetEvent<Node>
  | InitEvent<Node>
  | ContextUpdateEvent<Node, Context>
  | BackEvent<Node>
  | HistoryClearEvent<Node>;
```

A listener that subscribed during a wait receives `init` with the current `snapshot.pending`. Nested notifications deliver snapshots in queue order. If a subscriber throws, the remaining listeners still run, then the first error is rethrown. After commit, the current node, history and `pending: false` are already stored.

An exhaustive `switch` on `GraphEvent` must handle `"pending"`.

Plugin subscriptions use the same events. See [Plugins](/guide/plugins#subscribing-to-events) and [Subscriptions](/guide/subscriptions).

## Migration

- Add `pending: boolean` to every manual `GraphSnapshot` fixture.
- Handle `"pending"` in exhaustive `GraphEvent` switches.
- Handle `"TRANSITION_PENDING"` and `"TRANSITION_CANCELLED"` wherever failure reasons are listed or switched.
- Keep synchronous guards returning `boolean`. Use `await` when a call can return a `Promise`.
- Preserve guard tuples with `as const` or `as const satisfies GuardEntries<...>`. A wide annotation can lose `canGo()` inference.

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
