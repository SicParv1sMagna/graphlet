<script lang="ts">
  import { useGraph } from "@graphlet/svelte";

  import Screen from "../components/Screen.svelte";
  import { profileCheck, type ProfileCheckMode } from "../graph";
  import { FlowNode } from "../nodes";

  import type { ScreenProps } from "../types";

  let { graph }: ScreenProps = $props();

  const graphState = useGraph(() => graph);

  const canContinue = $derived(
    graphState.snapshot.context.profile.name.trim().length > 0
  );

  let attempt = 0;
  let message = $state<string | null>(null);
  let mode = $state<ProfileCheckMode>(profileCheck.mode);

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

  async function submit() {
    const current = ++attempt;
    message = null;
    profileCheck.mode = mode;

    try {
      const result = await graph.goTo(FlowNode.Done, {
        source: "form"
      });

      if (current !== attempt) {
        return;
      }

      if (!("reason" in result)) {
        return;
      }

      if (result.reason === "TRANSITION_CANCELLED") {
        message = "The profile check was cancelled.";
        return;
      }

      message = `The profile check was refused (${result.reason}).`;
    } catch (error) {
      if (current !== attempt) {
        return;
      }

      message =
        error instanceof Error ? error.message : "The profile check failed.";
    }
  }

  function cancel() {
    attempt += 1;
    graph.cancelPending();
    message = "The profile check was cancelled.";
  }
</script>

<Screen eyebrow="Step 1" title="Profile">
  <label>
    Name
    <input
      value={graphState.snapshot.context.profile.name}
      placeholder="Ada Lovelace"
      disabled={graphState.snapshot.pending}
      oninput={updateName}
    />
  </label>

  <label>
    Simulated profile check
    <select bind:value={mode} disabled={graphState.snapshot.pending}>
      <option value="allow">Allow</option>
      <option value="deny">Refuse</option>
      <option value="error">Throw</option>
    </select>
  </label>

  {#if graphState.snapshot.pending}
    <p class="status" role="status" aria-live="polite">Checking the profile…</p>
  {/if}

  {#if message}
    <p class="status" role="status" aria-live="polite">{message}</p>
  {/if}

  <div class="actions">
    <button
      type="button"
      class="secondary"
      disabled={graphState.snapshot.pending}
      onclick={() => graph.back()}
    >
      Back
    </button>
    <button
      type="button"
      disabled={!canContinue || graphState.snapshot.pending}
      onclick={() => void submit()}
    >
      {message ? "Retry" : "Continue"}
    </button>
    <button
      type="button"
      class="secondary"
      disabled={!graphState.snapshot.pending}
      onclick={cancel}
    >
      Cancel
    </button>
  </div>
</Screen>
