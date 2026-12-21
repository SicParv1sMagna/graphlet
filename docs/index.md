---
layout: home

hero:
  name: Graphlet
  text: Typed headless graph runtime
  tagline: Build graph-based flows with TypeScript and render them in React or Svelte.
  actions:
    - theme: brand
      text: Get Started
      link: /guide/getting-started
    - theme: alt
      text: React Adapter
      link: /react/getting-started
    - theme: alt
      text: Svelte Adapter
      link: /svelte/getting-started
    - theme: alt
      text: Open Demo
      link: /react/demo

features:
  - title: Headless core
    details: Graphlet manages graph state, transitions, guards, middleware, context, history and subscriptions without depending on UI frameworks.
  - title: Plugin API
    details: Extend Graphlet with reusable plugins for logging, analytics, monitoring and custom integrations.
  - title: Tuple-based graph API
    details: Define graph transitions as [node, nextNodes] entries. Nodes can be strings, enums or other stable values.
  - title: React adapter
    details: Map graph nodes to React components and render the current node with GraphOutlet.
  - title: Svelte adapter
    details: Map graph nodes to Svelte components and render the current node with GraphOutlet.
---
