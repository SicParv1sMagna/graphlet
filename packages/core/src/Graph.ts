import {
  DuplicateGuardError,
  EmptyGraphError,
  InvalidGuardEdgeError,
  InvalidInitialNodeError,
  UnknownNodeError
} from "./errors.js";

import type {
  BackResult,
  ContextUpdater,
  GoToResult,
  GoToSuccess,
  GraphEntries,
  GraphEvent,
  GraphGuard,
  GuardEntries,
  MaybePromise,
  GraphListener,
  GraphMiddleware,
  GraphOptions,
  GraphSnapshot,
  MiddlewareParams,
  MiddlewareSource,
  NextFailureReason,
  NextResult,
  TransitionFailureReason,
  PluginAPI
} from "./types.js";

import { PluginManager } from "./PluginManager.js";

import {
  isPromiseLike,
  mapMaybe,
  settleGuard
} from "./internal/maybePromise.js";
import type { EdgeCheck, Guarded, SyncGuards } from "./internal/guardTypes.js";

export class Graph<
  Node,
  Payload = unknown,
  Context = undefined,
  const Guards extends GuardEntries<Node, Context> = SyncGuards<Node, Context>
> {
  private readonly adjacency = new Map<Node, Node[]>();
  private readonly initial: Node;

  private currentNode: Node;
  private currentContext: Context;
  private readonly history: Node[];

  private readonly listeners = new Set<GraphListener<Node, Payload, Context>>();
  private readonly guards = new Map<
    Node,
    Map<Node, GraphGuard<Node, Context>>
  >();
  private readonly middleware: ReadonlyArray<
    GraphMiddleware<Node, Payload, Context>
  >;
  private readonly pluginManager: PluginManager<Node, Payload, Context>;

  private pending = false;
  private activeTransition: AbortController | undefined;

  private readonly notifications: Array<{
    snapshot: GraphSnapshot<Node, Context>;
    event: GraphEvent<Node, Payload, Context>;
    listeners: GraphListener<Node, Payload, Context>[];
  }> = [];
  private isRunningMiddleware = false;

  constructor(
    entries: GraphEntries<Node>,
    options: GraphOptions<Node, Context, Payload, Guards> = {}
  ) {
    for (const [node, next] of entries) {
      this.adjacency.set(node, [...next]);
    }

    const firstNode = entries[0]?.[0];
    const initial = options.initial ?? firstNode;

    if (initial === undefined) {
      throw new EmptyGraphError();
    }

    if (!this.adjacency.has(initial)) {
      throw new InvalidInitialNodeError(String(initial));
    }

    this.initial = initial;
    this.currentNode = initial;
    this.currentContext = options.context as Context;
    this.history = [initial];
    this.middleware = [...(options.middleware ?? [])];

    for (const [from, to, guard] of options.guards ?? []) {
      this.registerGuard(from, to, guard);
    }

    this.pluginManager = new PluginManager<Node, Payload, Context>(
      this.createPluginAPI()
    );

    this.pluginManager.install(options.plugins ?? []);
  }

  hasNode(node: Node): boolean {
    return this.adjacency.has(node);
  }

  hasEdge(from: Node, to: Node): boolean {
    return this.adjacency.get(from)?.includes(to) ?? false;
  }

  assertNode(node: Node): void {
    if (!this.hasNode(node)) {
      throw new UnknownNodeError(String(node));
    }
  }

  getNodes(): Node[] {
    return [...this.adjacency.keys()];
  }

  getNext(node: Node = this.currentNode): Node[] {
    this.assertNode(node);

    return [...(this.adjacency.get(node) ?? [])];
  }

  getAvailableNext<const F extends Node = Node>(
    node?: F
  ): Guarded<Guards, F, Node, Node[]>;
  getAvailableNext(node: Node = this.currentNode): MaybePromise<Node[]> {
    return this.inspectNext(node);
  }

  private inspectNext(node: Node, signal?: AbortSignal): MaybePromise<Node[]> {
    const targets = this.getNext(node);
    const context = this.currentContext;
    const available: Node[] = [];
    let index = 0;
    // Keep insertion order, never re-run a guard, and stop scheduling on cancellation.
    const run = (): MaybePromise<Node[]> => {
      while (index < targets.length && !signal?.aborted) {
        const to = targets[index++]!;
        if (!this.hasNode(to)) continue;
        const allowed = this.passesGuard(node, to, context, signal);
        if (isPromiseLike(allowed))
          return allowed.then((ok) => {
            if (ok) available.push(to);
            return run();
          });
        if (allowed) available.push(to);
      }
      return available;
    };
    return run();
  }

  getEdges(): Array<[Node, Node]> {
    const edges: Array<[Node, Node]> = [];

    for (const [from, targets] of this.adjacency.entries()) {
      for (const to of targets) {
        edges.push([from, to]);
      }
    }

    return edges;
  }

  current(): Node {
    return this.currentNode;
  }

  is(node: Node): boolean {
    return this.currentNode === node || Object.is(this.currentNode, node);
  }

  getInitial(): Node {
    return this.initial;
  }

  isInitial(): boolean {
    return this.is(this.initial);
  }

  isTerminal(node: Node = this.currentNode): boolean {
    this.assertNode(node);

    return (this.adjacency.get(node)?.length ?? 0) === 0;
  }

  isBlocked<const F extends Node = Node>(
    node?: F
  ): Guarded<Guards, F, Node, boolean>;
  isBlocked(node: Node = this.currentNode): MaybePromise<boolean> {
    return (
      !this.isTerminal(node) &&
      mapMaybe(this.inspectNext(node), (available) => !available.length)
    );
  }

  canNext(): Guarded<Guards, Node, Node, boolean>;
  canNext(): MaybePromise<boolean> {
    return mapMaybe(
      this.inspectNext(this.currentNode),
      (available) => available.length === 1
    );
  }

  hasAvailableNext<const F extends Node = Node>(
    node?: F
  ): Guarded<Guards, F, Node, boolean>;
  hasAvailableNext(node: Node = this.currentNode): MaybePromise<boolean> {
    return mapMaybe(
      this.inspectNext(node),
      (available) => available.length > 0
    );
  }

  getContext(): Context {
    return this.currentContext;
  }

  getHistory(): Node[] {
    return [...this.history];
  }

  getPrevious(): Node | undefined {
    return this.history[this.history.length - 2];
  }

  hasVisited(node: Node): boolean {
    return this.history.includes(node);
  }

  getSnapshot(): GraphSnapshot<Node, Context> {
    return {
      pending: this.pending,
      current: this.currentNode,
      next: this.getNext(),
      context: this.currentContext,
      history: this.getHistory()
    };
  }

  canGo<const F extends Node, const T extends Node>(
    from: F,
    to: T
  ): EdgeCheck<Guards, F, T>;
  canGo(from: Node, to: Node): MaybePromise<boolean> {
    return mapMaybe(
      this.getTransitionFailure(from, to),
      (reason) => reason === undefined
    );
  }

  canGoTo<const T extends Node>(to: T): Guarded<Guards, Node, T, boolean>;
  canGoTo(to: Node): MaybePromise<boolean> {
    return this.canGo(this.currentNode, to);
  }

  goTo<const T extends Node>(
    to: T,
    payload?: Payload
  ): Guarded<Guards, Node, T, GoToResult<Node, Payload>>;
  goTo(to: Node, payload?: Payload): MaybePromise<GoToResult<Node, Payload>> {
    this.assertWritable();
    const from = this.currentNode;
    const failure = (reason: TransitionFailureReason) =>
      ({ ok: false, reason, from, to, payload }) as const;
    if (this.activeTransition) return failure("TRANSITION_PENDING");
    return this.evaluateTransition<
      TransitionFailureReason | undefined,
      GoToResult<Node, Payload>
    >(
      (signal) => this.getTransitionFailure(from, to, signal),
      failure("TRANSITION_CANCELLED"),
      (reason) => {
        if (reason !== undefined) return failure(reason);
        if (!this.runMiddleware(to, payload, "goTo"))
          return failure("MIDDLEWARE_REJECTED");
        return this.commitTransition(to, payload);
      }
    );
  }

  next(
    payload?: Payload
  ): Guarded<Guards, Node, Node, NextResult<Node, Payload>>;
  next(payload?: Payload): MaybePromise<NextResult<Node, Payload>> {
    this.assertWritable();
    const from = this.currentNode;
    const failure = (reason: NextFailureReason, available: Node[] = []) =>
      ({ ok: false, reason, from, available, payload }) as const;
    if (this.activeTransition) return failure("TRANSITION_PENDING");
    return this.evaluateTransition<Node[], NextResult<Node, Payload>>(
      (signal) => this.inspectNext(from, signal),
      failure("TRANSITION_CANCELLED"),
      (available) => {
        if (!available.length)
          return failure(
            this.isTerminal(from) ? "TERMINAL_NODE" : "NO_AVAILABLE_TRANSITIONS"
          );
        if (available.length > 1)
          return failure("AMBIGUOUS_TRANSITION", available);
        const to = available[0]!;
        if (!this.runMiddleware(to, payload, "next"))
          return failure("MIDDLEWARE_REJECTED", available);
        return this.commitTransition(to, payload);
      }
    );
  }

  isPending(): boolean {
    return this.pending;
  }

  cancelPending(): boolean {
    this.assertWritable();
    if (!this.pending) return false;
    return this.abortTransition(true);
  }

  private setPending(pending: boolean, notify = true): void {
    if (this.pending === pending) return;

    this.pending = pending;
    if (notify) {
      this.notify({ type: "pending", current: this.currentNode, pending });
    }
  }

  // State-changing methods publish their own event with pending=false.
  private abortTransition(notify = false): boolean {
    const controller = this.activeTransition;
    if (!controller) return false;

    this.activeTransition = undefined;
    try {
      this.setPending(false, notify);
    } finally {
      controller.abort();
    }
    return true;
  }

  private evaluateTransition<T, R>(
    check: (signal?: AbortSignal) => MaybePromise<T>,
    cancelled: R,
    commit: (result: T) => R
  ): MaybePromise<R> {
    if (this.guards.size === 0) return mapMaybe(check(), commit);

    // Block nested transitions immediately. Only async guards set pending.
    const controller = new AbortController();
    this.activeTransition = controller;

    const release = () => {
      if (this.activeTransition !== controller) return;
      this.activeTransition = undefined;
      this.setPending(false);
    };

    const finish = (result: T): R => {
      if (this.activeTransition !== controller) return cancelled;
      try {
        return commit(result);
      } finally {
        // Success releases the controller in commitTransition before notification.
        // On refusal or exception we still own it and must notify subscribers.
        release();
      }
    };

    let value: MaybePromise<T>;
    try {
      value = check(controller.signal);
    } catch (error) {
      release();
      throw error;
    }
    if (!isPromiseLike(value)) return finish(value);

    const task = settleGuard(
      value,
      controller.signal,
      cancelled,
      finish
    ).finally(release);
    if (this.activeTransition === controller) {
      try {
        this.setPending(true);
      } catch (error) {
        if (this.activeTransition === controller) this.abortTransition(true);
        throw error;
      }
    }
    return task;
  }

  setContext(context: Context): GraphSnapshot<Node, Context>;
  setContext(updater: ContextUpdater<Context>): GraphSnapshot<Node, Context>;
  setContext(
    nextContextOrUpdater: Context | ContextUpdater<Context>
  ): GraphSnapshot<Node, Context> {
    this.assertWritable();

    const previousContext = this.currentContext;

    this.currentContext =
      typeof nextContextOrUpdater === "function"
        ? (nextContextOrUpdater as ContextUpdater<Context>)(this.currentContext)
        : nextContextOrUpdater;

    this.abortTransition();
    this.notify({
      type: "context",
      current: this.currentNode,
      previousContext,
      context: this.currentContext
    });

    return this.getSnapshot();
  }

  canGoBack(): boolean {
    return this.history.length > 1;
  }

  back(): BackResult<Node> {
    this.assertWritable();

    if (!this.canGoBack()) {
      return {
        ok: false,
        reason: "EMPTY_HISTORY",
        current: this.currentNode
      };
    }

    const from = this.currentNode;

    this.history.pop();

    const previous = this.history[this.history.length - 1];

    if (previous === undefined) {
      return {
        ok: false,
        reason: "EMPTY_HISTORY",
        current: this.currentNode
      };
    }

    this.currentNode = previous;

    this.abortTransition();
    this.notify({
      type: "back",
      from,
      to: this.currentNode
    });

    return {
      ok: true,
      from,
      to: this.currentNode,
      current: this.currentNode
    };
  }

  clearHistory(): GraphSnapshot<Node, Context> {
    this.assertWritable();

    this.history.length = 0;
    this.history.push(this.currentNode);

    this.abortTransition();
    this.notify({
      type: "history.clear",
      current: this.currentNode
    });

    return this.getSnapshot();
  }

  reset(): GraphSnapshot<Node, Context> {
    this.assertWritable();

    const from = this.currentNode;

    this.currentNode = this.initial;
    this.history.length = 0;
    this.history.push(this.initial);

    this.abortTransition();
    this.notify({
      type: "reset",
      from,
      to: this.currentNode
    });

    return this.getSnapshot();
  }

  subscribe(listener: GraphListener<Node, Payload, Context>): () => void {
    const alreadySubscribed = this.listeners.has(listener);

    this.listeners.add(listener);

    try {
      listener(this.getSnapshot(), {
        type: "init",
        current: this.currentNode
      });
    } catch (error) {
      if (!alreadySubscribed) {
        this.listeners.delete(listener);
      }

      throw error;
    }

    return () => {
      this.listeners.delete(listener);
    };
  }

  hasPlugin(name: string): boolean {
    return this.pluginManager.has(name);
  }

  getPlugins(): string[] {
    return this.pluginManager.getNames();
  }

  disposePlugins(): void {
    this.assertWritable();

    this.pluginManager.dispose();
  }

  private assertWritable(): void {
    if (this.isRunningMiddleware) {
      throw new Error("Cannot mutate graph while middleware is running");
    }
  }

  private runMiddleware(
    to: Node,
    payload: Payload | undefined,
    source: MiddlewareSource
  ): boolean {
    if (this.middleware.length === 0) {
      return true;
    }

    this.assertWritable();

    const params: MiddlewareParams<Node, Payload, Context> = {
      from: this.currentNode,
      to,
      context: this.currentContext,
      payload,
      source
    };

    this.isRunningMiddleware = true;

    try {
      Object.freeze(params);

      for (const middleware of this.middleware) {
        if (middleware(params) !== true) {
          return false;
        }
      }

      return true;
    } finally {
      this.isRunningMiddleware = false;
    }
  }

  private commitTransition(
    to: Node,
    payload?: Payload
  ): GoToSuccess<Node, Payload> {
    const from = this.currentNode;

    this.currentNode = to;
    this.history.push(to);
    this.activeTransition = undefined;
    this.setPending(false, false);

    this.notify({
      type: "transition",
      from,
      to,
      payload
    });

    return {
      ok: true,
      from,
      to,
      current: to,
      payload
    };
  }

  private createPluginAPI(): PluginAPI<Node, Payload, Context> {
    return {
      current: () => this.current(),

      getSnapshot: () => this.getSnapshot(),

      getContext: () => this.getContext(),

      getHistory: () => this.getHistory(),

      getNodes: () => this.getNodes(),

      getEdges: () => this.getEdges(),

      subscribe: (listener) => this.subscribe(listener)
    };
  }

  private notify(event: GraphEvent<Node, Payload, Context>): void {
    // A listener can cancel or start a transition during notification.
    // Deliver snapshots in order so a stale pending state cannot win.
    this.notifications.push({
      snapshot: this.getSnapshot(),
      event,
      listeners: [...this.listeners]
    });
    if (this.notifications.length > 1) return;
    const errors: unknown[] = [];
    try {
      for (const item of this.notifications) {
        for (const listener of item.listeners) {
          if (!this.listeners.has(listener)) continue;
          try {
            listener(item.snapshot, item.event);
          } catch (error) {
            errors.push(error);
          }
        }
      }
    } finally {
      this.notifications.length = 0;
    }
    if (errors.length) throw errors[0];
  }

  private registerGuard(
    from: Node,
    to: Node,
    guard: GraphGuard<Node, Context>
  ): void {
    this.assertNode(from);
    this.assertNode(to);

    if (!this.hasEdge(from, to)) {
      throw new InvalidGuardEdgeError(String(from), String(to));
    }

    let targets = this.guards.get(from);

    if (!targets) {
      targets = new Map<Node, GraphGuard<Node, Context>>();
      this.guards.set(from, targets);
    }

    if (targets.has(to)) {
      throw new DuplicateGuardError(String(from), String(to));
    }

    targets.set(to, guard);
  }

  private passesGuard(
    from: Node,
    to: Node,
    context: Context,
    signal?: AbortSignal
  ): MaybePromise<boolean> {
    const guard = this.guards.get(from)?.get(to);
    if (!guard) return true;
    return mapMaybe(
      guard({
        from,
        to,
        context,
        signal: signal ?? new AbortController().signal
      }),
      (allowed) => allowed === true
    );
  }

  private getTransitionFailure(
    from: Node,
    to: Node,
    signal?: AbortSignal
  ): MaybePromise<TransitionFailureReason | undefined> {
    if (!this.hasNode(to)) return "UNKNOWN_NODE";
    if (!this.hasEdge(from, to)) return "TRANSITION_NOT_ALLOWED";
    return mapMaybe(
      this.passesGuard(from, to, this.currentContext, signal),
      (allowed) => (allowed ? undefined : "GUARD_REJECTED")
    );
  }
}
