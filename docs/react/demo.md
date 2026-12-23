# React Demo

Graphlet React demo is deployed as a standalone application.

[Open React Demo](https://sicparv1smagna.github.io/graphlet/demo/react/)

The demo shows:

- enum nodes
- React component mapping
- typed transitions
- payload
- context updates
- history
- back navigation
- reset
- runtime debug panel
- graph visualization
- an asynchronous guard on Review → Success

On Review, Continue starts `goTo(Success)`. The screen reads pending state with `const { snapshot } = useGraph(graph)`. While `snapshot.pending` is `true`, Continue is disabled and Cancel stays available. Cancel calls `graph.cancelPending()`. A refused check and a thrown check stay on Review and can be retried. `event` from `useGraph` is `null` until `init`.

Choose Plan with an explicit `goTo(Plan)`. That edge has no guard.
