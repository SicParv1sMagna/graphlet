import type { Graph } from "@graphlet/core";

import type { UseGraphResult } from "./types.js";

type GraphSource<TGraph extends Graph<any, any, any, any>> = TGraph | (() => TGraph);

function readGraph<TGraph extends Graph<any, any, any, any>>(
  source: GraphSource<TGraph>
): TGraph {
  if (typeof source === "function") {
    return source();
  }

  return source;
}

export function useGraph<TGraph extends Graph<any, any, any, any>>(
  source: GraphSource<TGraph>
): UseGraphResult<TGraph> {
  const state = $state<UseGraphResult<TGraph>>({
    snapshot: readGraph(source).getSnapshot(),
    event: null
  });

  $effect(() => {
    const graph = readGraph(source);

    return graph.subscribe((snapshot, event) => {
      state.snapshot = snapshot as UseGraphResult<TGraph>["snapshot"];
      state.event = event as UseGraphResult<TGraph>["event"];
    });
  });

  return state;
}
