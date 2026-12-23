import type { Component } from "svelte";

import { Graph, type GuardEntries } from "@graphlet/core";

import type {
  SvelteGraphEntries,
  SvelteGraphNode,
  SvelteGraphOptions
} from "./types.js";

type NodeOf<Entries extends SvelteGraphEntries<SvelteGraphNode>> =
  Entries[number][0];

export function createComponentGraph<Payload = unknown, Context = undefined>() {
  function create<
    const Entries extends SvelteGraphEntries<SvelteGraphNode>,
    Components extends Record<NodeOf<Entries>, Component<any>>
  >(
    entries: Entries,
    options: SvelteGraphOptions<
      NodeOf<Entries>,
      Context,
      Components,
      Payload,
      readonly []
    >
  ): Graph<NodeOf<Entries>, Payload, Context, readonly []> & {
    components: Components;
  };

  function create<
    const Entries extends SvelteGraphEntries<SvelteGraphNode>,
    Components extends Record<NodeOf<Entries>, Component<any>>,
    const G extends GuardEntries<NodeOf<Entries>, Context> = GuardEntries<
      NodeOf<Entries>,
      Context
    >
  >(
    entries: Entries,
    options: SvelteGraphOptions<
      NodeOf<Entries>,
      Context,
      Components,
      Payload,
      G
    >
  ): Graph<NodeOf<Entries>, Payload, Context, G> & {
    components: Components;
  };

  function create<
    const Entries extends SvelteGraphEntries<SvelteGraphNode>,
    Components extends Record<NodeOf<Entries>, Component<any>>,
    const G extends GuardEntries<NodeOf<Entries>, Context>
  >(
    entries: Entries,
    options: SvelteGraphOptions<
      NodeOf<Entries>,
      Context,
      Components,
      Payload,
      G
    >
  ) {
    const { components, ...graphOptions } = options;

    const graph = new Graph<NodeOf<Entries>, Payload, Context, G>(
      entries,
      graphOptions
    );

    return Object.assign(graph, {
      components
    });
  }

  return create;
}
