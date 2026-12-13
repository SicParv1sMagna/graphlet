import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/graphlet/demo/svelte/",
  plugins: [svelte()],
  server: {
    port: 5175
  }
});
