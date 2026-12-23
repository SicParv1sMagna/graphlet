import type { GraphEntries, GraphOptions, GuardEntries } from "./types.js";

import type { SyncGuards } from "./internal/guardTypes.js";

import { Graph } from "./Graph.js";

export function makeGraph<
  const Entries extends GraphEntries<unknown>,
  Payload = unknown,
  Context = undefined,
  Node = Entries[number][0],
  const G extends GuardEntries<Node, Context> = SyncGuards<Node, Context>
>(entries: Entries, options: GraphOptions<Node, Context, Payload, G> = {}) {
  return new Graph<Node, Payload, Context, G>(
    entries as GraphEntries<Node>,
    options
  );
}
