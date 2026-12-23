import { useRef, useState } from "react";
import { useGraph } from "@graphlet/react";

import type { ScreenComponent } from "../types";

import { Screen, SummaryRow } from "../components/Screen";
import { reviewCheck, type ReviewCheckMode } from "../graph";
import { FlowNode } from "../nodes";

export const ReviewScreen: ScreenComponent = ({ graph }) => {
  const { snapshot } = useGraph(graph);
  const context = snapshot.context;
  const pending = snapshot.pending;
  const attempt = useRef(0);
  const [message, setMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<ReviewCheckMode>(reviewCheck.mode);

  async function submit() {
    const current = ++attempt.current;
    setMessage(null);
    reviewCheck.mode = mode;

    try {
      const result = await graph.goTo(FlowNode.Success, {
        source: "system"
      });

      if (current !== attempt.current) {
        return;
      }

      if (!("reason" in result)) {
        graph.setContext((ctx) => ({
          ...ctx,
          completedAt: new Date().toISOString()
        }));
        return;
      }

      if (result.reason === "TRANSITION_CANCELLED") {
        setMessage("The review check was cancelled.");
        return;
      }

      setMessage(`The review check was refused (${result.reason}).`);
    } catch (error) {
      if (current !== attempt.current) {
        return;
      }

      setMessage(
        error instanceof Error ? error.message : "The review check failed."
      );
    }
  }

  return (
    <Screen title="Review" eyebrow="Final check">
      <div className="summary">
        <SummaryRow label="Name" value={context.profile.name} />
        <SummaryRow label="Email" value={context.profile.email} />
        <SummaryRow label="Plan" value={context.selectedPlan ?? "—"} />

        {context.selectedPlan === "personal" ? (
          <SummaryRow
            label="Interests"
            value={context.personal.interests.join(", ")}
          />
        ) : (
          <>
            <SummaryRow label="Company" value={context.company.companyName} />
            <SummaryRow
              label="Team size"
              value={String(context.company.teamSize)}
            />
          </>
        )}
      </div>

      <label className="field">
        <span>Simulated review check</span>
        <select
          value={mode}
          disabled={pending}
          onChange={(event) => setMode(event.target.value as ReviewCheckMode)}
        >
          <option value="allow">Allow</option>
          <option value="deny">Refuse</option>
          <option value="error">Throw</option>
        </select>
      </label>

      {pending ? (
        <p className="status" role="status" aria-live="polite">
          Checking the review…
        </p>
      ) : null}

      {message ? (
        <p className="status" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}

      <div className="actions">
        <button
          onClick={() => graph.back()}
          disabled={!graph.canGoBack() || pending}
        >
          Back
        </button>

        <button
          disabled={pending}
          onClick={() =>
            graph.goTo(FlowNode.Plan, {
              source: "button"
            })
          }
        >
          Change plan
        </button>

        <button disabled={pending} onClick={() => void submit()}>
          {message ? "Retry" : "Submit"}
        </button>

        <button
          className="secondaryButton"
          disabled={!pending}
          onClick={() => {
            attempt.current += 1;
            graph.cancelPending();
            setMessage("The review check was cancelled.");
          }}
        >
          Cancel
        </button>
      </div>
    </Screen>
  );
};
