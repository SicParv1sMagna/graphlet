export type { Graph as GraphInstance } from "./Graph.js";

import { Graph as GraphClass } from "./Graph.js";

import type { GraphEntries, GraphOptions, GuardEntries } from "./types.js";

import type { SyncGuards } from "./internal/guardTypes.js";

export type Graph<
  N,
  P = unknown,
  C = undefined,
  G extends GuardEntries<N, C> = SyncGuards<N, C>
> = GraphClass<N, P, C, G>;

export const Graph: typeof GraphClass & {
  new <N, P = unknown, C = undefined>(
    entries: GraphEntries<N>,
    options: GraphOptions<N, C, P>
  ): GraphClass<N, P, C, GuardEntries<N, C>>;
} = GraphClass;

export {
  DuplicateGuardError,
  EmptyGraphError,
  GraphError,
  InvalidGuardEdgeError,
  InvalidInitialNodeError,
  UnknownNodeError,
  DuplicatePluginError,
  InvalidPluginError
} from "./errors.js";

export type {
  BackEvent,
  BackResult,
  ContextUpdateEvent,
  ContextUpdater,
  GoToFailure,
  GoToResult,
  GoToSuccess,
  GraphEntries,
  GraphEvent,
  GraphGuard,
  GraphListener,
  GraphOptions,
  GraphSnapshot,
  GuardEntries,
  GuardEntry,
  GuardParams,
  HistoryClearEvent,
  InitEvent,
  ResetEvent,
  TransitionEvent,
  TransitionFailureReason,
  NextFailure,
  NextFailureReason,
  NextResult,
  MiddlewareParams,
  MiddlewareSource,
  GraphPlugin,
  PluginAPI,
  PluginCleanup,
  MaybePromise,
  PendingEvent
} from "./types.js";

export { definePlugin } from "./definePlugin.js";
