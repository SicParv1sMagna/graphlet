import type {
  SvelteGraphEntries,
  SvelteGraphNode,
  SvelteGraphOptions
} from "./types.js";
import type { Component } from "svelte";
import { Graph } from "@graphlet/core";

type NodeOf<Entries extends SvelteGraphEntries<SvelteGraphNode>> =
  Entries[number][0];

export function createComponentGraph<Payload = unknown, Context = undefined>() {
  return function create<
    const Entries extends SvelteGraphEntries<SvelteGraphNode>,
    Node extends NodeOf<Entries> = NodeOf<Entries>,
    Components extends Record<Node, Component<any>> = Record<
      Node,
      Component<any>
    >
  >(entries: Entries, options: SvelteGraphOptions<Node, Context, Components>) {
    const graph = new Graph<Node, Payload, Context>(
      entries as unknown as ReadonlyArray<readonly [Node, readonly Node[]]>,
      {
        initial: options.initial,
        context: options.context
      }
    );

    return Object.assign(graph, {
      components: options.components
    });
  };
}
