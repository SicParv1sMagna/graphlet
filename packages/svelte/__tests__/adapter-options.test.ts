import { describe, expect, expectTypeOf, it, vi } from "vitest";
import type { Component } from "svelte";

import { createComponentGraph } from "../src/createComponentGraph.js";
import type { GoToResult, MaybePromise } from "@graphlet/core";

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

const Welcome = vi.fn() as Component;
const Profile = vi.fn() as Component;
const Done = vi.fn() as Component;

const components = {
  welcome: Welcome,
  profile: Profile,
  done: Done
};

describe("React adapter options", () => {
  it("preserves initial node", () => {
    const graph = createComponentGraph()(entries, {
      initial: "profile",
      components
    });

    expect(graph.current()).toBe("profile");
  });

  it("preserves components", () => {
    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components
    });

    expect(graph.components).toBe(components);

    expect(graph.components.welcome).toBe(Welcome);
    expect(graph.components.profile).toBe(Profile);
    expect(graph.components.done).toBe(Done);
  });

  it("forwards context", () => {
    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",
      context: {
        authorized: true
      },
      components
    });

    expect(graph.getContext()).toEqual({
      authorized: true
    });
  });

  it("forwards guards", () => {
    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",

      context: {
        authorized: false
      },

      components,

      guards: [["welcome", "profile", ({ context }) => context.authorized]]
    });

    expect(graph.canGoTo("profile")).toBe(false);

    expect(graph.goTo("profile")).toMatchObject({
      ok: false,
      reason: "GUARD_REJECTED"
    });

    graph.setContext({
      authorized: true
    });

    expect(graph.canGoTo("profile")).toBe(true);
  });

  it("forwards middleware", () => {
    const middleware = vi.fn(() => false);

    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components,
      middleware: [middleware]
    });

    expect(graph.goTo("profile")).toMatchObject({
      ok: false,
      reason: "MIDDLEWARE_REJECTED"
    });

    expect(middleware).toHaveBeenCalledTimes(1);

    expect(graph.current()).toBe("welcome");
  });

  it("forwards typed middleware payload", () => {
    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",

      context: {
        authorized: true
      },

      components,

      middleware: [({ payload }) => payload?.confirmed === true]
    });

    expect(
      graph.next({
        confirmed: false
      })
    ).toMatchObject({
      ok: false,
      reason: "MIDDLEWARE_REJECTED"
    });

    expect(
      graph.next({
        confirmed: true
      }).ok
    ).toBe(true);
  });

  it("registers plugins", () => {
    const setup = vi.fn();

    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components,

      plugins: [
        {
          name: "logger",
          setup
        }
      ]
    });

    expect(setup).toHaveBeenCalledTimes(1);
    expect(graph.hasPlugin("logger")).toBe(true);
    expect(graph.getPlugins()).toEqual(["logger"]);
  });

  it("receives plugin events", () => {
    const listener = vi.fn();

    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components,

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

  it("disposes plugins", () => {
    const cleanup = vi.fn();

    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components,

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

  it("checks guards before middleware", () => {
    const middleware = vi.fn(() => true);

    const graph = createComponentGraph()(entries, {
      initial: "welcome",
      components,

      guards: [["welcome", "profile", () => false]],

      middleware: [middleware]
    });

    expect(graph.goTo("profile")).toMatchObject({
      ok: false,
      reason: "GUARD_REJECTED"
    });

    expect(middleware).not.toHaveBeenCalled();
  });

  it("supports all options together", () => {
    const listener = vi.fn();

    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",

      context: {
        authorized: false
      },

      components,

      guards: [["welcome", "profile", ({ context }) => context.authorized]],

      middleware: [({ payload }) => payload?.confirmed === true],

      plugins: [
        {
          name: "logger",

          setup(api) {
            return api.subscribe(listener);
          }
        }
      ]
    });

    expect(graph.isBlocked()).toBe(true);

    graph.setContext({
      authorized: true
    });

    expect(graph.canNext()).toBe(true);

    expect(
      graph.next({
        confirmed: false
      }).ok
    ).toBe(false);

    expect(
      graph.next({
        confirmed: true
      }).ok
    ).toBe(true);

    expect(graph.current()).toBe("profile");

    expect(graph.getHistory()).toEqual(["welcome", "profile"]);

    expect(graph.components.profile).toBe(Profile);

    expect(listener).toHaveBeenCalledTimes(3);
  });

  it("preserves mixed guard return types", async () => {
    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",
      components,

      context: {
        authorized: true
      },

      guards: [
        ["welcome", "profile", ({ context }) => context.authorized],
        [
          "profile",
          "done",
          async ({ context, signal }) => context.authorized && !signal.aborted
        ]
      ]
    });

    type Node = (typeof entries)[number][0];

    expectTypeOf(graph.canGo("welcome", "profile")).toEqualTypeOf<boolean>();

    expectTypeOf(graph.canGo("profile", "done")).toEqualTypeOf<
      Promise<boolean>
    >();

    const first = graph.goTo("profile");

    expectTypeOf(first).toEqualTypeOf<GoToResult<Node, Payload>>();

    expect(first.ok).toBe(true);

    const result = graph.goTo("done");

    expectTypeOf(result).toEqualTypeOf<
      MaybePromise<GoToResult<Node, Payload>>
    >();

    expect(result).toBeInstanceOf(Promise);

    expect((await result).ok).toBe(true);
  });

  it("cancels a pending guard when context changes", async () => {
    const graph = createComponentGraph<Payload, Context>()(entries, {
      initial: "welcome",
      components,

      context: {
        authorized: true
      },

      guards: [["welcome", "profile", async () => true]]
    });

    const transition = graph.next();

    expect(graph.isPending()).toBe(true);

    graph.setContext({
      authorized: false
    });

    expect(await transition).toMatchObject({
      ok: false,
      reason: "TRANSITION_CANCELLED"
    });

    expect(graph.isPending()).toBe(false);

    expect(graph.getHistory()).toEqual(["welcome"]);
  });
});
