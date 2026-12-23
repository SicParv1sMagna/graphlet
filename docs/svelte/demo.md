# Svelte Demo

Graphlet Svelte demo is deployed as a standalone application.

[Open Svelte Demo](https://sicparv1smagna.github.io/graphlet/demo/svelte/)

The demo shows:

- enum nodes
- Svelte component mapping
- typed transitions
- payload
- context updates
- history
- back navigation
- reset
- runtime debug panel
- an asynchronous guard on Profile → Done

On Profile, Continue starts `goTo(Done)`. The screen reads pending state with `const state = useGraph(graph)` and `state.snapshot.pending`, which stays reactive. While the check is waiting, Continue is disabled and Cancel stays available. Cancel calls `graph.cancelPending()`. A refused check and a thrown check stay on Profile and can be retried. `state.event` is `null` until `init`.
