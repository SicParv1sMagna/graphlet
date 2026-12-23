# Core Concepts

Graphlet is based on a small set of concepts.

## Graph entries

A graph is defined as an array of entries.

```ts
const entries = [
  ["idle", ["active"]],
  ["active", ["done"]],
  ["done", []]
] as const;
```

Every entry has this shape:

```ts
[node, nextNodes];
```

## Node

A node is a value in your graph.

Most applications use strings or enums:

```ts
type Node = "idle" | "active" | "done";
```

or:

```ts
enum FlowNode {
  Idle = "idle",
  Active = "active",
  Done = "done"
}
```

## Edge

An edge is a connection from one node to another.

```ts
["idle", ["active", "cancelled"]];
```

This means:

```txt
idle -> active
idle -> cancelled
```

## Current node

The runtime keeps track of the current node.

```ts
graph.current();
graph.is("idle");
```

Graphlet can also inspect the initial node, terminal nodes, blocked nodes and currently allowed next nodes. See [Inspection](/guide/inspection).

## Transition

A transition moves the runtime from the current node to another node.

```ts
graph.goTo("active");
```

The transition succeeds only if there is an edge from the current node to the target node, the guard for that edge, if any, returns `true`, and every middleware function returns `true`.

When exactly one next node is currently allowed, `next()` can move without naming the target.

```ts
graph.next();
```

## Payload

Payload is optional data passed with a transition.

```ts
graph.goTo("active", {
  source: "button"
});
```

Graphlet does not interpret payload. It passes payload to middleware, transition events and result objects.

## Context

Context is user-defined data stored in the graph runtime.

```ts
graph.getContext();
graph.setContext(nextContext);
```

Graphlet does not interpret context.

## Guard

A guard is a function attached to an edge.

```ts
["login", "profile", ({ context }) => context.authorized];
```

The same tuple can return `boolean` or `Promise<boolean>`. The edge still exists. The guard decides whether `goTo()` can use it with the current context.

```ts
graph.canGoTo("profile");
graph.getAvailableNext();
```

See [Guards](/guide/guards).

## Middleware

Middleware is a list of functions that run on every `goTo()` and `next()` after the edge and guard have allowed the transition.

```ts
({ from, to, context, payload, source }) => true;
```

The transition commits only when every function returns `true`. Middleware does not affect `canGo()` or `getAvailableNext()`.

See [Middleware](/guide/middleware).

## Plugin

A plugin observes the graph from construction until `disposePlugins()`.

```ts
definePlugin({
  name: "logger",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      console.log(event.type, snapshot.current);
    });
  }
});
```

A plugin does not accept or reject transitions. See [Plugins](/guide/plugins).

## History

Graphlet stores visited nodes.

```ts
graph.getHistory();
graph.back();
```

This is useful for screen flows, wizards and multi-step interfaces.

## Subscriptions

Graphlet can notify listeners when runtime state changes.

```ts
const unsubscribe = graph.subscribe((snapshot, event) => {
  console.log(snapshot, event);
});
```
