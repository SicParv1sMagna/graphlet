import { createComponentGraph } from "@graphlet/svelte";

import { initialContext } from "./context";
import DoneScreen from "./screens/DoneScreen.svelte";
import { FlowNode } from "./nodes";
import ProfileScreen from "./screens/ProfileScreen.svelte";
import WelcomeScreen from "./screens/WelcomeScreen.svelte";

import type { Context, Payload } from "./types";

export type ProfileCheckMode = "allow" | "deny" | "error";

export const profileCheck = {
  mode: "allow" as ProfileCheckMode
};

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
    };

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    if (signal.aborted) {
      onAbort();
      return;
    }

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export const graph = createComponentGraph<Payload, Context>()(
  [
    [FlowNode.Welcome, [FlowNode.Profile]],
    [FlowNode.Profile, [FlowNode.Done]],
    [FlowNode.Done, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    context: initialContext,
    guards: [
      [
        FlowNode.Profile,
        FlowNode.Done,
        async ({ context, signal }) => {
          await wait(900, signal);

          if (profileCheck.mode === "error") {
            throw new Error("The profile service is unavailable.");
          }

          return (
            profileCheck.mode === "allow" &&
            context.profile.name.trim().length > 0
          );
        }
      ]
    ],
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Done]: DoneScreen
    }
  }
);
