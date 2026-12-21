import { describe, expect, it, vi } from "vitest";

import {
  Graph,
  definePlugin,
  DuplicatePluginError,
  InvalidPluginError
} from "../index.js";

type Step = "welcome" | "profile" | "done";

const entries = [
  ["welcome", ["profile"]],
  ["profile", ["done"]],
  ["done", []]
] as const;

describe("Graph plugins", () => {
  it("creates graph without plugins", () => {
    const graph = new Graph(entries);

    expect(graph.getPlugins()).toEqual([]);
  });

  it("registers plugin", () => {
    const setup = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        definePlugin<Step>({
          name: "logger",
          setup
        })
      ]
    });

    expect(setup).toHaveBeenCalledTimes(1);
    expect(graph.hasPlugin("logger")).toBe(true);
  });

  it("returns registered plugin names", () => {
    const graph = new Graph(entries, {
      plugins: [
        { name: "logger", setup: () => {} },
        { name: "analytics", setup: () => {} }
      ]
    });

    expect(graph.getPlugins()).toEqual(["logger", "analytics"]);
  });

  it("rejects duplicate plugin names", () => {
    expect(
      () =>
        new Graph(entries, {
          plugins: [
            { name: "logger", setup: () => {} },
            { name: "logger", setup: () => {} }
          ]
        })
    ).toThrow(DuplicatePluginError);
  });

  it("rejects empty plugin names", () => {
    expect(
      () =>
        new Graph(entries, {
          plugins: [{ name: "  ", setup: () => {} }]
        })
    ).toThrow(InvalidPluginError);
  });

  it("provides graph state to plugin", () => {
    const plugin = definePlugin<Step>({
      name: "inspector",

      setup(api) {
        expect(api.current()).toBe("welcome");

        expect(api.getHistory()).toEqual(["welcome"]);

        expect(api.getNodes()).toEqual(["welcome", "profile", "done"]);

        expect(api.getEdges()).toEqual([
          ["welcome", "profile"],
          ["profile", "done"]
        ]);
      }
    });

    new Graph<Step>(entries, {
      plugins: [plugin]
    });
  });

  it("receives init event", () => {
    const listener = vi.fn();

    new Graph(entries, {
      plugins: [
        {
          name: "logger",

          setup(api) {
            return api.subscribe(listener);
          }
        }
      ]
    });

    expect(listener).toHaveBeenCalledTimes(1);

    expect(listener).toHaveBeenCalledWith(expect.anything(), {
      type: "init",
      current: "welcome"
    });
  });

  it("receives transition events", () => {
    const listener = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "logger",

          setup(api) {
            return api.subscribe(listener);
          }
        }
      ]
    });

    listener.mockClear();

    graph.next();

    expect(listener).toHaveBeenCalledTimes(1);

    expect(listener).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        type: "transition",
        from: "welcome",
        to: "profile"
      })
    );
  });

  it("executes plugin cleanup", () => {
    const cleanup = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "logger",
          setup: () => cleanup
        }
      ]
    });

    graph.disposePlugins();

    expect(cleanup).toHaveBeenCalledTimes(1);
    expect(graph.hasPlugin("logger")).toBe(false);
  });

  it("does not execute cleanup twice", () => {
    const cleanup = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "logger",
          setup: () => cleanup
        }
      ]
    });

    graph.disposePlugins();
    graph.disposePlugins();

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("automatically removes plugin subscriptions", () => {
    const listener = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "logger",

          setup(api) {
            api.subscribe(listener);
          }
        }
      ]
    });

    graph.disposePlugins();

    listener.mockClear();

    graph.next();

    expect(listener).not.toHaveBeenCalled();
  });

  it("preserves external subscriptions", () => {
    const listener = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "logger",
          setup: () => {}
        }
      ]
    });

    graph.subscribe(listener);

    graph.disposePlugins();

    listener.mockClear();

    graph.next();

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("disposes plugins in reverse order", () => {
    const calls: string[] = [];

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "first",

          setup() {
            return () => {
              calls.push("first");
            };
          }
        },
        {
          name: "second",

          setup() {
            return () => {
              calls.push("second");
            };
          }
        }
      ]
    });

    graph.disposePlugins();

    expect(calls).toEqual(["second", "first"]);
  });

  it("rolls back plugins after setup failure", () => {
    const cleanup = vi.fn();

    expect(
      () =>
        new Graph(entries, {
          plugins: [
            {
              name: "first",
              setup: () => cleanup
            },
            {
              name: "broken",

              setup() {
                throw new Error("Setup failed");
              }
            }
          ]
        })
    ).toThrow("Setup failed");

    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it("continues cleanup after an error", () => {
    const cleanup = vi.fn();

    const graph = new Graph(entries, {
      plugins: [
        {
          name: "first",
          setup: () => cleanup
        },
        {
          name: "broken",

          setup() {
            return () => {
              throw new Error("Cleanup failed");
            };
          }
        }
      ]
    });

    expect(() => graph.disposePlugins()).toThrow(AggregateError);

    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
