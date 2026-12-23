import type { ComponentType } from "react";

import { Graph, type GuardEntries } from "@graphlet/core";

import type {
  ReactGraphEntries,
  ReactGraphNode,
  ReactGraphOptions
} from "./types.js";

type NodeOf<Entries extends ReactGraphEntries<ReactGraphNode>> =
  Entries[number][0];

export function createComponentGraph<Payload = unknown, Context = undefined>() {
  function create<
    const Entries extends ReactGraphEntries<ReactGraphNode>,
    Components extends Record<NodeOf<Entries>, ComponentType<any>>
  >(
    entries: Entries,
    options: ReactGraphOptions<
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
    const Entries extends ReactGraphEntries<ReactGraphNode>,
    Components extends Record<NodeOf<Entries>, ComponentType<any>>,
    const G extends GuardEntries<NodeOf<Entries>, Context> = GuardEntries<
      NodeOf<Entries>,
      Context
    >
  >(
    entries: Entries,
    options: ReactGraphOptions<NodeOf<Entries>, Context, Components, Payload, G>
  ): Graph<NodeOf<Entries>, Payload, Context, G> & {
    components: Components;
  };

  function create<
    const Entries extends ReactGraphEntries<ReactGraphNode>,
    Components extends Record<NodeOf<Entries>, ComponentType<any>>,
    const G extends GuardEntries<NodeOf<Entries>, Context>
  >(
    entries: Entries,
    options: ReactGraphOptions<NodeOf<Entries>, Context, Components, Payload, G>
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
