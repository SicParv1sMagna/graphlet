# React Adapter API

The React adapter exports a small set of helpers.

```ts
import {
  createReactGraph,
  createComponentGraph,
  GraphOutlet,
  useGraph
} from "@graphlet/react";
```

`createReactGraph` and `createComponentGraph` are the same function.

## createReactGraph

Creates a graph with React component mapping.

```tsx
const graph = createReactGraph<Payload, Context>()(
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

```tsx
createReactGraph<Payload, Context>()(...)
```

## GraphOutlet

Renders the component mapped to the current node.

```tsx
<GraphOutlet graph={graph} />
```

It passes `graph` and `snapshot` to the rendered component.

```tsx
function Screen({ graph, snapshot }) {
  return <button onClick={() => graph.reset()}>Reset</button>;
}
```

## useGraph

Subscribes to graph updates.

```tsx
const { snapshot, event } = useGraph(graph);
```

Use it inside screens when you need reactive access to context, history, pending state or the last event.

```tsx
function ProfileScreen({ graph }) {
  const { snapshot } = useGraph(graph);

  return <pre>{JSON.stringify(snapshot.context, null, 2)}</pre>;
}
```

`event` is `null` until the subscription receives `init`. Read `snapshot.pending` for the waiting state. Do not copy `pending` into a second local flag.

```tsx
function ReviewScreen({ graph }) {
  const { snapshot } = useGraph(graph);

  return (
    <div>
      {snapshot.pending ? <p role="status">Checking…</p> : null}

      <button disabled={snapshot.pending} onClick={() => graph.goTo("success")}>
        Continue
      </button>

      <button
        disabled={!snapshot.pending}
        onClick={() => graph.cancelPending()}
      >
        Cancel
      </button>
    </div>
  );
}
```

`goTo()` and `next()` can return a `Promise`. Await the result when you need to distinguish `ok: false` from a thrown error. A cancelled wait resolves with `TRANSITION_CANCELLED`.

## TypeScript example

```tsx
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

const graph = createReactGraph<Payload, Context>()(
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

## Options

`ReactGraphOptions` extends [`GraphOptions`](/api/graph#options) with a required `components` map. `initial` is required.

```ts
createReactGraph<Payload, Context>()(entries, {
  initial: "welcome",
  context,
  guards,
  middleware,
  plugins,
  components
});
```

Every option except `components` is passed to `Graph`. See [Guards](/guide/guards), [Middleware](/guide/middleware) and [Plugins](/guide/plugins).
