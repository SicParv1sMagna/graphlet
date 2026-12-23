import { describe, expect, it, vi } from "vitest";

import {
  DuplicateGuardError,
  Graph,
  InvalidGuardEdgeError,
  UnknownNodeError
} from "../index.js";

type Node = "welcome" | "login" | "profile" | "done";

type Context = {
  authorized: boolean;
  verified: boolean;
};

const entries = [
  ["welcome", ["login", "profile"]],
  ["login", ["profile"]],
  ["profile", ["done"]],
  ["done", []]
] as const;

function createGraph() {
  return new Graph<Node, unknown, Context>(entries, {
    initial: "welcome",

    context: {
      authorized: false,
      verified: false
    },

    guards: [
      ["welcome", "login", ({ context }) => !context.authorized],
      ["welcome", "profile", ({ context }) => context.authorized],
      ["login", "profile", ({ context }) => context.authorized],
      ["profile", "done", ({ context }) => context.verified]
    ]
  });
}

describe("Graph guards", () => {
  it("allows transition without guard", () => {
    const graph = new Graph(entries);

    expect(graph.canGoTo("profile")).toBe(true);
    expect(graph.goTo("profile").ok).toBe(true);
  });

  it("allows transition when guard returns true", () => {
    const graph = createGraph();

    expect(graph.canGoTo("login")).toBe(true);

    const result = graph.goTo("login");

    expect(result.ok).toBe(true);
    expect(graph.current()).toBe("login");
  });

  it("rejects transition when guard returns false", () => {
    const graph = createGraph();

    expect(graph.canGoTo("profile")).toBe(false);

    expect(graph.goTo("profile")).toEqual({
      ok: false,
      reason: "GUARD_REJECTED",
      from: "welcome",
      to: "profile",
      payload: undefined
    });
  });

  it("preserves payload on rejection", () => {
    const graph = createGraph();

    const payload = {
      source: "button"
    };

    const result = graph.goTo("profile", payload);

    expect(result).toMatchObject({
      ok: false,
      reason: "GUARD_REJECTED",
      payload
    });
  });

  it("does not mutate state on rejection", () => {
    const graph = createGraph();

    const before = graph.getSnapshot();

    graph.goTo("profile");

    expect(graph.getSnapshot()).toEqual(before);
  });

  it("does not notify listeners on rejection", () => {
    const graph = createGraph();

    const listener = vi.fn();

    graph.subscribe(listener);

    listener.mockClear();

    graph.goTo("profile");

    expect(listener).not.toHaveBeenCalled();
  });

  it("evaluates guards with updated context", () => {
    const graph = createGraph();

    expect(graph.canGoTo("profile")).toBe(false);

    graph.setContext((ctx) => ({
      ...ctx,
      authorized: true
    }));

    expect(graph.canGoTo("profile")).toBe(true);
    expect(graph.canGoTo("login")).toBe(false);
  });

  it("returns all structural next nodes", () => {
    const graph = createGraph();

    expect(graph.getNext()).toEqual(["login", "profile"]);
  });

  it("returns only available next nodes", () => {
    const graph = createGraph();

    expect(graph.getAvailableNext()).toEqual(["login"]);

    graph.setContext((ctx) => ({
      ...ctx,
      authorized: true
    }));

    expect(graph.getAvailableNext()).toEqual(["profile"]);
  });

  it("checks structural edges independently", () => {
    const graph = createGraph();

    expect(graph.hasEdge("welcome", "profile")).toBe(true);
    expect(graph.canGo("welcome", "profile")).toBe(false);
  });

  it("returns TRANSITION_NOT_ALLOWED for missing edge", () => {
    const graph = createGraph();

    expect(graph.goTo("done")).toMatchObject({
      ok: false,
      reason: "TRANSITION_NOT_ALLOWED"
    });
  });

  it("rejects guards for missing edges", () => {
    expect(
      () =>
        new Graph<Node>(entries, {
          guards: [["welcome", "done", () => true]]
        })
    ).toThrow(InvalidGuardEdgeError);
  });

  it("rejects duplicate guards", () => {
    expect(
      () =>
        new Graph<Node>(entries, {
          guards: [
            ["welcome", "login", () => true],
            ["welcome", "login", () => false]
          ]
        })
    ).toThrow(DuplicateGuardError);
  });

  it("rejects guards for unknown nodes", () => {
    expect(
      () =>
        new Graph<string>(entries, {
          guards: [["welcome", "unknown", () => true]]
        })
    ).toThrow(UnknownNodeError);
  });

  it("evaluates guard once per transition", () => {
    const guard = vi.fn(() => true);

    const graph = new Graph<Node>(entries, {
      guards: [["welcome", "login", guard]]
    });

    graph.goTo("login");

    expect(guard).toHaveBeenCalledTimes(1);
  });

  it("passes from, to and context to guard", () => {
    const guard = vi.fn(() => true);

    const graph = new Graph<Node, unknown, Context>(entries, {
      context: {
        authorized: false,
        verified: false
      },
      guards: [["welcome", "login", guard]]
    });

    graph.goTo("login");

    expect(guard).toHaveBeenCalledWith({
      signal: expect.any(AbortSignal),
      from: "welcome",
      to: "login",
      context: {
        authorized: false,
        verified: false
      }
    });
  });

  it("supports object nodes", () => {
    const a = { id: 1 };
    const b = { id: 2 };

    const graph = new Graph<{ id: number }>(
      [
        [a, [b]],
        [b, []]
      ],
      {
        guards: [[a, b, () => false]]
      }
    );

    expect(graph.hasEdge(a, b)).toBe(true);
    expect(graph.canGoTo(b)).toBe(false);
  });

  it("preserves back behavior", () => {
    const graph = createGraph();

    graph.goTo("login");
    graph.back();

    expect(graph.current()).toBe("welcome");
  });

  it("preserves reset behavior", () => {
    const graph = createGraph();

    graph.goTo("login");
    graph.reset();

    expect(graph.current()).toBe("welcome");
    expect(graph.getHistory()).toEqual(["welcome"]);
  });
});
