import { createComponentGraph } from "@graphlet/react";

import { initialContext } from "./context";
import { FlowNode } from "./nodes";

import type { Context, Payload } from "./types";

import { CompanyDetailsScreen } from "./screens/CompanyDetailsScreen";
import { PersonalDetailsScreen } from "./screens/PersonalDetailsScreen";
import { PlanScreen } from "./screens/PlanScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { ReviewScreen } from "./screens/ReviewScreen";
import { SuccessScreen } from "./screens/SuccessScreen";
import { WelcomeScreen } from "./screens/WelcomeScreen";

export type ReviewCheckMode = "allow" | "deny" | "error";

export const reviewCheck = {
  mode: "allow" as ReviewCheckMode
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
    [FlowNode.Profile, [FlowNode.Plan]],
    [FlowNode.Plan, [FlowNode.PersonalDetails, FlowNode.CompanyDetails]],
    [FlowNode.PersonalDetails, [FlowNode.Review]],
    [FlowNode.CompanyDetails, [FlowNode.Review]],
    [FlowNode.Review, [FlowNode.Plan, FlowNode.Success]],
    [FlowNode.Success, [FlowNode.Welcome]]
  ] as const,
  {
    initial: FlowNode.Welcome,
    context: initialContext,
    guards: [
      [
        FlowNode.Review,
        FlowNode.Success,
        async ({ signal }) => {
          await wait(900, signal);

          if (reviewCheck.mode === "error") {
            throw new Error("The review service is unavailable.");
          }

          return reviewCheck.mode === "allow";
        }
      ]
    ],
    components: {
      [FlowNode.Welcome]: WelcomeScreen,
      [FlowNode.Profile]: ProfileScreen,
      [FlowNode.Plan]: PlanScreen,
      [FlowNode.PersonalDetails]: PersonalDetailsScreen,
      [FlowNode.CompanyDetails]: CompanyDetailsScreen,
      [FlowNode.Review]: ReviewScreen,
      [FlowNode.Success]: SuccessScreen
    }
  }
);
