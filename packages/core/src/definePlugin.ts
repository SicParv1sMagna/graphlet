import type { GraphPlugin } from "./types.js";

export function definePlugin<
  Node = unknown,
  Payload = unknown,
  Context = unknown
>(
  plugin: GraphPlugin<Node, Payload, Context>
): GraphPlugin<Node, Payload, Context> {
  return plugin;
}
