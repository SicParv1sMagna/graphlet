<script lang="ts">
  import Screen from "../components/Screen.svelte";

  import type { ScreenProps } from "../types";

  let { graph, snapshot }: ScreenProps = $props();
</script>

<Screen eyebrow="Finish" title="Done">
  <p>
    Onboarding is complete for <strong>{snapshot.context.profile.name}</strong>.
  </p>

  <div class="actions">
    <button type="button" class="secondary" onclick={() => graph.back()}>
      Back
    </button>
    <button type="button" onclick={() => graph.reset()}>Start over</button>
  </div>
</Screen>
