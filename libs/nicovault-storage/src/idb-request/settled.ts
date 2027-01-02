import { Effect, Result } from "effect";

import { DatabaseFailed } from "./database-failed.ts";

const failed = (cause: unknown): DatabaseFailed => DatabaseFailed.make({ cause });

export const settled = <Value>(
  open: () => IDBRequest<Value>,
): Effect.Effect<Value, DatabaseFailed> =>
  Effect.callback((resume) => {
    const asked = Result.try({ try: open, catch: failed });
    Result.match(asked, {
      onFailure: (failure) => {
        resume(Effect.fail(failure));
      },
      onSuccess: (request) => {
        request.addEventListener("success", () => {
          resume(Effect.succeed(request.result));
        });
        request.addEventListener("error", () => {
          resume(Effect.fail(failed(request.error)));
        });
      },
    });
  });
