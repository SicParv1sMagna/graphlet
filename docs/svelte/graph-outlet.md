# GraphOutlet

`GraphOutlet` renders the Svelte component mapped to the current graph node.

```svelte
<GraphOutlet {graph} />
```

## Basic usage

```svelte
<script lang="ts">
  import { GraphOutlet } from "@graphlet/svelte";

  import { graph } from "./graph";
</script>

<GraphOutlet {graph} />
```

## How it works

Given this graph:

```ts
const graph = createComponentGraph()(
  [
    ["welcome", ["profile"]],
    ["profile", []]
  ] as const,
  {
    initial: "welcome",
    components: {
      welcome: WelcomeScreen,
      profile: ProfileScreen
    }
  }
);
```

When the current node is `"welcome"`, `GraphOutlet` renders `WelcomeScreen` with `graph` and `snapshot`.

When the current node is `"profile"`, it renders `ProfileScreen` with the same props.

## Props passed to screens

`GraphOutlet` passes these props to the current component:

```ts
{
  (graph, snapshot);
}
```

Example:

```svelte
<script lang="ts">
  let { graph, snapshot } = $props();
</script>

<section>
  <p>Current node: {snapshot.current}</p>

  <button type="button" onclick={() => graph.goTo("profile")}> Start </button>
</section>
```

## Additional props

You can pass additional props with `props`.

```svelte
<GraphOutlet
  {graph}
  props={{
    title: "Demo"
  }}
/>
```

These props are forwarded to the current component. They override `graph` and `snapshot` when the names collide.

```svelte
<script lang="ts">
  let { title } = $props();
</script>

<h1>{title}</h1>
```

## Missing component

If there is no component for the current node, `GraphOutlet` throws an error:

```txt
No component found for node: profile
```

This usually means the `components` object is missing a key.
