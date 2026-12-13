<script lang="ts">
  import Screen from "../components/Screen.svelte";
  import { FlowNode } from "../nodes";

  import type { ScreenProps } from "../types";

  let { graph, snapshot }: ScreenProps = $props();

  const canContinue = $derived(snapshot.context.profile.name.trim().length > 0);

  function updateName(event: Event) {
    const target = event.currentTarget;

    if (!(target instanceof HTMLInputElement)) {
      return;
    }

    graph.setContext((context) => ({
      ...context,
      profile: {
        name: target.value
      }
    }));
  }
</script>

<Screen eyebrow="Step 1" title="Profile">
  <label>
    Name
    <input
      value={snapshot.context.profile.name}
      placeholder="Ada Lovelace"
      oninput={updateName}
    />
  </label>

  <div class="actions">
    <button type="button" class="secondary" onclick={() => graph.back()}>
      Back
    </button>
    <button
      type="button"
      disabled={!canContinue}
      onclick={() =>
        graph.goTo(FlowNode.Done, {
          source: "form"
        })}
    >
      Continue
    </button>
  </div>
</Screen>
