# Svelte Getting Started

The Svelte adapter maps graph nodes to Svelte components.

Unlike component-as-node approaches, Graphlet uses stable node IDs such as strings or enums. This makes snapshots, history and debug output readable in development and production.

Requires Svelte 5.

## Install

```bash
npm install @graphlet/core @graphlet/svelte
```

## Define nodes

You can use strings directly, but enums are convenient for larger flows.

```ts
export enum FlowNode {
  Welcome = "welcome",
  Profile = "profile",
  Plan = "plan",
  Review = "review",
  Success = "success"
}
```

## Create a Svelte graph

```ts
import { createComponentGraph } from "@graphlet/svelte";

import { FlowNode } from "./nodes";

const graph = createComponentGraph()(
  [
    [FlowNode.Welcome, [FlowNode.Profile]],
    [FlowNode.Profile, [FlowNode.Plan]],
    [FlowNode.Plan, [FlowNode.Review]],
    [FlowNode.Review, [FlowNode.Plan, FlowNode.Success]],
    [FlowNode.Success, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Plan]: PlanScreen,
      [FlowNode.Review]: ReviewScreen,
      [FlowNode.Success]: SuccessScreen
    }
  }
);
```

## Render the current node

```svelte
<script lang="ts">
  import { GraphOutlet } from "@graphlet/svelte";

  import { graph } from "./graph";
</script>

<GraphOutlet {graph} />
```

## Navigate inside components

`GraphOutlet` passes `graph` and `snapshot` to the current component.

```svelte
<script lang="ts">
  import { FlowNode } from "./nodes";

  let { graph } = $props();
</script>

<button type="button" onclick={() => graph.goTo(FlowNode.Profile)}>
  Start
</button>
```

The component decides when to move to another node.

Graphlet only checks if the target node is allowed by the graph.

## Subscribe inside components

Use `useGraph` when the component needs reactive access to context, history or events.

```svelte
<script lang="ts">
  import { useGraph } from "@graphlet/svelte";

  let { graph } = $props();

  const graphState = useGraph(() => graph);
</script>

<pre>
  {JSON.stringify(
    {
      snapshot: graphState.snapshot,
      event: graphState.event
    },
    null,
    2
  )}
</pre>
```

Read `snapshot` and `event` from the object `useGraph` returns. Destructuring them once copies the current value and will not update.

Pass a getter (`() => graph`) when `graph` is a prop. A module-level graph can be passed directly: `useGraph(graph)`.

## Guards, middleware and plugins

`createComponentGraph()` accepts `guards`, `middleware` and `plugins` and forwards them to `Graph`. See [Guards](/guide/guards), [Middleware](/guide/middleware) and [Plugins](/guide/plugins).
