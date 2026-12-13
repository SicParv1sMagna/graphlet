import type { Graph, GraphSnapshot } from "@graphlet/core";

import type { FlowNode } from "./nodes";

export type Payload = {
  source: "button" | "form";
};

export type Context = {
  profile: {
    name: string;
  };
};

export type AppGraph = Graph<FlowNode, Payload, Context>;

export type ScreenProps = {
  graph: AppGraph;
  snapshot: GraphSnapshot<FlowNode, Context>;
};
