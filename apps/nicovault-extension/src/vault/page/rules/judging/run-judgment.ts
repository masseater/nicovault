import { ApprovalMode, BundledDecisionTask } from "@nicovault/schema";
import { mintApprovalTicket } from "@nicovault/sorting";
import { Clock, Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { Judge } from "#/vault/judge/index.ts";
import type { JudgeFailed } from "#/vault/judge/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";

/** @hime5 extension.run-judgment.problems */
const PROBLEMS: Readonly<Record<JudgeFailed["reason"], string>> = {
  unset: "AI 設定に API キーがありません",
  denied: "通信が許可されませんでした",
  unauthorized: "API キーが受け付けられませんでした",
  rejected: "判定のリクエストが拒否されました",
  busy: "混み合っているため判定を止めました",
  unreachable: "判定サービスに接続できませんでした",
  unreadable: "判定の応答を読み取れませんでした",
  unsaved: "判定結果を保存できませんでした",
};

/** @hime5 extension.run-judgment.approval */
const Approval = Schema.Struct({
  viewId: Schema.String,
  mode: ApprovalMode,
  tasks: Schema.Array(BundledDecisionTask),
});

/** @stability experimental */
export class RunJudgment extends Command.Service<RunJudgment>()("nicovault/RunJudgment", {
  args: Approval,
  success: PageMessage,
}) {}

/**
 * @hime5 extension.run-judgment.run-judgment-layer
 * @stability experimental
 */
export const runJudgmentLayer = RunJudgment.toLayer(
  Judge.pipe(
    Effect.map(({ answer }) =>
      Effect.fn(
        function* approved({ mode, tasks, viewId }: typeof Approval.Type) {
          const approvedAt = yield* Clock.currentTimeMillis;
          yield* answer(mintApprovalTicket({ plan: { viewId, tasks }, mode, approvedAt }));
          return PageMessage.EndedJudgment({ problem: "" });
        },
        Effect.tapError(Effect.logWarning),
        Effect.catchTag("JudgeFailed", ({ reason }) =>
          Effect.succeed(PageMessage.EndedJudgment({ problem: PROBLEMS[reason] })),
        ),
      ),
    ),
  ),
);
