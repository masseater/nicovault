import { approvedTasks } from "@nicovault/core";
import { ALL_PENDING, SAMPLE_FIVE } from "@nicovault/schema";
import type { ApprovalMode } from "@nicovault/schema";
import { Progress } from "@r_masseater/dorvelin";
import { Array as Arr, Option, String as Str, pipe } from "effect";

import { isJudged, planned } from "#/vault/data/index.ts";
import { TextButton } from "#/vault/parts/index.ts";
import type { Content, PageHtml, PageModel, Showing } from "#/vault/state/index.ts";
import { PageMessage, evaluable } from "#/vault/state/index.ts";

/** @hime5 extension.gate-bar.tokens-shown */
const TOKENS = new Intl.NumberFormat("ja-JP", { maximumSignificantDigits: 3 });

/** @hime5 extension.gate-bar.cost-shown */
const COST = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 2,
});

type Checks = Option.Option.Value<(typeof PageModel.Type)["checks"]>;

const RunningBar = (
  html: PageHtml,
  { snapshot }: Showing,
  checks: Checks,
): ReturnType<PageHtml["div"]["attr"]> => {
  const completed = pipe(
    checks,
    Arr.countBy(({ predicateHash, videoId }) => isJudged(snapshot, videoId, predicateHash)),
  );
  const total = checks.length;
  const shown = `${String(completed)} / ${String(total)}`;
  const bar = Progress(html, {
    props: { value: completed, max: total, valueText: shown },
    view: (progress) => {
      const indicator = progress.indicator(html.div.class("progress-indicator"));
      const label = progress.label(html.span.class("gate-text")).children("判定中");
      const track = progress.track(html.div.class("progress-track")).children(indicator);
      const value = progress.value(html.span.class("progress-value")).children(shown);
      return progress.root(html.div.class("progress")).children(label, track, value);
    },
  });
  const abort = TextButton({ html, label: "中断", onPress: PageMessage.ClickedAbort() });
  return html.div.class("gate").children(bar, abort);
};

const estimateText = ({
  estimatedCostUsd,
  estimatedInputTokens,
  tasks,
}: ReturnType<typeof planned>): string => {
  const requests = tasks.length.toLocaleString();
  const tokens = TOKENS.format(estimatedInputTokens);
  return `（${requests} リクエスト / 推定 約 ${tokens} トークン / 概算 ${COST.format(estimatedCostUsd)}）`;
};

/** @stability experimental */
export const GateBar = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { model, result, snapshot, view } = showed;
  if (Option.isSome(model.checks)) {
    return [RunningBar(html, showed, model.checks.value)];
  }
  if (Arr.isReadonlyArrayEmpty(result.pending)) {
    return [];
  }
  const plan = planned(snapshot, evaluable(view));
  const approve = (mode: typeof ApprovalMode.Type): typeof PageMessage.Type =>
    PageMessage.ApprovedJudgment({
      viewId: view.viewId,
      mode,
      tasks: approvedTasks(plan.tasks, mode),
    });
  const count = result.pending.length.toLocaleString();
  return [
    html.section
      .class("gate")
      .attr("aria-label", "未判定の動画")
      .children(
        html.p.class("gate-text").children(html.strong(`未判定 ${count} 件`), estimateText(plan)),
        TextButton({
          html,
          label: "サンプル 5 件をテスト判定",
          onPress: approve(SAMPLE_FIVE),
        }),
        TextButton({
          html,
          label: `未判定 ${count} 件を許可して判定実行`,
          tone: "strong",
          onPress: approve(ALL_PENDING),
        }),
        Str.isNonEmpty(model.problem) &&
          html.p.class("gate-problem").attr("role", "alert").children(model.problem),
      ),
  ];
};
