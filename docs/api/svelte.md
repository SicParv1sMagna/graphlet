# Svelte Adapter API

The Svelte adapter exports a small set of helpers for Svelte 5.

```ts
import { createComponentGraph, GraphOutlet, useGraph } from "@graphlet/svelte";
```

## createComponentGraph

Creates a graph with Svelte component mapping.

```ts
const graph = createComponentGraph<Payload, Context>()(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", ["welcome"]]
  ] as const,
  {
    initial: "welcome",
    context: {
      name: ""
    },
    components: {
      welcome: WelcomeScreen,
      profile: ProfileScreen,
      done: DoneScreen
    }
  }
);
```

The API is curried so you can provide payload and context types first.

```ts
createComponentGraph<Payload, Context>()(...);
```

## GraphOutlet

Renders the component mapped to the current node.

```svelte
<GraphOutlet {graph} />
```

It passes `graph` and `snapshot` to the rendered component.

```svelte
<script lang="ts">
  let { graph } = $props();
</script>

<button type="button" onclick={() => graph.reset()}>Reset</button>
```

## useGraph

Subscribes to graph updates. Call it during component initialization.

```svelte
<script lang="ts">
  const graphState = useGraph(graph);
</script>

<pre>{JSON.stringify(graphState.snapshot, null, 2)}</pre>
```

Use it inside screens when you need reactive access to context, history or the last event.

```svelte
<script lang="ts">
  import { useGraph } from "@graphlet/svelte";

  let { graph } = $props();

  const graphState = useGraph(() => graph);
</script>

<pre>{JSON.stringify(graphState.snapshot.context, null, 2)}</pre>
```

`useGraph(graph)` tracks a stable graph reference, such as a graph created in a module.

`useGraph(() => graph)` tracks a graph prop. Read `graphState.snapshot` and `graphState.event` in the template or in `$derived`. Destructuring the result once does not stay reactive.

## TypeScript example

```ts
enum FlowNode {
  Welcome = "welcome",
  Profile = "profile",
  Done = "done"
}

type Payload = {
  source: "button";
};

type Context = {
  name: string;
};

const graph = createComponentGraph<Payload, Context>()(
  [
    [FlowNode.Welcome, [FlowNode.Profile]],
    [FlowNode.Profile, [FlowNode.Done]],
    [FlowNode.Done, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    context: {
      name: ""
    },
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Done]: DoneScreen
    }
  }
);
```

## Plugins

`SvelteGraphOptions` is `initial`, `context` and `components`. `createComponentGraph()` passes `initial` and `context` to `Graph`. It does not accept or forward `plugins`.

Register plugins on a core `Graph`. See [Plugins](/guide/plugins).
