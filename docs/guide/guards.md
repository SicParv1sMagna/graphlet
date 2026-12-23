# Guards

A guard decides whether an existing edge can be used right now.

The graph still describes which transitions exist. A guard adds a runtime check on top of that edge, usually based on context. The same `guards` list can mix synchronous and asynchronous checks. There is no separate `asyncGuards` option, and there are no `goToAsync` or `nextAsync` methods.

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
      [
        "profile",
        "done",
        ({ context, signal }) =>
          fetch("/api/profile", { signal }).then(
            (response) => context.verified && response.ok
          )
      ]
    ]
  }
);
```

Each guard entry has this shape:

```ts
[from, to, guard];
```

The edge `from -> to` must already exist in the graph. Each existing edge can have at most one guard.

Keep the tuple with `as const` (or `as const satisfies GuardEntries<Node, Context>`) when you want `canGo()` to keep a precise return type for a known pair of literal nodes. A widely annotated `guards` array can lose that inference.

```ts
import { Graph, type GuardEntries } from "@graphlet/core";

const guards = [
  ["login", "profile", ({ context }) => context.authorized],
  [
    "profile",
    "done",
    ({ signal }) =>
      fetch("/api/profile", { signal }).then((response) => response.ok)
  ]
] as const satisfies GuardEntries<Node, Context>;
```

## Guard function

A guard receives the current transition, context and abort signal.

```ts
({ from, to, context, signal }) => boolean | Promise<boolean>;
```

A function that returns a `Promise` can be asynchronous even without the `async` keyword. The example above returns `fetch(...).then(...)`.

The transition is allowed only when the guard returns `true`.

```ts
["login", "profile", ({ context }) => context.authorized];
```

A synchronous guard still returns `boolean`. Graphlet does not wrap that value in a `Promise`.

Graphlet always passes `signal`. When you call a guard yourself, `GuardParams.signal` is required. Pass `signal` into `fetch` or another abortable operation so `cancelPending()`, `setContext()`, `reset()`, a successful `back()` and `clearHistory()` can stop the wait.

Graphlet does not pass payload to guards. Guards are evaluated from the current node, target node, current context and signal. For a check that runs on every transition and can read payload, see [Middleware](/guide/middleware).

If an edge has no guard, the transition is allowed as soon as the edge exists.

Inspection methods such as `canGo()` and `getAvailableNext()` also run guards. They can call the same guard again. They do not set `pending` and they do not run middleware. Do not start a network check from a render path that calls those methods on every update.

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

When the matching guard is asynchronous, wait for the result:

```ts
const allowed = await graph.canGoTo("done");

const result = await graph.goTo("done");

if (!result.ok) {
  result.reason;
  // "GUARD_REJECTED" when the guard returned false
}
```

A result with `ok: false` is a refused transition. A thrown error or a rejected `Promise` is different: `goTo()` and `next()` throw, `pending` returns to `false`, and the current node stays unchanged.

```ts
try {
  await graph.goTo("done");
} catch (error) {
  // The guard threw or its Promise rejected.
}
```

Failed transitions do not change history. A synchronous refusal does not notify subscribers. After an asynchronous check has started, subscribers receive `pending` with `true`, then `pending` with `false` when the check refuses or throws.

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

## Cancel a pending check

Only `goTo()` and `next()` set `pending`, and only when a guard returns a `Promise`.

```ts
const pending = graph.goTo("done");

graph.isPending();
// true

graph.cancelPending();
// true

await pending;
// {
//   ok: false,
//   reason: "TRANSITION_CANCELLED",
//   from: "profile",
//   to: "done"
// }
```

`cancelPending()` aborts the signal, returns `TRANSITION_CANCELLED` to the waiting call, and ignores a late guard result even if that operation ignored `signal`. The current node does not change.

A second `goTo()` or `next()` while a check is running returns `TRANSITION_PENDING` and does not emit a new event.

`setContext()`, `reset()`, a successful `back()` and `clearHistory()` also cancel a pending check. Mutating a context object in place does not notify the graph and does not cancel the wait. Call `setContext()` when the new context must invalidate the check.

## Failure reasons

`goTo()` can fail for these reasons:

```ts
"UNKNOWN_NODE";
"TRANSITION_NOT_ALLOWED";
"GUARD_REJECTED";
"TRANSITION_PENDING";
"TRANSITION_CANCELLED";
"MIDDLEWARE_REJECTED";
```

`TRANSITION_NOT_ALLOWED` means the edge does not exist.

`GUARD_REJECTED` means the edge exists, but the guard blocked it.

`TRANSITION_PENDING` means another `goTo()` or `next()` is already waiting on a guard.

`TRANSITION_CANCELLED` means `cancelPending()`, `setContext()`, `reset()`, a successful `back()` or `clearHistory()` stopped the wait.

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

When the stored `guards` tuple is known and both nodes are literal, `canGo()` keeps a precise type: `boolean` for a synchronous guard, `Promise<boolean>` for a guard that always returns `Promise<boolean>`. A dynamic `from` or `to` is `MaybePromise<boolean>`.

## Next nodes and available next nodes

`getNext()` returns every structural next node.

```ts
graph.getNext();
// ["login", "profile"]
```

`getAvailableNext()` returns only the next nodes whose guards currently pass. It checks outgoing edges in order.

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

Guards are evaluated against the current context. After `setContext()`, the same edge can become allowed or blocked. `setContext()` also cancels a pending check.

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

`back()` and `reset()` do not run guards. They do cancel a pending check.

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

`createReactGraph()` and `createComponentGraph()` accept `guards` and pass them to `Graph`.

See also [Guards, middleware and plugins](/guide/plugins#guards-middleware-and-plugins).
