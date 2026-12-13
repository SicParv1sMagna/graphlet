<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    eyebrow,
    title,
    children
  }: {
    eyebrow: string;
    title: string;
    children: Snippet;
  } = $props();
</script>

<section class="screen">
  <p class="eyebrow">{eyebrow}</p>
  <h2>{title}</h2>
  {@render children()}
</section>
