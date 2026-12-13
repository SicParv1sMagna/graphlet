<script lang="ts">
  import Screen from "../components/Screen.svelte";
  import { FlowNode } from "../nodes";

  import type { ScreenProps } from "../types";

  let { graph, snapshot }: ScreenProps = $props();
</script>

<Screen eyebrow="Start" title="Welcome">
  <p class="muted">
    This demo maps enum nodes to Svelte components. The current node is
    <code>{snapshot.current}</code>.
  </p>

  <div class="actions">
    <button
      type="button"
      onclick={() =>
        graph.goTo(FlowNode.Profile, {
          source: "button"
        })}
    >
      Start onboarding
    </button>
  </div>
</Screen>
