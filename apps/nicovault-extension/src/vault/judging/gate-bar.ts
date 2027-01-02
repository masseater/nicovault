import { ALL_PENDING, SAMPLE_FIVE } from "@nicovault/schema";
import type { ApprovalMode } from "@nicovault/schema";
import { approvedTasks } from "@nicovault/sorting";
import { Progress } from "@r_masseater/dorvelin";
import { Array as Arr, Option, String as Str, pipe } from "effect";

import { evaluable, isJudged } from "#/vault/catalog/index.ts";
import { TextButton } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml, PageModel } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

import { planned } from "./planned.ts";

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
    Arr.countBy(({ predicateHash, videoId }) => isJudged(snapshot, { videoId, predicateHash })),
  );
  const total = checks.length;
  const shown = `${String(completed)} / ${String(total)}`;
  const bar = Progress(html, {
    props: { value: completed, max: total, valueText: shown },
    view: (progress) => {
      const indicator = progress.indicator(html.div.class("progress-indicator"));
      const label = progress.label(html.span.class("gate-text")).children("AI が確認中");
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
  return `概算 ${COST.format(estimatedCostUsd)}・${requests} リクエスト・約 ${tokens} トークン`;
};

const GateText = (html: PageHtml, count: string, plan: ReturnType<typeof planned>): Content => {
  const waiting = html.strong(`AI がまだ見ていない動画 ${count} 本`);
  const cost = html.span.class("gate-note").children(estimateText(plan));
  return html.p.class("gate-text").children(waiting, cost);
};

/** @stability experimental */
export const GateBar = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { model, view, whole } = showed;
  if (Option.isSome(model.checks)) {
    return [RunningBar(html, showed, model.checks.value)];
  }
  if (Arr.isReadonlyArrayEmpty(whole.pending)) {
    return [];
  }
  const plan = planned(showed.snapshot, evaluable(view));
  const approve = (mode: typeof ApprovalMode.Type): typeof PageMessage.Type =>
    PageMessage.ApprovedJudgment({
      viewId: view.viewId,
      mode,
      tasks: approvedTasks(plan.tasks, mode),
    });
  const count = whole.pending.length.toLocaleString();
  return [
    html.section
      .class("gate")
      .attr("aria-label", "AI の確認")
      .children(
        GateText(html, count, plan),
        TextButton({
          html,
          label: "5 本で試す",
          onPress: approve(SAMPLE_FIVE),
        }),
        TextButton({
          html,
          label: `${count} 本を AI に確認してもらう`,
          tone: "strong",
          onPress: approve(ALL_PENDING),
        }),
        Str.isNonEmpty(model.problem) &&
          html.p.class("gate-problem").attr("role", "alert").children(model.problem),
      ),
  ];
};
