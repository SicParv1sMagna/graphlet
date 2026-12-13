import type { Component } from "svelte";
import { describe, expect, it } from "vitest";

import { createComponentGraph } from "../src/createComponentGraph.js";

const Welcome = {} as Component;
const Profile = {} as Component;
const Done = {} as Component;

describe("createComponentGraph", () => {
  it("maps components onto a graph and starts at the initial node", () => {
    const graph = createComponentGraph()(
      [
        ["welcome", ["profile"]],
        ["profile", ["done"]],
        ["done", ["welcome"]]
      ] as const,
      {
        initial: "welcome",
        components: {
          welcome: Welcome,
          profile: Profile,
          done: Done
        }
      }
    );

    expect(graph.current()).toBe("welcome");
    expect(graph.components.welcome).toBe(Welcome);
    expect(graph.getSnapshot().next).toEqual(["profile"]);
  });

  it("keeps payload and context types on the graph runtime", () => {
    const graph = createComponentGraph<
      { source: "button" },
      { label: string }
    >()(
      [
        ["welcome", ["done"]],
        ["done", []]
      ] as const,
      {
        initial: "welcome",
        context: {
          label: ""
        },
        components: {
          welcome: Welcome,
          done: Done
        }
      }
    );

    graph.setContext((context) => ({
      ...context,
      label: "Ada"
    }));

    const result = graph.goTo("done", {
      source: "button"
    });

    expect(result.ok).toBe(true);
    expect(graph.getContext()).toEqual({
      label: "Ada"
    });
    expect(graph.current()).toBe("done");
  });
});
