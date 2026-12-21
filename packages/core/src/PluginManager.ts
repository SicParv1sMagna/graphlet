import { DuplicatePluginError, InvalidPluginError } from "./errors.js";

import type { GraphPlugin, PluginAPI, PluginCleanup } from "./types.js";

export class PluginManager<Node, Payload = unknown, Context = undefined> {
  private readonly plugins = new Map<string, PluginCleanup>();

  constructor(private readonly api: PluginAPI<Node, Payload, Context>) {}

  install(plugins: ReadonlyArray<GraphPlugin<Node, Payload, Context>>): void {
    this.validate(plugins);

    try {
      for (const plugin of plugins) {
        this.register(plugin);
      }
    } catch (error) {
      try {
        this.dispose();
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Plugin initialization and cleanup failed"
        );
      }

      throw error;
    }
  }

  has(name: string): boolean {
    return this.plugins.has(name);
  }

  getNames(): string[] {
    return [...this.plugins.keys()];
  }

  dispose(): void {
    const cleanups = [...this.plugins.values()].reverse();

    this.plugins.clear();

    this.runCleanups(cleanups);
  }

  private validate(
    plugins: ReadonlyArray<GraphPlugin<Node, Payload, Context>>
  ): void {
    const names = new Set(this.plugins.keys());

    for (const plugin of plugins) {
      if (typeof plugin.name !== "string" || plugin.name.trim().length === 0) {
        throw new InvalidPluginError("Plugin name cannot be empty");
      }

      if (typeof plugin.setup !== "function") {
        throw new InvalidPluginError(
          `Plugin "${plugin.name}" must have a setup function`
        );
      }

      if (names.has(plugin.name)) {
        throw new DuplicatePluginError(plugin.name);
      }

      names.add(plugin.name);
    }
  }

  private register(plugin: GraphPlugin<Node, Payload, Context>): void {
    const subscriptions = new Set<PluginCleanup>();

    let disposed = false;

    const api: PluginAPI<Node, Payload, Context> = {
      ...this.api,

      subscribe: (listener) => {
        if (disposed) {
          throw new InvalidPluginError(
            `Plugin "${plugin.name}" has been disposed`
          );
        }

        const unsubscribe = this.api.subscribe((snapshot, event) =>
          listener(snapshot, event)
        );

        subscriptions.add(unsubscribe);

        return () => {
          if (subscriptions.delete(unsubscribe)) {
            unsubscribe();
          }
        };
      }
    };

    let cleanup: void | PluginCleanup;

    const dispose = () => {
      if (disposed) return;

      disposed = true;

      const cleanups = [...subscriptions];

      subscriptions.clear();

      if (typeof cleanup === "function") {
        cleanups.push(cleanup);
      }

      this.runCleanups(cleanups);
    };

    try {
      cleanup = plugin.setup(Object.freeze(api));

      if (cleanup !== undefined && typeof cleanup !== "function") {
        throw new InvalidPluginError(
          `Plugin "${plugin.name}" returned an invalid cleanup`
        );
      }

      this.plugins.set(plugin.name, dispose);
    } catch (error) {
      try {
        dispose();
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          `Plugin "${plugin.name}" initialization failed`
        );
      }

      throw error;
    }
  }

  private runCleanups(cleanups: PluginCleanup[]): void {
    const errors: unknown[] = [];

    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }

    if (errors.length > 0) {
      throw new AggregateError(errors, "Plugin cleanup failed");
    }
  }
}
