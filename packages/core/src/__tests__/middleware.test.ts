import { describe, expect, it, vi } from "vitest";

import { Graph } from "../index.js";

type Step = "welcome" | "profile" | "done";

type Payload = {
  confirmed: boolean;
};

type Context = {
  authorized: boolean;
};

const entries = [
  ["welcome", ["profile"]],
  ["profile", ["done"]],
  ["done", []]
] as const;

describe("Graph middleware", () => {
  it("allows transition without middleware", () => {
    const graph = new Graph(entries);

    expect(graph.goTo("profile").ok).toBe(true);
  });

  it("allows transition when middleware returns true", () => {
    const graph = new Graph(entries, {
      middleware: [() => true]
    });

    expect(graph.goTo("profile").ok).toBe(true);
    expect(graph.current()).toBe("profile");
  });

  it("rejects transition when middleware returns false", () => {
    const graph = new Graph(entries, {
      middleware: [() => false]
    });

    expect(graph.goTo("profile")).toEqual({
      ok: false,
      reason: "MIDDLEWARE_REJECTED",
      from: "welcome",
      to: "profile",
      payload: undefined
    });
  });

  it("executes middleware in registration order", () => {
    const calls: number[] = [];

    const graph = new Graph(entries, {
      middleware: [
        () => {
          calls.push(1);
          return true;
        },
        () => {
          calls.push(2);
          return true;
        },
        () => {
          calls.push(3);
          return true;
        }
      ]
    });

    graph.goTo("profile");

    expect(calls).toEqual([1, 2, 3]);
  });

  it("stops execution after rejection", () => {
    const first = vi.fn(() => true);
    const second = vi.fn(() => false);
    const third = vi.fn(() => true);

    const graph = new Graph(entries, {
      middleware: [first, second, third]
    });

    graph.goTo("profile");

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(third).not.toHaveBeenCalled();
  });

  it("passes transition parameters to middleware", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph<Step, Payload, Context>(entries, {
      context: {
        authorized: true
      },
      middleware: [middleware]
    });

    graph.goTo("profile", {
      confirmed: true
    });

    expect(middleware).toHaveBeenCalledWith({
      from: "welcome",
      to: "profile",
      context: {
        authorized: true
      },
      payload: {
        confirmed: true
      },
      source: "goTo"
    });
  });

  it("supports next transitions", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph(entries, {
      middleware: [middleware]
    });

    graph.next();

    expect(middleware).toHaveBeenCalledWith({
      from: "welcome",
      to: "profile",
      context: undefined,
      payload: undefined,
      source: "next"
    });
  });

  it("rejects next transitions", () => {
    const graph = new Graph(entries, {
      middleware: [() => false]
    });

    expect(graph.next()).toMatchObject({
      ok: false,
      reason: "MIDDLEWARE_REJECTED",
      available: ["profile"]
    });

    expect(graph.current()).toBe("welcome");
  });

  it("does not mutate state on rejection", () => {
    const graph = new Graph(entries, {
      middleware: [() => false]
    });

    const before = graph.getSnapshot();

    graph.goTo("profile");

    expect(graph.getSnapshot()).toEqual(before);
  });

  it("does not notify subscribers on rejection", () => {
    const listener = vi.fn();

    const graph = new Graph(entries, {
      middleware: [() => false]
    });

    graph.subscribe(listener);

    listener.mockClear();

    graph.goTo("profile");

    expect(listener).not.toHaveBeenCalled();
  });

  it("does not run middleware during inspection", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph(entries, {
      middleware: [middleware]
    });

    graph.canGoTo("profile");
    graph.canGo("welcome", "profile");
    graph.canNext();
    graph.getAvailableNext();
    graph.getSnapshot();

    expect(middleware).not.toHaveBeenCalled();
  });

  it("does not run middleware after guard rejection", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph(entries, {
      guards: [["welcome", "profile", () => false]],
      middleware: [middleware]
    });

    graph.goTo("profile");

    expect(middleware).not.toHaveBeenCalled();
  });

  it("does not run middleware for invalid transitions", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph(entries, {
      middleware: [middleware]
    });

    graph.goTo("done");

    expect(middleware).not.toHaveBeenCalled();
  });

  it("does not run middleware on back or reset", () => {
    const middleware = vi.fn(() => true);

    const graph = new Graph(entries, {
      middleware: [middleware]
    });

    graph.next();
    graph.back();
    graph.reset();

    expect(middleware).toHaveBeenCalledTimes(1);
  });

  it("prevents recursive transitions", () => {
    const graph: Graph<Step> = new Graph<Step>(entries, {
      middleware: [
        () => {
          graph.next();
          return true;
        }
      ]
    });

    expect(() => graph.next()).toThrow(
      "Cannot mutate graph while middleware is running"
    );

    expect(graph.current()).toBe("welcome");
  });

  it("releases the lock after middleware throws", () => {
    let shouldThrow = true;

    const graph = new Graph(entries, {
      middleware: [
        () => {
          if (shouldThrow) {
            shouldThrow = false;
            throw new Error("Middleware failed");
          }

          return true;
        }
      ]
    });

    expect(() => graph.next()).toThrow("Middleware failed");

    expect(graph.current()).toBe("welcome");
    expect(graph.next().ok).toBe(true);
  });

  it("uses the latest context", () => {
    const graph = new Graph<Step, Payload, Context>(entries, {
      context: {
        authorized: false
      },
      middleware: [({ context }) => context.authorized]
    });

    expect(graph.next().ok).toBe(false);

    graph.setContext({
      authorized: true
    });

    expect(graph.next().ok).toBe(true);
  });
});
