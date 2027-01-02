import type { ApprovalTicket } from "@nicovault/schema";
import { saveVerdicts } from "@nicovault/storage";
import { readAiConfig } from "@nicovault/storage/ai-config";
import { Array as Arr, Effect, pipe } from "effect";

import { JudgeFailed } from "./judge-failed.ts";
import { allow } from "./permission-gate.ts";
import { providerOf } from "./provider.ts";
import { askSystemOne } from "./system-one-client.ts";

/** @stability unstable */
export const runApprovedBatch = Effect.fn(function* runApprovedBatch({
  tasks,
}: typeof ApprovalTicket.Type) {
  const providers = pipe(
    tasks,
    Arr.map(({ modelId }) => providerOf(modelId)),
    Arr.dedupe,
  );
  yield* allow(providers);
  const stored = yield* readAiConfig;
  const config = yield* Effect.fromOption(stored).pipe(
    Effect.mapError(() => JudgeFailed.make({ reason: "unset" })),
  );
  yield* Effect.forEach(
    tasks,
    Effect.fn(function* judged(task) {
      const verdicts = yield* askSystemOne(task, config);
      yield* saveVerdicts(verdicts);
    }),
    { concurrency: config.concurrency, discard: true },
  );
});
