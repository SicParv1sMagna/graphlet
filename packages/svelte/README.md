# @graphlet/svelte

Svelte adapter for Graphlet.

## Documentation

Full documentation: https://sicparv1smagna.github.io/graphlet/svelte/getting-started.html

## Installation

```bash
npm install @graphlet/core @graphlet/svelte
```

Requires Svelte 5.

## Basic usage

```svelte
<script lang="ts">
  import { GraphOutlet, useGraph } from "@graphlet/svelte";

  import { graph } from "./graph";

  const graphState = useGraph(graph);
</script>

<p>{graphState.snapshot.current}</p>

<GraphOutlet {graph} />
```

```ts
import { createComponentGraph } from "@graphlet/svelte";

enum FlowNode {
  Welcome = "welcome",
  Profile = "profile",
  Done = "done"
}

export const graph = createComponentGraph()(
  [
    [FlowNode.Welcome, [FlowNode.Profile]],
    [FlowNode.Profile, [FlowNode.Done]],
    [FlowNode.Done, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Done]: DoneScreen
    }
  }
);
```

## API

### createComponentGraph

Creates a graph with Svelte component mapping.

```ts
const graph = createComponentGraph<Payload, Context>()(entries, {
  initial,
  context,
  guards,
  middleware,
  plugins,
  components
});
```

`createSvelteGraph` and `createComponentGraph` are the same function. Every option except `components` is passed to `Graph`.

### GraphOutlet

Renders the component mapped to the current node.

```svelte
<GraphOutlet {graph} />
```

It passes `graph` and `snapshot` to the rendered component.

### useGraph

Subscribes to graph updates during component initialization.

```svelte
<script lang="ts">
  const graphState = useGraph(graph);
</script>

<pre>{JSON.stringify(graphState.snapshot, null, 2)}</pre>
```

Read `snapshot` and `event` from the returned object. Destructuring them
(`const { snapshot } = useGraph(graph)`) copies the current value and will not
update.

If the graph is a prop whose identity can change, pass a getter so the
subscription follows the current value:

```svelte
const graphState = useGraph(() => graph);
```

## Links

- Documentation: https://sicparv1smagna.github.io/graphlet/svelte/getting-started.html
- Demo: https://sicparv1smagna.github.io/graphlet/demo/svelte/
- GitHub: https://github.com/sicparv1smagna/graphlet
