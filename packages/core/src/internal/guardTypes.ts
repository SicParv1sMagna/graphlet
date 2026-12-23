import type { MaybePromise, GuardParams } from "../types.js";

export type SyncGuards<N, C> = readonly (readonly [
  N,
  N,
  (params: GuardParams<N, C>) => boolean
])[];

type MatchingReturn<E, F, T> = E extends readonly [
  infer A,
  infer B,
  (...args: never[]) => infer R
]
  ? [A & F] extends [never]
    ? never
    : [B & T] extends [never]
      ? never
      : R
  : never;

export type Guarded<G extends readonly unknown[], F, T, R> = [
  MatchingReturn<G[number], F, T>
] extends [boolean]
  ? R
  : MaybePromise<R>;

type Literal<K> = K extends string | number | symbol | boolean
  ? string extends K
    ? never
    : number extends K
      ? never
      : symbol extends K
        ? never
        : K
  : never;

type KnownAsync<G extends readonly unknown[], F, T> = G extends readonly [
  infer E,
  ...infer Tail
]
  ? [E] extends [readonly [F, T, (...args: never[]) => Promise<boolean>]]
    ? true
    : KnownAsync<Tail, F, T>
  : false;

export type EdgeCheck<G extends readonly unknown[], F, T> = F extends unknown
  ? T extends unknown
    ? [F, T] extends [Literal<F>, Literal<T>]
      ? [KnownAsync<G, F, T>] extends [true]
        ? Promise<boolean>
        : Guarded<G, F, T, boolean>
      : Guarded<G, F, T, boolean>
    : never
  : never;
