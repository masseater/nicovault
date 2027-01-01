import type { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Option, pipe } from "effect";

import { ConditionEditor, poolOf } from "#/vault/conditions/index.ts";
import type { View } from "#/vault/data/index.ts";
import { ChoiceField, IconButton, TextButton } from "#/vault/parts/index.ts";
import type { Choice } from "#/vault/parts/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { ALL_VIDEOS, PageMessage, evaluable, sortedViews } from "#/vault/state/index.ts";

import { Bindings } from "./bindings.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.view-header.sorts */
const SORTS: readonly Choice<(typeof ViewDefinition.Type)["sortKey"]>[] = [
  { value: "savedAtDesc", label: "保存が新しい順" },
  { value: "registeredAtDesc", label: "投稿が新しい順" },
  { value: "probabilityDesc", label: "確率が高い順" },
  { value: "viewCountDesc", label: "再生が多い順" },
  { value: "durationAsc", label: "短い順" },
];

/** @hime5 extension.view-header.earlier */
const EARLIER = -1;

/** @hime5 extension.view-header.later */
const LATER = 1;

/** @hime5 extension.view-header.first */
const FIRST = 0;

const numbered = (views: readonly View[]): readonly View[] =>
  pipe(
    views,
    Arr.map((view, order) => ({ ...view, order: order + LATER })),
  );

const moved = (views: readonly View[], from: number, offset: number): readonly View[] => {
  const kept = pipe(
    views,
    Arr.filter((_view, place) => place !== from),
  );
  const own = pipe(
    views,
    Arr.filter((_view, place) => place === from),
  );
  const [before, after] = pipe(kept, Arr.splitAt(from + offset));
  return numbered([...before, ...own, ...after]);
};

const MoveButtons = (html: PageHtml, { snapshot, view }: Showing): readonly Content[] => {
  const views = sortedViews(snapshot);
  const place = pipe(
    views,
    Arr.findFirstIndex(({ viewId }) => viewId === view.viewId),
    Option.getOrElse(() => FIRST),
  );
  const move = (offset: number): typeof PageMessage.Type =>
    PageMessage.ReorderedViews({ views: moved(views, place, offset) });
  return [
    IconButton({
      html,
      icon: "up",
      label: "ビューを上へ",
      disabled: place === FIRST,
      onPress: move(EARLIER),
    }),
    IconButton({
      html,
      icon: "down",
      label: "ビューを下へ",
      disabled: place + LATER >= views.length,
      onPress: move(LATER),
    }),
  ];
};

const OwnActions = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { snapshot, view } = showed;
  const { name, viewId } = view;
  const videoIds = pipe(
    snapshot.overrides,
    Arr.filter((known) => known.viewId === viewId && known.decision === "pin"),
    Arr.map(({ videoId }) => videoId),
  );
  const copied = {
    ...evaluable(view),
    name: `${name}のコピー`,
    order: snapshot.views.length + LATER,
  };
  return [
    ...MoveButtons(html, showed),
    IconButton({
      html,
      icon: "copy",
      label: "ビューを複製",
      onPress: PageMessage.RequestedView({ view: copied, videoIds }),
    }),
    IconButton({
      html,
      icon: "trash",
      label: "ビューを削除",
      onPress: PageMessage.Asked({ question: { _tag: "RemoveView", viewId, name } }),
    }),
  ];
};

const TitleLine = (html: PageHtml, showed: Showing): Box => {
  const { snapshot, view } = showed;
  const sort = ChoiceField({
    html,
    label: "並び順",
    choices: SORTS,
    value: view.sortKey,
    onPick: (sortKey) => PageMessage.EditedView({ view: { ...view, sortKey } }),
  });
  if (view.viewId === ALL_VIDEOS.viewId) {
    const wanted = {
      ...evaluable(view),
      name: "新しいビュー",
      order: snapshot.views.length + LATER,
    };
    return html.div.class("title-line").children(
      html.h2(view.name),
      sort,
      view !== ALL_VIDEOS &&
        TextButton({
          html,
          label: "ビューとして保存",
          onPress: PageMessage.RequestedView({ view: wanted, videoIds: [] }),
        }),
    );
  }
  return html.div.class("title-line").children(
    html.input
      .class("view-title")
      .attrs({ "aria-label": "ビューの名前", maxlength: "80" })
      .value(view.name)
      .on("input", ({ value }) => PageMessage.EditedView({ view: { ...view, name: value } })),
    sort,
    ...OwnActions(html, showed),
  );
};

const labelsFor = ({ viewId }: View): Readonly<{ condition: string; predicate: string }> => {
  if (viewId === ALL_VIDEOS.viewId) {
    return { condition: "＋ 絞り込む条件", predicate: "＋ AI で絞り込む条件" };
  }
  return { condition: "＋ 自動で追加する条件", predicate: "＋ AI で選ぶ条件" };
};

/** @stability experimental */
export const ViewHeader = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["header"]["attr"]> => {
  const { snapshot, view } = showed;
  const labels = labelsFor(view);
  const conditions = ConditionEditor({
    html,
    pool: poolOf(snapshot.videos),
    root: view.deterministic,
    adder: labels.condition,
    onChange: (deterministic) => PageMessage.EditedView({ view: { ...view, deterministic } }),
  });
  const addPredicate = html.button
    .class("adder")
    .attr("type", "button")
    .on("click", PageMessage.OpenedDialog({ dialog: "predicate" }))
    .children(labels.predicate);
  return html.header
    .class("view-header")
    .children(
      TitleLine(html, showed),
      html.div.class("condition-line").children(conditions, addPredicate),
      html.div.class("bindings").children(Bindings(html, showed)),
    );
};
