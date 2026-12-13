# Svelte Graphs

A Svelte graph combines two things:

1. graph transitions
2. component mapping

The graph runtime works with stable node IDs, while the Svelte adapter renders a component for the current node.

## Why not use components as nodes?

Svelte component names can be minified in production.

For example:

```ts
snapshot.current.name;
// "ue"
```

This makes history and debug output hard to read.

Graphlet instead recommends stable node IDs:

```ts
snapshot.current;
// "welcome"

snapshot.history;
// ["welcome", "profile", "plan"]
```

## Basic example

```ts
const graph = createComponentGraph()(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", ["welcome"]]
  ] as const,
  {
    initial: "welcome",
    components: {
      welcome: WelcomeScreen,
      profile: ProfileScreen,
      done: DoneScreen
    }
  }
);
```

## With enum nodes

```ts
enum FlowNode {
  Welcome = "welcome",
  Profile = "profile",
  Done = "done"
}
```

```ts
const graph = createComponentGraph()(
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

## With payload and context

```ts
type Payload = {
  source: "button" | "form";
};

type Context = {
  profile: {
    name: string;
  };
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
      profile: {
        name: ""
      }
    },
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Done]: DoneScreen
    }
  }
);
```

## Component props

Every screen component receives:

```ts
{
  (graph, snapshot);
}
```

Example:

```svelte
<script lang="ts">
  let { graph } = $props();
</script>

<button
  type="button"
  onclick={() =>
    graph.goTo(FlowNode.Done, {
      source: "button"
    })}
>
  Finish
</button>
```

`GraphOutlet` passes a fresh `snapshot` whenever the graph changes. Use `useGraph` when the screen needs the last event, or when it is not rendered by `GraphOutlet`.

```svelte
<script lang="ts">
  import { useGraph } from "@graphlet/svelte";

  let { graph } = $props();

  const graphState = useGraph(() => graph);

  function updateName(event: Event) {
    const target = event.currentTarget;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    graph.setContext((context) => ({
      ...context,
      profile: {
        name: target.value
      }
    }));
  }
</script>

<input value={graphState.snapshot.context.profile.name} oninput={updateName} />
```
