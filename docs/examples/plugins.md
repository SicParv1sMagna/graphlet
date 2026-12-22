# Plugin examples

These are application plugins built with `Graph` and `definePlugin` from `@graphlet/core`. They are not published packages.

Each factory returns a new plugin. Call it once per graph when the plugin keeps state in the closure.

## Logger plugin

Logs the event type and the current node. Transition, back and reset events also log the source and destination nodes.

```ts
import { Graph, definePlugin } from "@graphlet/core";

type Node = "welcome" | "profile" | "done";

export function logger() {
  return definePlugin<Node>({
    name: "logger",

    setup(graph) {
      return graph.subscribe((snapshot, event) => {
        if (
          event.type === "transition" ||
          event.type === "back" ||
          event.type === "reset"
        ) {
          console.log(event.type, snapshot.current, event.from, event.to);
          return;
        }

        console.log(event.type, snapshot.current);
      });
    }
  });
}

const graph = new Graph<Node>(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    plugins: [logger()]
  }
);

graph.goTo("profile");
```

`init`, `context` and `history.clear` have no source or destination node, so those lines log the event type and the current node only. Rejected transitions are not logged, because they do not emit an event.

## Analytics plugin

Forwards selected graph activity to a callback the application supplies. The callback can send the data to an analytics tool. This example only prints it.

```ts
import { Graph, definePlugin } from "@graphlet/core";

type Node = "welcome" | "profile" | "done";

type AnalyticsData = {
  current: Node;
  from?: Node;
  to?: Node;
};

export function analytics(track: (event: string, data: AnalyticsData) => void) {
  return definePlugin<Node>({
    name: "analytics",

    setup(graph) {
      return graph.subscribe((snapshot, event) => {
        if (event.type === "transition") {
          track("graph.transition", {
            current: snapshot.current,
            from: event.from,
            to: event.to
          });
          return;
        }

        if (event.type === "reset") {
          track("graph.reset", {
            current: snapshot.current,
            from: event.from,
            to: event.to
          });
        }
      });
    }
  });
}

const graph = new Graph<Node>(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    plugins: [
      analytics((event, data) => {
        console.log(event, data);
      })
    ]
  }
);

graph.goTo("profile");
```

## Transition counter plugin

Counts successful transitions in plugin-local state. The count is read through the factory, not through a method on `Graph`.

```ts
import { Graph, definePlugin } from "@graphlet/core";

type Node = "welcome" | "profile" | "done";

export function transitionCounter() {
  let count = 0;

  const plugin = definePlugin<Node>({
    name: "transition-counter",

    setup(graph) {
      return graph.subscribe((_snapshot, event) => {
        if (event.type === "transition") {
          count += 1;
        }
      });
    }
  });

  return {
    plugin,
    getCount: () => count
  };
}

const counter = transitionCounter();

const graph = new Graph<Node>(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    plugins: [counter.plugin]
  }
);

graph.goTo("profile");
graph.next();

counter.getCount();
// 2
```

`init` does not increment the count. A rejected `goTo()` or `next()` does not either, because no `transition` event is emitted. `back()` and `reset()` are separate events and are not counted.

`count` lives in the factory closure. A second graph needs a second `transitionCounter()` call if it should have its own count.

## Performance monitoring plugin

Records the milliseconds between successful navigation events. Navigation here means `transition` and `back`. `reset` drops the previous timestamp so the next navigation does not include time spent before the reset.

```ts
import { Graph, definePlugin } from "@graphlet/core";

type Node = "welcome" | "profile" | "done";

export function performanceMonitor() {
  let previousAt: number | undefined;
  const durations: number[] = [];

  const plugin = definePlugin<Node>({
    name: "performance-monitor",

    setup(graph) {
      const unsubscribe = graph.subscribe((_snapshot, event) => {
        if (event.type === "reset") {
          previousAt = undefined;
          return;
        }

        if (event.type !== "transition" && event.type !== "back") {
          return;
        }

        const now = Date.now();

        if (previousAt !== undefined) {
          durations.push(now - previousAt);
        }

        previousAt = now;
      });

      return () => {
        unsubscribe();
        previousAt = undefined;
        durations.length = 0;
      };
    }
  });

  return {
    plugin,
    getDurations: () => durations.slice()
  };
}

const monitor = performanceMonitor();

const graph = new Graph<Node>(
  [
    ["welcome", ["profile"]],
    ["profile", ["done"]],
    ["done", []]
  ],
  {
    initial: "welcome",
    plugins: [monitor.plugin]
  }
);

graph.goTo("profile");
graph.goTo("done");
graph.reset();

monitor.getDurations();
graph.disposePlugins();
```

The first navigation only stores a timestamp. Each later `transition` or `back` appends the elapsed time. `reset` clears that timestamp and does not append a sample. `getDurations()` returns a copy of the samples.

The clock is read when an event arrives, so there is no timer to cancel. The cleanup function still drops the subscription and the samples held by the plugin. `disposePlugins()` calls it. Samples already returned to the application stay with the caller. Call `performanceMonitor()` again for a new graph.
