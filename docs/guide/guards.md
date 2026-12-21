# Guards

A guard decides whether an existing edge can be used right now.

The graph still describes which transitions exist. A guard adds a runtime check on top of that edge, usually based on context.

## Create a graph with guards

```ts
import { Graph } from "@graphlet/core";

type Node = "welcome" | "login" | "profile" | "done";

type Context = {
  authorized: boolean;
  verified: boolean;
};

const graph = new Graph<Node, unknown, Context>(
  [
    ["welcome", ["login", "profile"]],
    ["login", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    context: {
      authorized: false,
      verified: false
    },
    guards: [
      ["welcome", "login", ({ context }) => !context.authorized],
      ["welcome", "profile", ({ context }) => context.authorized],
      ["login", "profile", ({ context }) => context.authorized],
      ["profile", "done", ({ context }) => context.verified]
    ]
  }
);
```

Each guard entry has this shape:

```ts
[from, to, guard]
```

The edge `from -> to` must already exist in the graph.

## Guard function

A guard receives the current transition and context.

```ts
({ from, to, context }) => boolean
```

The transition is allowed only when the guard returns `true`.

```ts
["login", "profile", ({ context }) => context.authorized]
```

Graphlet does not pass payload to guards. Guards are evaluated from the current node, target node and current context. For a check that runs on every transition and can read payload, see [Middleware](/guide/middleware).

If an edge has no guard, the transition is allowed as soon as the edge exists.

## Rejected transition

When a guard returns `false`, `goTo()` fails and the graph stays on the current node.

```ts
graph.current();
// "welcome"

graph.goTo("profile");
// {
//   ok: false,
//   reason: "GUARD_REJECTED",
//   from: "welcome",
//   to: "profile"
// }

graph.current();
// "welcome"
```

Failed transitions do not change history and do not notify subscribers.

Payload is still returned on the failure result.

```ts
graph.goTo("profile", {
  source: "button"
});
// {
//   ok: false,
//   reason: "GUARD_REJECTED",
//   from: "welcome",
//   to: "profile",
//   payload: {
//     source: "button"
//   }
// }
```

## Failure reasons

`goTo()` can fail for four reasons:

```ts
"UNKNOWN_NODE"
"TRANSITION_NOT_ALLOWED"
"GUARD_REJECTED"
"MIDDLEWARE_REJECTED"
```

`TRANSITION_NOT_ALLOWED` means the edge does not exist.

`GUARD_REJECTED` means the edge exists, but the guard blocked it.

`MIDDLEWARE_REJECTED` means the edge and guard allowed the transition, but [middleware](/guide/middleware) blocked it. Guards run first. A rejected guard does not call middleware.

## Check transitions

`canGo()` and `canGoTo()` check both the edge and the guard.

```ts
graph.canGoTo("login");
// true

graph.canGoTo("profile");
// false
```

Use `hasEdge()` when you only need to know whether the edge exists.

```ts
graph.hasEdge("welcome", "profile");
// true

graph.canGo("welcome", "profile");
// false
```

## Next nodes and available next nodes

`getNext()` returns every structural next node.

```ts
graph.getNext();
// ["login", "profile"]
```

`getAvailableNext()` returns only the next nodes whose guards currently pass.

```ts
graph.getAvailableNext();
// ["login"]
```

Snapshots still use structural next nodes:

```ts
graph.getSnapshot().next;
// ["login", "profile"]
```

Use `getAvailableNext()` when the UI should hide or disable blocked transitions.

`hasAvailableNext()`, `canNext()`, `isBlocked()` and `next()` also use currently allowed next nodes. See [Inspection](/guide/inspection).

## Guards and context

Guards are evaluated against the current context. After `setContext()`, the same edge can become allowed or blocked.

```ts
graph.canGoTo("profile");
// false

graph.setContext((ctx) => ({
  ...ctx,
  authorized: true
}));

graph.canGoTo("profile");
// true

graph.canGoTo("login");
// false
```

## Back and reset

`back()` and `reset()` do not run guards.

```ts
graph.goTo("login");
graph.back();

graph.current();
// "welcome"
```

Guards apply to `goTo()`, `next()`, `canGo()`, `canGoTo()`, `canNext()`, `getAvailableNext()`, `hasAvailableNext()` and `isBlocked()`.

## Constructor errors

Graphlet throws if a guard cannot be registered.

Unknown node:

```ts
new Graph(entries, {
  guards: [["welcome", "unknown", () => true]]
});
// UnknownNodeError
```

Missing edge:

```ts
new Graph(entries, {
  guards: [["welcome", "done", () => true]]
});
// InvalidGuardEdgeError
```

Duplicate guard for the same edge:

```ts
new Graph(entries, {
  guards: [
    ["welcome", "login", () => true],
    ["welcome", "login", () => false]
  ]
});
// DuplicateGuardError
```

Each edge can have at most one guard.

## React and Svelte

Guards belong to the core `Graph` runtime.

`createReactGraph()` and `createComponentGraph()` currently pass `initial` and `context` only. Register guards on `Graph` itself.

See also [Guards, middleware and plugins](/guide/plugins#guards-middleware-and-plugins).
