<script lang="ts" generics="TGraph extends AnySvelteGraph">
  import { useGraph } from "./useGraph.svelte.js";

  import type { AnySvelteGraph, GraphOutletProps } from "./types.js";

  let { graph, props = {} }: GraphOutletProps<TGraph> = $props();

  const graphState = useGraph(() => graph);

  const outlet = $derived.by(() => {
    const snapshot = graphState.snapshot;
    const Component = graph.components[snapshot.current];

    if (!Component) {
      throw new Error(
        `No component found for node: ${String(snapshot.current)}`
      );
    }

    return {
      Component,
      snapshot
    };
  });
</script>

{#key outlet.snapshot.current}
  {@const Component = outlet.Component}
  <Component {graph} snapshot={outlet.snapshot} {...props} />
{/key}
