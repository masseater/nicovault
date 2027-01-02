import type { ApprovalTicket } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { Array as Arr, Effect, Schema, pipe } from "effect";

import { JudgeFailed } from "./judge-failed.ts";
import { allow } from "./permission-gate.ts";
import { providerOf } from "./provider.ts";
import { storedConfig } from "./stored-ai-config.ts";
import { askSystemOne } from "./system-one-client.ts";

const isJudgeFailed = Schema.is(JudgeFailed);

/** @stability unstable */
export const runApprovedBatch = Effect.fn(
  function* runApprovedBatch({ tasks }: typeof ApprovalTicket.Type) {
    const { judgments } = yield* Vault;
    const providers = pipe(
      tasks,
      Arr.map(({ modelId }) => providerOf(modelId)),
      Arr.dedupe,
    );
    yield* allow(providers);
    const stored = yield* storedConfig.read;
    const config = yield* Effect.fromOption(stored).pipe(
      Effect.mapError(() => JudgeFailed.make({ reason: "unset" })),
    );
    yield* Effect.forEach(
      tasks,
      Effect.fn(function* judged(task) {
        const verdicts = yield* askSystemOne(task, config);
        yield* judgments.saveVerdicts(verdicts);
      }),
      { concurrency: config.concurrency, discard: true },
    );
  },
  Effect.catchIf(
    (error) => !isJudgeFailed(error),
    () => JudgeFailed.make({ reason: "unsaved" }),
  ),
);
