# @graphlet/core

Typed headless graph runtime.

## Documentation

Full documentation: https://sicparv1smagna.github.io/graphlet/

## Installation

```bash
npm install @graphlet/core
```

## Basic usage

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

## Features

- Headless graph runtime
- Tuple-based graph entries
- Typed payload and context
- Transition guards, including asynchronous checks
- Synchronous transition middleware
- Plugin API
- State inspection and `next()`
- History and back navigation
- Framework-agnostic subscriptions

## Plugins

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

A factory keeps a plugin reusable:

```ts
import { definePlugin } from "@graphlet/core";

function counter(name: string) {
  let count = 0;

  const plugin = definePlugin({
    name,

    setup(graph) {
      return graph.subscribe((_snapshot, event) => {
        if (event.type === "transition") count += 1;
      });
    }
  });

  return {
    plugin,
    getCount: () => count
  };
}
```

Return a cleanup function for resources the plugin creates. `disposePlugins()` runs it and also removes subscriptions created in `setup`.

```ts
import { definePlugin } from "@graphlet/core";

const plugin = definePlugin({
  name: "ticks",

  setup(graph) {
    const unsubscribe = graph.subscribe((snapshot) => {
      console.log(snapshot.current);
    });

    return () => {
      unsubscribe();
    };
  }
});
```

- Plugins guide: https://sicparv1smagna.github.io/graphlet/guide/plugins.html
- Plugin API: https://sicparv1smagna.github.io/graphlet/api/plugins.html
- Examples: https://sicparv1smagna.github.io/graphlet/examples/plugins.html

## Links

- Documentation: https://sicparv1smagna.github.io/graphlet/
- React adapter: https://sicparv1smagna.github.io/graphlet/react/getting-started.html
- Demo: https://sicparv1smagna.github.io/graphlet/demo/react/
- GitHub: https://github.com/sicparv1smagna/graphlet
