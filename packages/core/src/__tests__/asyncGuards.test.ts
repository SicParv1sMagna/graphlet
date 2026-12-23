import { describe, expect, it, vi } from "vitest";
import {
  Graph,
  DuplicateGuardError,
  InvalidGuardEdgeError,
  UnknownNodeError
} from "../index.js";

const entries = [
  ["a", ["b", "c"]],
  ["b", ["c"]],
  ["c", []]
] as const;
const allow = async () => true;
const wait = () => new Promise<boolean>(() => {});

describe("async guards", () => {
  it("validates async edges and duplicates", () => {
    expect(
      () => new Graph<string>(entries, { guards: [["a", "d", allow]] })
    ).toThrow(UnknownNodeError);
    expect(
      () => new Graph<string>(entries, { guards: [["b", "a", allow]] })
    ).toThrow(InvalidGuardEdgeError);
    expect(
      () =>
        new Graph(entries, {
          guards: [
            ["a", "b", allow],
            ["a", "b", allow]
          ]
        })
    ).toThrow(DuplicateGuardError);
  });

  it("selects the result shape from the actual guard value", async () => {
    let remote = false;
    const g = new Graph(entries, {
      guards: [["a", "b", () => (remote ? Promise.resolve(true) : false)]]
    });
    expect(g.goTo("b")).toMatchObject({ reason: "GUARD_REJECTED" });
    remote = true;
    const p = g.goTo("b");
    expect(p).toBeInstanceOf(Promise);
    expect((await p).ok).toBe(true);
    expect(g.isPending()).toBe(false);
  });

  it("runs mixed checks once in edge order without treating promises as truthy", async () => {
    const calls: string[] = [];
    const g = new Graph(entries, {
      guards: [
        [
          "a",
          "b",
          async () => {
            calls.push("b");
            return false;
          }
        ],
        [
          "a",
          "c",
          () => {
            calls.push("c");
            return true;
          }
        ]
      ]
    });
    expect(await g.next()).toMatchObject({ ok: true, current: "c" });
    expect(calls).toEqual(["b", "c"]);
  });

  it("preserves immediate results for sync edges and early failures", () => {
    const g = new Graph(entries, {
      guards: [
        ["a", "b", () => true],
        ["b", "c", allow]
      ]
    });
    expect(g.goTo("a")).toMatchObject({ reason: "TRANSITION_NOT_ALLOWED" });
    expect(g.goTo("b").ok).toBe(true);
    expect(g.isPending()).toBe(false);
    expect(g.canGo("a", "c")).toBe(true);
    expect(g.canGo("b", "c")).toBeInstanceOf(Promise);
  });

  it("preserves sync exceptions and releases the transition", () => {
    const g = new Graph(entries, {
      guards: [
        [
          "a",
          "b",
          () => {
            throw new Error("sync");
          }
        ]
      ]
    });
    expect(() => g.goTo("b")).toThrow("sync");
    expect(g.isPending()).toBe(false);
    expect(g.goTo("c").ok).toBe(true);
  });

  it("runs checks once in order and commits before notification", async () => {
    const calls: string[] = [];
    const g = new Graph<string, string, number>(entries, {
      context: 42,
      guards: [
        [
          "a",
          "b",
          async ({ context, signal }) => {
            calls.push("async");
            return context === 42 && !signal.aborted;
          }
        ]
      ],
      middleware: [
        ({ payload, source }) => {
          calls.push(source);
          return payload === "ok";
        }
      ]
    });
    g.subscribe((snapshot, event) => {
      if (event.type === "transition") {
        expect(g.isPending()).toBe(false);
        expect(snapshot.history).toEqual(["a", "b"]);
        calls.push("transition");
      }
    });
    expect(await g.goTo("b", "ok")).toMatchObject({
      ok: true,
      current: "b",
      payload: "ok"
    });
    expect(calls).toEqual(["async", "goTo", "transition"]);
  });

  it("preserves failure reasons", async () => {
    const g = new Graph<string>(entries, {
      guards: [["a", "b", async () => false]],
      middleware: [() => false]
    });
    expect(await g.goTo("x")).toMatchObject({ reason: "UNKNOWN_NODE" });
    expect(await g.goTo("a")).toMatchObject({
      reason: "TRANSITION_NOT_ALLOWED"
    });
    expect(await g.goTo("b")).toMatchObject({ reason: "GUARD_REJECTED" });
    expect(await g.next()).toMatchObject({
      reason: "MIDDLEWARE_REJECTED",
      available: ["c"]
    });
    expect(g.getHistory()).toEqual(["a"]);
  });

  it("supports async inspections without committing", async () => {
    const g = new Graph(entries, { guards: [["b", "c", allow]] });
    g.goTo("b");
    expect(g.isBlocked()).toBeInstanceOf(Promise);
    expect(await g.isBlocked()).toBe(false);
    expect(await g.canNext()).toBe(true);
    expect(await g.canGo("b", "c")).toBe(true);
    expect(await g.canGoTo("c")).toBe(true);
    expect(await g.getAvailableNext()).toEqual(["c"]);
    expect(g.current()).toBe("b");
    expect((await g.next()).ok).toBe(true);
    expect(await g.next()).toMatchObject({ reason: "TERMINAL_NODE" });
  });

  it("handles ambiguous and blocked paths", async () => {
    const g = new Graph(entries, {
      guards: [
        ["a", "b", allow],
        ["b", "c", async () => false]
      ]
    });
    expect(await g.next()).toMatchObject({
      reason: "AMBIGUOUS_TRANSITION",
      available: ["b", "c"]
    });
    await g.goTo("b");
    expect(await g.next()).toMatchObject({
      reason: "NO_AVAILABLE_TRANSITIONS"
    });
  });

  it("rejects concurrent writes and cancels even uncooperative guards", async () => {
    let signal: AbortSignal | undefined;
    const g = new Graph(entries, {
      guards: [
        [
          "a",
          "b",
          (params) => {
            signal = params.signal;
            return wait();
          }
        ]
      ]
    });
    const p = g.goTo("b");
    expect(g.isPending()).toBe(true);
    for (const result of [g.next(), g.goTo("c")]) {
      expect(result).toMatchObject({ reason: "TRANSITION_PENDING" });
    }
    expect(g.cancelPending()).toBe(true);
    expect(signal?.aborted).toBe(true);
    expect(g.cancelPending()).toBe(false);
    expect(await p).toMatchObject({ reason: "TRANSITION_CANCELLED" });
    expect(g.current()).toBe("a");
  });

  it.each(["reset", "back", "clearHistory", "setContext"] as const)(
    "invalidates pending on %s",
    async (op) => {
      const g = new Graph<string, unknown, number>(entries, {
        context: 1,
        guards: [["b", "c", wait]]
      });
      g.goTo("b");
      const p = g.next();
      if (op === "setContext") g.setContext(2);
      else g[op]();
      expect(await p).toMatchObject({ reason: "TRANSITION_CANCELLED" });
      expect(g.isPending()).toBe(false);
      expect(g.current()).toBe(op === "back" || op === "reset" ? "a" : "b");
    }
  );

  it("never commits stale results or clears a newer operation", async () => {
    let finish!: (value: boolean) => void;
    const g = new Graph(entries, {
      guards: [
        [
          "a",
          "b",
          () =>
            new Promise<boolean>((resolve) => {
              finish = resolve;
            })
        ],
        ["a", "c", wait]
      ]
    });
    const first = g.goTo("b");
    g.cancelPending();
    const second = g.goTo("c");
    finish(true);
    expect(await first).toMatchObject({ reason: "TRANSITION_CANCELLED" });
    expect(g.isPending()).toBe(true);
    g.cancelPending();
    await second;
    expect(g.getHistory()).toEqual(["a"]);
  });

  it("propagates rejected guards and releases pending", async () => {
    const g = new Graph(entries, {
      guards: [
        [
          "a",
          "b",
          async () => {
            throw new Error("offline");
          }
        ]
      ]
    });
    await expect(g.goTo("b")).rejects.toThrow("offline");
    expect(g.isPending()).toBe(false);
    expect(g.goTo("c").ok).toBe(true);
  });

  it("cancels between guard resolution and commit", async () => {
    const middleware = vi.fn(() => true);
    const g = new Graph(entries, {
      guards: [["a", "b", allow]],
      middleware: [middleware]
    });
    const p = g.goTo("b");
    await Promise.resolve();
    g.cancelPending();
    expect(await p).toMatchObject({ reason: "TRANSITION_CANCELLED" });
    expect(middleware).not.toHaveBeenCalled();
    expect(g.current()).toBe("a");
  });

  it("stops checking further edges on cancellation", async () => {
    const later = vi.fn(allow);
    const g = new Graph(entries, {
      guards: [
        ["a", "b", allow],
        ["a", "c", later]
      ]
    });
    const p = g.next();
    g.cancelPending();
    expect(await p).toMatchObject({ reason: "TRANSITION_CANCELLED" });
    expect(later).not.toHaveBeenCalled();
  });

  it("passes the next source and payload to middleware exactly once", async () => {
    const middleware = vi.fn(() => true);
    const g = new Graph(entries, {
      guards: [["a", "b", async () => false]],
      middleware: [middleware]
    });
    expect(await g.next("test")).toMatchObject({ ok: true, current: "c" });
    expect(middleware).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        source: "next",
        payload: "test",
        from: "a",
        to: "c"
      })
    );
  });
});
