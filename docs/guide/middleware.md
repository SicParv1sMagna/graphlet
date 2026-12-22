# Middleware

Middleware runs after a transition is already allowed.

The graph still describes which edges exist. A [guard](/guide/guards) decides whether one edge can be used. Middleware then sees every `goTo()` and `next()` that passed that check, and can still reject the move.

Use it for checks that are not tied to one edge: confirmation, a global policy, or reading the transition payload.

Middleware is synchronous. It does not run during inspection, `back()` or `reset()`.

## Create a graph with middleware

```ts
import { Graph } from "@graphlet/core";

type Node = "welcome" | "profile" | "done";

type Payload = {
  confirmed: boolean;
};

type Context = {
  authorized: boolean;
};

const graph = new Graph<Node, Payload, Context>(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    context: {
      authorized: false
    },
    middleware: [
      ({ context }) => context.authorized,
      ({ payload }) => payload?.confirmed === true
    ]
  }
);
```

`middleware` is an array of functions. Graphlet runs them in registration order.

## Middleware function

A middleware function receives the transition that is about to commit.

```ts
({ from, to, context, payload, source }) => boolean
```

```ts
{
  from: Node;
  to: Node;
  context: Context;
  payload: Payload | undefined;
  source: "goTo" | "next";
}
```

`source` is `"goTo"` when the call was `goTo()`, and `"next"` when the call was `next()`.

The transition continues only when the function returns `true`. Any other value rejects it, including `false`, `undefined` and a Promise.

Context is the current context at call time. After `setContext()`, the next transition sees the new value.

```ts
graph.next();
// { ok: false, reason: "MIDDLEWARE_REJECTED", ... }

graph.setContext({
  authorized: true
});

graph.next({
  confirmed: true
});
// { ok: true, ... }
```

Graphlet does not interpret payload. It passes the same value the caller gave to `goTo()` or `next()`. Guards do not receive payload.

If `middleware` is omitted or empty, an allowed transition commits immediately.

## Several functions

Every function must return `true`.

```ts
middleware: [
  () => true,
  () => false,
  () => true
]
```

Graphlet stops at the first function that does not return `true`. Later functions are not called.

## Rejected transition

When middleware rejects `goTo()`, the graph stays on the current node.

```ts
graph.current();
// "welcome"

graph.goTo("profile");
// {
//   ok: false,
//   reason: "MIDDLEWARE_REJECTED",
//   from: "welcome",
//   to: "profile",
//   payload: undefined
// }

graph.current();
// "welcome"
```

`next()` uses the same reason and still reports the target that was selected.

```ts
graph.next();
// {
//   ok: false,
//   reason: "MIDDLEWARE_REJECTED",
//   from: "welcome",
//   available: ["profile"],
//   payload: undefined
// }
```

A rejected transition does not change history and does not notify subscribers.

The payload from the call is still returned on the failure result.

```ts
graph.goTo("profile", {
  confirmed: false
});
// {
//   ok: false,
//   reason: "MIDDLEWARE_REJECTED",
//   from: "welcome",
//   to: "profile",
//   payload: {
//     confirmed: false
//   }
// }
```

## When middleware runs

Graphlet checks the transition before calling middleware.

1. The target node must exist.
2. The edge must exist.
3. The guard for that edge, if any, must return `true`.
4. Middleware runs.
5. The transition commits.

An unknown node, a missing edge or a rejected guard never calls middleware.

```ts
graph.goTo("done");
// { ok: false, reason: "TRANSITION_NOT_ALLOWED", ... }
```

`canGo()`, `canGoTo()`, `canNext()`, `getAvailableNext()` and `getSnapshot()` do not run middleware. A target can look available and still be rejected when `goTo()` or `next()` runs.

`back()`, `reset()`, `clearHistory()` and `setContext()` do not run middleware.

## Reads and writes inside middleware

The current node is still `from` while middleware runs. Reads such as `current()` and `getSnapshot()` see that state.

Mutating the graph from inside middleware throws.

```ts
new Graph(entries, {
  middleware: [
    () => {
      graph.next();
      return true;
    }
  ]
});

graph.next();
// Error: Cannot mutate graph while middleware is running
```

`goTo()`, `next()`, `setContext()`, `back()`, `clearHistory()`, `reset()` and `disposePlugins()` are blocked for the duration of the call. The current node stays unchanged.

If a middleware function throws, the lock is released and the graph stays on the current node. A later `goTo()` or `next()` can run.

## React and Svelte

Middleware belongs to the core `Graph` runtime.

`createReactGraph()` and `createComponentGraph()` currently pass `initial` and `context` only. Register middleware on `Graph` itself.

See also [Guards, middleware and plugins](/guide/plugins#guards-middleware-and-plugins).
