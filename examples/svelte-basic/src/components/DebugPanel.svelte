<script lang="ts">
  import { useGraph } from "@graphlet/svelte";

  import type { AppGraph } from "../types";

  let { graph }: { graph: AppGraph } = $props();

  const graphState = useGraph(() => graph);
</script>

<aside class="debug">
  <div class="debugHeader">
    <div>
      <p class="eyebrow">Runtime</p>
      <h2>Debug panel</h2>
    </div>

    <button
      type="button"
      class="secondary"
      onclick={() => graph.clearHistory()}
    >
      Clear history
    </button>
  </div>

  <section>
    <h3>Snapshot</h3>
    <pre>{JSON.stringify(graphState.snapshot, null, 2)}</pre>
  </section>

  <section>
    <h3>Last event</h3>
    <pre>{JSON.stringify(graphState.event, null, 2)}</pre>
  </section>
</aside>
