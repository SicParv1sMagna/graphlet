export type GraphNode = unknown;

export type GraphEntries<Node> = ReadonlyArray<
  readonly [Node, readonly Node[]]
>;

export type MaybePromise<T> = T | Promise<T>;

export type GuardParams<Node, Context = undefined> = {
  readonly signal: AbortSignal;
  readonly from: Node;
  readonly to: Node;
  readonly context: Context;
};

export type GraphGuard<Node, Context = undefined> = (
  params: GuardParams<Node, Context>
) => MaybePromise<boolean>;

export type GuardEntry<Node, Context = undefined> = readonly [
  from: Node,
  to: Node,
  guard: GraphGuard<Node, Context>
];

export type GuardEntries<Node, Context = undefined> = ReadonlyArray<
  GuardEntry<Node, Context>
>;

export type AsyncGuardParams<Node, Context = undefined> = GuardParams<
  Node,
  Context
> & {
  readonly signal: AbortSignal;
};

export type GraphAsyncGuard<Node, Context = undefined> = (
  params: AsyncGuardParams<Node, Context>
) => Promise<boolean>;

export type AsyncGuardEntry<Node, Context = undefined> = readonly [
  from: Node,
  to: Node,
  guard: GraphAsyncGuard<Node, Context>
];

export type AsyncGuardEntries<Node, Context = undefined> = ReadonlyArray<
  AsyncGuardEntry<Node, Context>
>;

export type MiddlewareSource = "goTo" | "next";

export type MiddlewareParams<Node, Payload = unknown, Context = undefined> = {
  readonly from: Node;
  readonly to: Node;
  readonly context: Readonly<Context>;
  readonly payload: Payload | undefined;
  readonly source: MiddlewareSource;
};

export type GraphMiddleware<Node, Payload = unknown, Context = undefined> = (
  params: MiddlewareParams<Node, Payload, Context>
) => boolean;

export type PluginCleanup = () => void;

export type PluginAPI<Node, Payload = unknown, Context = undefined> = {
  readonly current: () => Node;
  readonly getSnapshot: () => GraphSnapshot<Node, Context>;
  readonly getContext: () => Readonly<Context>;
  readonly getHistory: () => Node[];
  readonly getNodes: () => Node[];
  readonly getEdges: () => Array<[Node, Node]>;
  readonly subscribe: (
    listener: GraphListener<Node, Payload, Context>
  ) => PluginCleanup;
};

export type GraphPlugin<Node, Payload = unknown, Context = undefined> = {
  readonly name: string;

  readonly setup: (
    graph: PluginAPI<Node, Payload, Context>
  ) => void | PluginCleanup;
};

export type GraphOptions<
  Node,
  Context = undefined,
  Payload = unknown,
  Guards extends GuardEntries<Node, Context> = GuardEntries<Node, Context>
> = {
  initial?: Node;
  context?: Context;

  guards?: Guards;

  middleware?: ReadonlyArray<GraphMiddleware<Node, Payload, Context>>;
  plugins?: ReadonlyArray<GraphPlugin<Node, Payload, Context>>;
};

export type GraphSnapshot<Node, Context = undefined> = {
  pending: boolean;
  current: Node;
  next: Node[];
  context: Context;
  history: Node[];
};

export type TransitionEvent<Node, Payload = unknown> = {
  type: "transition";
  from: Node;
  to: Node;
  payload?: Payload;
};

export type PendingEvent<Node> = {
  type: "pending";
  current: Node;
  pending: boolean;
};

export type ResetEvent<Node> = {
  type: "reset";
  from: Node;
  to: Node;
};

export type InitEvent<Node> = {
  type: "init";
  current: Node;
};

export type ContextUpdateEvent<Node, Context = undefined> = {
  type: "context";
  current: Node;
  previousContext: Context;
  context: Context;
};

export type BackEvent<Node> = {
  type: "back";
  from: Node;
  to: Node;
};

export type HistoryClearEvent<Node> = {
  type: "history.clear";
  current: Node;
};

export type GraphEvent<Node, Payload = unknown, Context = undefined> =
  | PendingEvent<Node>
  | TransitionEvent<Node, Payload>
  | ResetEvent<Node>
  | InitEvent<Node>
  | ContextUpdateEvent<Node, Context>
  | BackEvent<Node>
  | HistoryClearEvent<Node>;

export type GraphListener<Node, Payload = unknown, Context = undefined> = (
  snapshot: GraphSnapshot<Node, Context>,
  event: GraphEvent<Node, Payload, Context>
) => void;

export type GoToSuccess<Node, Payload = unknown> = {
  ok: true;
  from: Node;
  to: Node;
  current: Node;
  payload?: Payload;
};

export type TransitionFailureReason =
  | "UNKNOWN_NODE"
  | "TRANSITION_NOT_ALLOWED"
  | "GUARD_REJECTED"
  | "TRANSITION_PENDING"
  | "TRANSITION_CANCELLED"
  | "MIDDLEWARE_REJECTED";

export type GoToFailure<Node, Payload = unknown> = {
  ok: false;
  reason: TransitionFailureReason;
  from: Node;
  to: Node;
  payload?: Payload;
};

export type GoToResult<Node, Payload = unknown> =
  | GoToSuccess<Node, Payload>
  | GoToFailure<Node, Payload>;

export type NextFailureReason =
  | "TERMINAL_NODE"
  | "NO_AVAILABLE_TRANSITIONS"
  | "AMBIGUOUS_TRANSITION"
  | "TRANSITION_PENDING"
  | "TRANSITION_CANCELLED"
  | "MIDDLEWARE_REJECTED";

export type NextFailure<Node, Payload = unknown> = {
  ok: false;
  reason: NextFailureReason;
  from: Node;
  available: Node[];
  payload?: Payload;
};

export type NextResult<Node, Payload = unknown> =
  | GoToSuccess<Node, Payload>
  | NextFailure<Node, Payload>;

export type BackResult<Node> =
  | {
      ok: true;
      from: Node;
      to: Node;
      current: Node;
    }
  | {
      ok: false;
      reason: "EMPTY_HISTORY";
      current: Node;
    };

export type ContextUpdater<Context> = (context: Context) => Context;
