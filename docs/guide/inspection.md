# State inspection

Graphlet can answer questions about the current runtime state without moving.

These checks are useful for UI: hide a back button, disable a next button, or show a finished or blocked screen.

Availability checks can run guards again. They do not change `pending` and they do not run middleware. Do not start a network check from a render path that calls `canGo()`, `canNext()` or `getAvailableNext()` on every update.

## Check the current node

```ts
import { Graph } from "@graphlet/core";

type Node = "welcome" | "profile" | "payment" | "done";

const graph = new Graph<Node>(
  [
    ["welcome", ["profile"]],
    ["profile", ["payment"]],
    ["payment", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome"
  }
);
```

```ts
graph.current();
// "welcome"

graph.is("welcome");
// true

graph.is("profile");
// false
```

## Initial node

`getInitial()` returns the node the graph started on.

```ts
graph.getInitial();
// "welcome"
```

`isInitial()` is `true` while the current node is that initial node.

```ts
graph.isInitial();
// true

graph.goTo("profile");

graph.isInitial();
// false

graph.reset();

graph.isInitial();
// true
```

## Terminal and blocked nodes

A terminal node has no outgoing edges.

```ts
graph.isTerminal();
// false

graph.isTerminal("done");
// true
```

`isTerminal()` looks at the graph structure. Guards do not change it.

A blocked node has outgoing edges, but none of them can be used right now.

```ts
const blocked = new Graph(
  [
    ["welcome", ["profile"]],
    ["profile", []]
  ] as const,
  {
    guards: [["welcome", "profile", () => false]]
  }
);

blocked.isTerminal();
// false

blocked.isBlocked();
// true

blocked.hasAvailableNext();
// false
```

A terminal node is not blocked.

```ts
graph.isBlocked("done");
// false
```

See [Guards](/guide/guards).

## Available next nodes

`hasAvailableNext()` is `true` when at least one next node is currently allowed.

```ts
graph.hasAvailableNext();
// true
```

`getNext()` returns structural neighbours. Guards do not filter that list.

`canNext()` is `true` only when exactly one next node is currently allowed. That is the case when `next()` can move. `next()` checks outgoing edges in order.

```ts
graph.canNext();
// true
```

If two or more next nodes are allowed, `canNext()` is `false`. The caller has to choose a target with `goTo()`.

```ts
const branching = new Graph([
  ["a", ["b", "c"]],
  ["b", []],
  ["c", []]
] as const);

branching.canNext();
// false
```

Guards can reduce a branch to a single allowed target:

```ts
const gated = new Graph(
  [
    ["a", ["b", "c"]],
    ["b", []],
    ["c", []]
  ] as const,
  {
    guards: [["a", "b", () => false]]
  }
);

gated.getAvailableNext();
// ["c"]

gated.canNext();
// true
```

## Previous node and visited nodes

```ts
graph.getPrevious();
// undefined

graph.goTo("profile");

graph.getPrevious();
// "welcome"

graph.hasVisited("welcome");
// true

graph.hasVisited("payment");
// false
```

These helpers read the current history. After `back()` or `clearHistory()`, a node that is no longer in history is not visited.

See [History](/guide/history).

## Move to the only next node

`next()` moves when exactly one next node is currently allowed.

```ts
graph.reset();

graph.current();
// "welcome"

graph.next();
// {
//   ok: true,
//   from: "welcome",
//   to: "profile",
//   current: "profile"
// }
```

With payload:

```ts
graph.next({
  source: "button"
});
```

A successful `next()` updates history and emits a `transition` event, the same way `goTo()` does. When a guard returns a `Promise`, `next()` first emits `pending` with `true`. After commit, `snapshot.pending` is `false`.

## Failed next

When `next()` cannot choose a single target, the graph stays on the current node.

```ts
branching.next();
// {
//   ok: false,
//   reason: "AMBIGUOUS_TRANSITION",
//   from: "a",
//   available: ["b", "c"]
// }
```

From a terminal node:

```ts
graph.reset();
graph.goTo("profile");
graph.goTo("payment");
graph.goTo("done");

graph.next();
// {
//   ok: false,
//   reason: "TERMINAL_NODE",
//   from: "done",
//   available: []
// }
```

From a blocked node:

```ts
blocked.next();
// {
//   ok: false,
//   reason: "NO_AVAILABLE_TRANSITIONS",
//   from: "welcome",
//   available: []
// }
```

Failed `next()` calls do not change history. A synchronous refusal does not notify subscribers. After an asynchronous check has started, subscribers receive `pending` with `true`, then `pending` with `false`.

When a guard can return a `Promise`, `await` the inspection or `next()` result.

## Failure reasons

`next()` can fail for these reasons:

```ts
"TERMINAL_NODE";
"NO_AVAILABLE_TRANSITIONS";
"AMBIGUOUS_TRANSITION";
"TRANSITION_PENDING";
"TRANSITION_CANCELLED";
"MIDDLEWARE_REJECTED";
```

`TERMINAL_NODE` means the current node has no outgoing edges.

`NO_AVAILABLE_TRANSITIONS` means outgoing edges exist, but every guard currently rejects them.

`AMBIGUOUS_TRANSITION` means more than one next node is currently allowed.

`TRANSITION_PENDING` means another `goTo()` or `next()` is already waiting on a guard.

`TRANSITION_CANCELLED` means the wait was cancelled.

`MIDDLEWARE_REJECTED` means one next node was allowed, but [middleware](/guide/middleware) blocked the move. Inspection does not run middleware.

A thrown guard error is not one of these reasons. `next()` throws, and `pending` returns to `false`.

## React and Svelte

Inspection and `next()` belong to the core `Graph` runtime.

Screens receive `graph` from `GraphOutlet`, so they can call these methods directly.
