import { createComponentGraph } from "@graphlet/svelte";

import { initialContext } from "./context";
import DoneScreen from "./screens/DoneScreen.svelte";
import { FlowNode } from "./nodes";
import ProfileScreen from "./screens/ProfileScreen.svelte";
import WelcomeScreen from "./screens/WelcomeScreen.svelte";

import type { Context, Payload } from "./types";

export const graph = createComponentGraph<Payload, Context>()(
  [
    [FlowNode.Welcome, [FlowNode.Profile]],
    [FlowNode.Profile, [FlowNode.Done]],
    [FlowNode.Done, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    context: initialContext,
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Done]: DoneScreen
    }
  }
);
