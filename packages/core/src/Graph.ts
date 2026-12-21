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
  GraphListener,
  GraphOptions,
  GraphSnapshot,
  NextFailureReason,
  NextResult,
  TransitionFailureReason
} from "./types.js";

export class Graph<Node, Payload = unknown, Context = undefined> {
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

  constructor(
    entries: GraphEntries<Node>,
    options: GraphOptions<Node, Context> = {}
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

    for (const [from, to, guard] of options.guards ?? []) {
      this.registerGuard(from, to, guard);
    }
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

  getAvailableNext(node: Node = this.currentNode): Node[] {
    return this.getNext(node).filter(
      (to) => this.hasNode(to) && this.passesGuard(node, to)
    );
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

  isBlocked(node: Node = this.currentNode): boolean {
    return !this.isTerminal(node) && !this.hasAvailableNext(node);
  }

  canNext(): boolean {
    return this.getAvailableNext().length === 1;
  }

  hasAvailableNext(node: Node = this.currentNode): boolean {
    return this.getAvailableNext(node).length > 0;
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
      current: this.currentNode,
      next: this.getNext(),
      context: this.currentContext,
      history: this.getHistory()
    };
  }

  canGo(from: Node, to: Node): boolean {
    return this.getTransitionFailure(from, to) === undefined;
  }

  canGoTo(to: Node): boolean {
    return this.canGo(this.currentNode, to);
  }

  goTo(to: Node, payload?: Payload): GoToResult<Node, Payload> {
    const from = this.currentNode;
    const reason = this.getTransitionFailure(from, to);

    if (reason !== undefined) {
      return {
        ok: false,
        reason,
        from,
        to,
        payload
      };
    }

    return this.commitTransition(to, payload);
  }

  next(payload?: Payload): NextResult<Node, Payload> {
    const available = this.getAvailableNext();

    let reason: NextFailureReason | undefined;

    if (available.length === 0) {
      reason = this.isTerminal() ? "TERMINAL_NODE" : "NO_AVAILABLE_TRANSITIONS";
    } else if (available.length > 1) {
      reason = "AMBIGUOUS_TRANSITION";
    }

    if (reason !== undefined) {
      return {
        ok: false,
        reason,
        from: this.currentNode,
        available,
        payload
      };
    }

    return this.commitTransition(available[0]!, payload);
  }

  setContext(context: Context): GraphSnapshot<Node, Context>;
  setContext(updater: ContextUpdater<Context>): GraphSnapshot<Node, Context>;
  setContext(
    nextContextOrUpdater: Context | ContextUpdater<Context>
  ): GraphSnapshot<Node, Context> {
    const previousContext = this.currentContext;

    this.currentContext =
      typeof nextContextOrUpdater === "function"
        ? (nextContextOrUpdater as ContextUpdater<Context>)(this.currentContext)
        : nextContextOrUpdater;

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
    this.history.length = 0;
    this.history.push(this.currentNode);

    this.notify({
      type: "history.clear",
      current: this.currentNode
    });

    return this.getSnapshot();
  }

  reset(): GraphSnapshot<Node, Context> {
    const from = this.currentNode;

    this.currentNode = this.initial;
    this.history.length = 0;
    this.history.push(this.initial);

    this.notify({
      type: "reset",
      from,
      to: this.currentNode
    });

    return this.getSnapshot();
  }

  subscribe(listener: GraphListener<Node, Payload, Context>): () => void {
    this.listeners.add(listener);

    listener(this.getSnapshot(), {
      type: "init",
      current: this.currentNode
    });

    return () => {
      this.listeners.delete(listener);
    };
  }

  private commitTransition(
    to: Node,
    payload?: Payload
  ): GoToSuccess<Node, Payload> {
    const from = this.currentNode;

    this.currentNode = to;
    this.history.push(to);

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

  private notify(event: GraphEvent<Node, Payload, Context>): void {
    const snapshot = this.getSnapshot();

    for (const listener of this.listeners) {
      listener(snapshot, event);
    }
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

  private passesGuard(from: Node, to: Node): boolean {
    const guard = this.guards.get(from)?.get(to);

    if (!guard) return true;

    return (
      guard({
        from,
        to,
        context: this.currentContext
      }) === true
    );
  }

  private getTransitionFailure(
    from: Node,
    to: Node
  ): TransitionFailureReason | undefined {
    if (!this.hasNode(to)) return "UNKNOWN_NODE";

    if (!this.hasEdge(from, to)) return "TRANSITION_NOT_ALLOWED";

    if (!this.passesGuard(from, to)) return "GUARD_REJECTED";

    return undefined;
  }
}
