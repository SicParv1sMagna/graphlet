<script lang="ts">
  import { GraphOutlet, useGraph } from "@graphlet/svelte";

  import DebugPanel from "./components/DebugPanel.svelte";
  import { graph } from "./graph";

  const graphState = useGraph(graph);
</script>

<main class="app">
  <header class="hero">
    <div>
      <p class="eyebrow">Graphlet Svelte Demo</p>
      <h1>Component rendering powered by a typed graph runtime</h1>
    </div>

    <dl class="stats">
      <div>
        <dt>Current</dt>
        <dd>{graphState.snapshot.current}</dd>
      </div>
      <div>
        <dt>Next</dt>
        <dd>{graphState.snapshot.next.length}</dd>
      </div>
      <div>
        <dt>History</dt>
        <dd>{graphState.snapshot.history.length}</dd>
      </div>
    </dl>
  </header>

  <section class="workspace">
    <GraphOutlet {graph} />
    <DebugPanel {graph} />
  </section>
</main>
