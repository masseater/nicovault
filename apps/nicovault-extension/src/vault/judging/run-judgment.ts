import { ApprovalMode, BundledDecisionTask } from "@nicovault/schema";
import { mintApprovalTicket } from "@nicovault/sorting";
import type { VaultDb } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Clock, Effect, Schema } from "effect";
import type { HttpClient } from "effect/http";
import { Command } from "effect/ui";

import { runApprovedBatch } from "#/judge/index.ts";
import type { JudgeFailed, PermissionGate } from "#/judge/index.ts";
import { PageMessage } from "#/vault/session/index.ts";

/** @hime5 extension.run-judgment.problems */
const PROBLEMS: Readonly<Record<JudgeFailed["reason"], string>> = {
  unset: "AI 設定に API キーがありません",
  denied: "通信が許可されませんでした",
  unauthorized: "API キーが受け付けられませんでした",
  rejected: "判定のリクエストが拒否されました",
  busy: "混み合っているため判定を止めました",
  unreachable: "判定サービスに接続できませんでした",
  unreadable: "判定の応答を読み取れませんでした",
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
  Effect.context<VaultDb | ExtensionArea | PermissionGate | HttpClient.HttpClient>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* approved({ mode, tasks, viewId }: typeof Approval.Type) {
          const approvedAt = yield* Clock.currentTimeMillis;
          yield* runApprovedBatch(
            mintApprovalTicket({ plan: { viewId, tasks }, mode, approvedAt }),
          );
          return PageMessage.EndedJudgment({ problem: "" });
        },
        Effect.catchTag("JudgeFailed", ({ reason }) =>
          Effect.succeed(PageMessage.EndedJudgment({ problem: PROBLEMS[reason] })),
        ),
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() =>
          PageMessage.EndedJudgment({ problem: "判定結果を保存できませんでした" }),
        ),
        Effect.provideContext(context),
      ),
    ),
  ),
);
