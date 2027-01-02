import { Progress } from "@r_masseater/dorvelin";
import { Array as Arr, Duration, Option, Schema, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, UiSchema } from "effect/ui";
import type { View } from "effect/ui";
import { Html } from "effect/ui/html";

import { ImportRequest } from "#/importing/index.ts";
import type { ImportJob } from "#/importing/index.ts";
import { IconButton, TextButton } from "#/vault/page/controls/index.ts";

import { ControlImport } from "./control-import.ts";
import { WatchImport } from "./watch-import.ts";

/** @hime5 extension.import-panel.panel-message */
const PanelMessage = UiSchema.TaggedEnum({
  Asked: { request: ImportRequest },
  Accepted: {},
  Refused: { text: Schema.String },
});

/**
 * @hime5 extension.import-panel.panel-events
 * @stability experimental
 */
export const PanelEvents = UiSchema.TaggedEnum({ Failed: { text: Schema.String } });

type Job = typeof ImportJob.Type;

type Content = View.Content<typeof PanelMessage.Type>;

type PanelHtml = Html.H<typeof PanelMessage.Type>;

/** @hime5 extension.import-panel.no-videos */
const NO_VIDEOS = 0;

/** @hime5 extension.import-panel.time-up */
const TIME_UP = 0;

/** @hime5 extension.import-panel.current-source */
const CURRENT_SOURCE = 1;

/** @hime5 extension.import-panel.shortest-bar */
const SHORTEST_BAR = 1;

type Box = ReturnType<PanelHtml["div"]["attr"]>;

const asks = (request: typeof ImportRequest.Type): typeof PanelMessage.Type =>
  PanelMessage.Asked({ request });

/** @hime5 extension.import-panel.status-names */
const STATUS_NAMES: Readonly<Record<Job["status"], string>> = {
  running: "取り込み中",
  waiting: "ニコニコの応答待ち",
  paused: "一時停止中",
  finished: "取り込み完了",
};

const isReadingDetails = ({ detailTotal, sources }: Job): boolean =>
  Arr.isReadonlyArrayEmpty(sources) && detailTotal > NO_VIDEOS;

const amountOf = (job: Job): Readonly<{ value: number; max: number; text: string }> => {
  if (isReadingDetails(job)) {
    const value = job.detailTotal - job.detailsLeft;
    const text = `タグと説明文 ${value.toLocaleString()} / ${job.detailTotal.toLocaleString()}`;
    return { value, max: job.detailTotal, text };
  }
  const value = job.sourceTotal - job.sources.length;
  const taken = (job.taken + job.reading).toLocaleString();
  const place = Math.min(value + CURRENT_SOURCE, job.sourceTotal);
  return {
    value,
    max: Math.max(job.sourceTotal, SHORTEST_BAR),
    text: `リスト ${String(place)} / ${String(job.sourceTotal)}、動画 ${taken} 本`,
  };
};

const remainingText = (job: Job): string => {
  if (job.status !== "running" || !isReadingDetails(job) || job.secondsLeft <= TIME_UP) {
    return "";
  }
  const minutes = pipe(Duration.seconds(job.secondsLeft), Duration.toMinutes, Math.ceil);
  return `残り約 ${minutes.toLocaleString()} 分`;
};

const Bar = (html: PanelHtml, job: Job): Content => {
  const { max, text, value } = amountOf(job);
  return Progress(html, {
    props: { value, max, valueText: text },
    view: (progress) => {
      const indicator = progress.indicator(html.div.class("progress-indicator"));
      const label = progress.label(html.span.class("visually-hidden")).children("取り込み");
      const bar = html.div.class("progress-track");
      const track = progress.track(bar).children(indicator);
      const amount = progress.value(html.span.class("import-amount")).children(text);
      return progress.root(html.div.class("import-bar")).children(label, track, amount);
    },
  });
};

const Troubles = (html: PanelHtml, { troubles, unread }: Job): readonly Content[] => {
  const count = troubles.length + unread;
  if (count === NO_VIDEOS) {
    return [];
  }
  const rest = pipe(
    Option.some(`${unread.toLocaleString()} 本のタグと説明文を読めませんでした`),
    Option.filter(() => unread > NO_VIDEOS),
    Option.toArray,
  );
  const items = pipe(
    [...troubles, ...rest],
    Arr.map((text) => html.li.key(text).children(text)),
  );
  const summary = html.summary("読めなかったものを見る");
  return [html.details.class("import-troubles").children(summary, html.ul.children(items))];
};

const Control = (html: PanelHtml, { status }: Job): Content => {
  if (status === "finished") {
    const onPress = asks({ _tag: "DismissImport" });
    return IconButton({ html, icon: "close", label: "取り込みの結果を閉じる", onPress });
  }
  if (status === "paused") {
    const onPress = asks({ _tag: "ResumeImport" });
    return TextButton({ html, label: "続きから再開", tone: "strong", onPress });
  }
  const onPress = asks({ _tag: "PauseImport" });
  return IconButton({ html, icon: "pause", label: "取り込みを一時停止", onPress });
};

const Advancing = (html: PanelHtml, job: Job): readonly Content[] => {
  if (job.status === "finished") {
    return [html.p.class("import-amount").children(`動画 ${job.taken.toLocaleString()} 本`)];
  }
  if (job.status === "paused") {
    return [Bar(html, job)];
  }
  return [Bar(html, job), html.p.class("import-note").children("このタブを閉じても続きます")];
};

const Running = (html: PanelHtml, job: Job): Box => {
  const head = html.div
    .class("import-head")
    .children(
      html.strong(STATUS_NAMES[job.status]),
      html.span.class("import-left").children(remainingText(job)),
      Control(html, job),
    );
  return html.div
    .class("import-card")
    .attrs({ role: "group", "aria-label": "取り込みの状況" })
    .children(head, ...Advancing(html, job), ...Troubles(html, job));
};

const Backlog = (html: PanelHtml, count: number): readonly Content[] => {
  if (count === NO_VIDEOS) {
    return [];
  }
  return [
    html.div.class("import-backlog").children(
      html.span(`タグで探せない動画 ${count.toLocaleString()} 本`),
      TextButton({
        html,
        label: "タグを取得",
        onPress: asks({ _tag: "StartImport", sources: [], wantsDetails: true }),
      }),
    ),
  ];
};

const isBusy = (job: Option.Option<Job>): boolean =>
  pipe(
    job,
    Option.exists(({ status }) => status !== "finished"),
  );

/** @stability experimental */
export const Progressing = Html.component({
  name: "ImportPanel",
  props: Schema.Struct({ lacking: Schema.Int }),
  model: Schema.Struct({}),
  message: PanelMessage,
  events: PanelEvents,
  queries: { imported: { query: WatchImport, args: () => ({}) } },
}).make({
  init: () => ({}),
  update: {
    Asked: (step, { request }) =>
      step.run(
        ControlImport.make({ request }).pipe(
          Command.match({
            onSuccess: () => PanelMessage.Accepted(),
            onFailure: (text) => PanelMessage.Refused({ text }),
          }),
        ),
      ),
    Accepted: (step) => step.model,
    Refused: (step, { text }) => step.emit(PanelEvents.Failed({ text })),
  },
  view: (html) => {
    const job = pipe(AsyncResult.value(html.queries.imported), Option.flatten);
    const cards = pipe(
      job,
      Option.map((known) => Running(html, known)),
      Option.toArray,
    );
    if (isBusy(job)) {
      return html.div.children(cards);
    }
    return html.div.children(...cards, ...Backlog(html, html.props.lacking));
  },
});
