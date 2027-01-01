import type { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Duration, Number as Num, pipe } from "effect";

import { isManual } from "#/vault/data/index.ts";
import { Cover } from "#/vault/grid/index.ts";
import { TitleRef } from "#/vault/page/page-refs.ts";
import { ChoiceField, Icon, LabeledButton, TextButton, pressed } from "#/vault/parts/index.ts";
import type { Choice } from "#/vault/parts/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { ALL_VIDEOS, PageMessage, blankView, evaluable } from "#/vault/state/index.ts";

import { ListMenu } from "./list-menu.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.list-header.sorts */
const SORTS: readonly Choice<(typeof ViewDefinition.Type)["sortKey"]>[] = [
  { value: "savedAtDesc", label: "保存が新しい順" },
  { value: "registeredAtDesc", label: "投稿が新しい順" },
  { value: "probabilityDesc", label: "AI の確信が高い順" },
  { value: "viewCountDesc", label: "再生が多い順" },
  { value: "durationAsc", label: "短い順" },
];

/** @hime5 extension.list-header.none */
const NONE = 0;

const lengthText = ({ whole }: Showing): string => {
  const seconds = pipe(
    whole.matched,
    Arr.map(({ video }) => video.durationSec),
    Num.sumAll,
  );
  const { days, hours, minutes } = Duration.parts(Duration.seconds(seconds));
  const whole24 = days * Duration.toHours("1 day") + hours;
  if (whole24 === NONE) {
    return `${String(minutes)} 分`;
  }
  return `${whole24.toLocaleString()} 時間 ${String(minutes)} 分`;
};

const Title = (html: PageHtml, { view }: Showing): Content => {
  if (view.viewId === ALL_VIDEOS.viewId) {
    return html.h2.class("list-title").children(view.name);
  }
  return html.input
    .ref(TitleRef)
    .class("list-title view-title")
    .attrs({ "aria-label": "リストの名前", maxlength: "80" })
    .value(view.name)
    .on("input", ({ value }) => PageMessage.EditedView({ view: { ...view, name: value } }));
};

const rulesText = ({ view }: Showing): string => {
  if (view.viewId === ALL_VIDEOS.viewId) {
    return "絞り込む";
  }
  if (isManual(evaluable(view))) {
    return "自動で追加";
  }
  return "自動で追加 オン";
};

const RulesButton = (html: PageHtml, showed: Showing): Content => {
  const { model, whole } = showed;
  const waiting = whole.pending.length;
  return html.button
    .class("button button-labeled rules-open")
    .attrs({ type: "button", "aria-expanded": pressed(model.showsRules) })
    .on("click", PageMessage.ToggledRules())
    .children(
      Icon(html, "rules"),
      rulesText(showed),
      waiting > NONE &&
        html.span.class("rules-waiting").children(`AI の確認待ち ${waiting.toLocaleString()} 本`),
    );
};

const SaveAsList = (html: PageHtml, { snapshot, view }: Showing): readonly Content[] => {
  if (view.viewId !== ALL_VIDEOS.viewId || view === ALL_VIDEOS) {
    return [];
  }
  const { name, order } = blankView(snapshot);
  const wanted = { ...evaluable(view), name, order };
  const onPress = PageMessage.RequestedView({ view: wanted, videoIds: [], opens: true });
  return [TextButton({ html, label: "この条件でリストを作る", onPress })];
};

/** @stability experimental */
export const PlayButtons = (html: PageHtml, showed: Showing): readonly Content[] => {
  const disabled = Arr.isReadonlyArrayEmpty(showed.result.matched);
  return [
    LabeledButton({
      html,
      icon: "play",
      label: "続けて再生",
      tone: "strong",
      disabled,
      onPress: PageMessage.PlayedShown({ isShuffled: false }),
    }),
    LabeledButton({
      html,
      icon: "shuffle",
      label: "シャッフル",
      disabled,
      onPress: PageMessage.PlayedShown({ isShuffled: true }),
    }),
  ];
};

const Actions = (html: PageHtml, showed: Showing): Box => {
  const { view } = showed;
  const sort = ChoiceField({
    html,
    label: "並び順",
    choices: SORTS,
    value: view.sortKey,
    onPick: (sortKey) => PageMessage.EditedView({ view: { ...view, sortKey } }),
  });
  const isOwn = view.viewId !== ALL_VIDEOS.viewId;
  const menu = pipe(
    [showed],
    Arr.filter(() => isOwn),
    Arr.flatMap((own) => ListMenu(html, own)),
  );
  return html.div
    .class("list-actions")
    .children(
      ...PlayButtons(html, showed),
      RulesButton(html, showed),
      ...SaveAsList(html, showed),
      html.span.class("list-sort").children(sort),
      ...menu,
    );
};

/** @stability experimental */
export const ListHeader = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["header"]["attr"]> => {
  const { view, whole } = showed;
  const count = html.span.class("count").children(whole.matched.length.toLocaleString());
  const about = html.p.class("list-about").children(count, ` 本・${lengthText(showed)}`);
  return html.header
    .class("list-header")
    .children(
      view.viewId !== ALL_VIDEOS.viewId && Cover(html, whole.matched, false),
      html.div.class("list-text").children(Title(html, showed), about, Actions(html, showed)),
    );
};
