import type { Context } from "effect";
import { Effect } from "effect";

import { DatabaseFailed } from "./database-failed.ts";

/** @stability experimental */
export const exclusively =
  (lock: string) =>
  <Value, Failure, Needs>(
    use: Effect.Effect<Value, Failure, Needs>,
  ): Effect.Effect<Value, Failure | DatabaseFailed, Needs> =>
    Effect.contextWith((context: Context.Context<Needs>) =>
      Effect.tryPromise({
        try: (signal) =>
          globalThis.navigator.locks.request(lock, { signal }, () =>
            Effect.runPromiseExitWith(context)(use),
          ),
        catch: (cause) => DatabaseFailed.make({ cause }),
      }).pipe(Effect.flatten),
    );
