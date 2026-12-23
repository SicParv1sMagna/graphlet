# Graphlet

Typed headless graph runtime for TypeScript, React and Svelte flows.

## Features

- Typed graph runtime with guards, middleware, context and history
- Synchronous and asynchronous guards on the same `guards` option
- Plugin API for logging, analytics, monitoring and custom integrations
- React and Svelte adapters

## Core

```bash
npm install @graphlet/core
```

```ts
import { Graph } from "@graphlet/core";

const graph = new Graph(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", ["welcome"]]
  ] as const,
  {
    initial: "welcome"
  }
);

graph.goTo("profile");

graph.getSnapshot();
// {
//   pending: false,
//   current: "profile",
//   next: ["done"],
//   context: undefined,
//   history: ["welcome", "profile"]
// }
```

## React

```bash
npm install @graphlet/core @graphlet/react
```

```tsx
import { createReactGraph, GraphOutlet } from "@graphlet/react";

enum FlowNode {
  Welcome = "welcome",
  Profile = "profile",
  Done = "done"
}

const graph = createReactGraph()(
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

export function App() {
  return <GraphOutlet graph={graph} />;
}
```

## Svelte

```bash
npm install @graphlet/core @graphlet/svelte
```

```svelte
<script lang="ts">
  import { GraphOutlet } from "@graphlet/svelte";

  import { graph } from "./graph";
</script>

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

## Plugins

A plugin observes the graph. It does not decide whether a transition is allowed. Use one for logging, analytics, debugging or another integration.

```ts
import { Graph, definePlugin } from "@graphlet/core";

const logger = definePlugin({
  name: "logger",

  setup(graph) {
    return graph.subscribe((snapshot, event) => {
      console.log(event.type, snapshot.current);
    });
  }
});

const graph = new Graph(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ] as const,
  {
    initial: "welcome",
    plugins: [logger]
  }
);
```

- Guide: https://sicparv1smagna.github.io/graphlet/guide/plugins.html
- API: https://sicparv1smagna.github.io/graphlet/api/plugins.html

## Links

- Documentation: https://sicparv1smagna.github.io/graphlet/
- React demo: https://sicparv1smagna.github.io/graphlet/demo/react/
- Svelte demo: https://sicparv1smagna.github.io/graphlet/demo/svelte/
- GitHub: https://github.com/sicparv1smagna/graphlet
