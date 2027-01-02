import type { BundledDecisionTask } from "@nicovault/schema";
import { Array as Arr, Option, Record, pipe } from "effect";
import { Command } from "effect/ui";

import { VaultPageDef } from "#/vault/page/session/index.ts";

import { RunJudgment } from "./run-judgment.ts";

const checksOf = (
  tasks: readonly (typeof BundledDecisionTask.Type)[],
): readonly Readonly<{ videoId: string; predicateHash: string }>[] =>
  pipe(
    tasks,
    Arr.flatMap(({ hashes, videoId }) =>
      pipe(
        Record.values(hashes),
        Arr.map((predicateHash) => ({ videoId, predicateHash })),
      ),
    ),
  );

/**
 * @hime5 extension.judgment-updates.judgment-updates
 * @stability experimental
 */
export const judgmentUpdates = {
  ApprovedJudgment: VaultPageDef.update("ApprovedJudgment", (step, { mode, tasks, viewId }) =>
    step
      .evolve({ checks: Option.some(checksOf(tasks)), problem: "" })
      .run(RunJudgment.make({ viewId, mode, tasks })),
  ),
  ClickedAbort: VaultPageDef.update("ClickedAbort", (step) =>
    step.evolve({ checks: Option.none() }).run(Command.interrupt(RunJudgment)),
  ),
  EndedJudgment: VaultPageDef.update("EndedJudgment", (step, { problem }) =>
    step.evolve({ checks: Option.none(), problem }),
  ),
};
