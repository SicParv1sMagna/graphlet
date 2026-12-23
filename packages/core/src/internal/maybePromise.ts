import type { MaybePromise } from "../types.js";

export function isPromiseLike<T>(value: MaybePromise<T>): value is Promise<T> {
  return value != null && typeof (value as Promise<T>).then === "function";
}

export function mapMaybe<T, R>(
  value: MaybePromise<T>,
  map: (value: T) => R
): MaybePromise<R> {
  return isPromiseLike(value) ? Promise.resolve(value).then(map) : map(value);
}

export function settleGuard<T, R>(
  value: Promise<T>,
  signal: AbortSignal,
  cancelled: R,
  finish: (value: T) => R
): Promise<R> {
  return new Promise<R>((resolve, reject) => {
    const cancel = () => resolve(cancelled);

    if (signal.aborted) {
      cancel();
    } else {
      signal.addEventListener("abort", cancel, {
        once: true
      });
    }

    const cleanup = () => {
      signal.removeEventListener("abort", cancel);
    };

    Promise.resolve(value).then(
      (result) => {
        cleanup();

        if (signal.aborted) return;

        try {
          resolve(finish(result));
        } catch (error) {
          reject(error);
        }
      },
      (error) => {
        cleanup();
        reject(error);
      }
    );
  });
}
