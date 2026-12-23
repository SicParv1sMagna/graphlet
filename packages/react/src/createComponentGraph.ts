import type { ComponentType } from "react";

import { Graph } from "@graphlet/core";

import type {
  ReactGraphEntries,
  ReactGraphNode,
  ReactGraphOptions
} from "./types.js";

type NodeOf<Entries extends ReactGraphEntries<ReactGraphNode>> =
  Entries[number][0];

export function createComponentGraph<Payload = unknown, Context = undefined>() {
  return function create<
    const Entries extends ReactGraphEntries<ReactGraphNode>,
    Components extends Record<NodeOf<Entries>, ComponentType<any>>
  >(
    entries: Entries,
    options: ReactGraphOptions<NodeOf<Entries>, Context, Components, Payload>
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
