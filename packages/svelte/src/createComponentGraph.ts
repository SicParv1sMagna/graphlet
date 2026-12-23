import type { Component } from "svelte";

import { Graph } from "@graphlet/core";

import type {
  SvelteGraphEntries,
  SvelteGraphNode,
  SvelteGraphOptions
} from "./types.js";

type NodeOf<Entries extends SvelteGraphEntries<SvelteGraphNode>> =
  Entries[number][0];

export function createComponentGraph<Payload = unknown, Context = undefined>() {
  return function create<
    const Entries extends SvelteGraphEntries<SvelteGraphNode>,
    Components extends Record<NodeOf<Entries>, Component<any>>
  >(
    entries: Entries,
    options: SvelteGraphOptions<NodeOf<Entries>, Context, Components, Payload>
  ) {
    const { components, ...graphOptions } = options;

    const graph = new Graph<NodeOf<Entries>, Payload, Context>(
      entries,
      graphOptions
    );

    return Object.assign(graph, {
      components
    });
  };
}
