import { describe, expect, it, vi } from "vitest";

import { Graph } from "../index.js";

const entries = [
  ["welcome", ["profile"]],
  ["profile", ["payment"]],
  ["payment", ["done"]],
  ["done", []]
] as const;

describe("Graph state inspection", () => {
  it("checks current node", () => {
    const graph = new Graph(entries);

    expect(graph.is("welcome")).toBe(true);
    expect(graph.is("profile")).toBe(false);
  });

  it("returns initial node", () => {
    const graph = new Graph(entries);

    graph.goTo("profile");

    expect(graph.getInitial()).toBe("welcome");
  });

  it("checks initial state", () => {
    const graph = new Graph(entries);

    expect(graph.isInitial()).toBe(true);

    graph.goTo("profile");

    expect(graph.isInitial()).toBe(false);

    graph.reset();

    expect(graph.isInitial()).toBe(true);
  });

  it("checks terminal nodes", () => {
    const graph = new Graph(entries);

    expect(graph.isTerminal()).toBe(false);
    expect(graph.isTerminal("done")).toBe(true);
  });

  it("does not consider terminal nodes blocked", () => {
    const graph = new Graph(entries);

    expect(graph.isBlocked("done")).toBe(false);
  });

  it("detects blocked nodes", () => {
    const graph = new Graph(entries, {
      guards: [
        ["welcome", "profile", () => false]
      ]
    });

    expect(graph.isBlocked()).toBe(true);
    expect(graph.isTerminal()).toBe(false);
    expect(graph.hasAvailableNext()).toBe(false);
  });

  it("returns previous node", () => {
    const graph = new Graph(entries);

    expect(graph.getPrevious()).toBeUndefined();

    graph.goTo("profile");

    expect(graph.getPrevious()).toBe("welcome");
  });

  it("checks visited nodes", () => {
    const graph = new Graph(entries);

    expect(graph.hasVisited("welcome")).toBe(true);
    expect(graph.hasVisited("profile")).toBe(false);

    graph.goTo("profile");

    expect(graph.hasVisited("profile")).toBe(true);
  });

  it("updates visits after clearing history", () => {
    const graph = new Graph(entries);

    graph.goTo("profile");
    graph.clearHistory();

    expect(graph.hasVisited("welcome")).toBe(false);
    expect(graph.getPrevious()).toBeUndefined();
  });
});

describe("Graph next", () => {
  it("moves to the only available node", () => {
    const graph = new Graph(entries);

    expect(graph.canNext()).toBe(true);
    expect(graph.next().ok).toBe(true);
    expect(graph.current()).toBe("profile");
  });

  it("preserves payload", () => {
    const graph = new Graph(entries);

    const payload = {
      source: "button"
    };

    expect(graph.next(payload)).toEqual({
      ok: true,
      from: "welcome",
      to: "profile",
      current: "profile",
      payload
    });
  });

  it("rejects ambiguous transition", () => {
    const graph = new Graph([
      ["a", ["b", "c"]],
      ["b", []],
      ["c", []]
    ] as const);

    expect(graph.canNext()).toBe(false);

    expect(graph.next()).toMatchObject({
      ok: false,
      reason: "AMBIGUOUS_TRANSITION",
      available: ["b", "c"]
    });

    expect(graph.current()).toBe("a");
  });

  it("rejects transition from terminal node", () => {
    const graph = new Graph(entries, {
      initial: "done"
    });

    expect(graph.next()).toMatchObject({
      ok: false,
      reason: "TERMINAL_NODE"
    });
  });

  it("rejects transition from blocked node", () => {
    const graph = new Graph(entries, {
      guards: [
        ["welcome", "profile", () => false]
      ]
    });

    expect(graph.next()).toMatchObject({
      ok: false,
      reason: "NO_AVAILABLE_TRANSITIONS"
    });
  });

  it("selects only allowed transition", () => {
    const graph = new Graph(
      [
        ["a", ["b", "c"]],
        ["b", []],
        ["c", []]
      ] as const,
      {
        guards: [
          ["a", "b", () => false]
        ]
      }
    );

    expect(graph.canNext()).toBe(true);

    graph.next();

    expect(graph.current()).toBe("c");
  });

  it("evaluates guard once per next call", () => {
    const guard = vi.fn(() => true);

    const graph = new Graph(entries, {
      guards: [
        ["welcome", "profile", guard]
      ]
    });

    graph.next();

    expect(guard).toHaveBeenCalledTimes(1);
  });

  it("updates history after next", () => {
    const graph = new Graph(entries);

    graph.next();
    graph.next();

    expect(graph.getHistory()).toEqual([
      "welcome",
      "profile",
      "payment"
    ]);
  });

  it("does not mutate state on rejected next", () => {
    const graph = new Graph(entries, {
      guards: [
        ["welcome", "profile", () => false]
      ]
    });

    const before = graph.getSnapshot();

    graph.next();

    expect(graph.getSnapshot()).toEqual(before);
  });
});