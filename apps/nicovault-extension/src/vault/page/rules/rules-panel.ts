import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing, View } from "#/vault/page/catalog/index.ts";
import { ConditionEditor } from "#/vault/page/conditions/index.ts";
import { IconButton } from "#/vault/page/controls/index.ts";
import { DialogName, PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { Bindings } from "./bindings.ts";
import { GateBar } from "./judging/index.ts";

const labelsFor = ({
  viewId,
}: View): Readonly<{ title: string; condition: string; predicate: string }> => {
  if (viewId === ALL_VIDEOS.viewId) {
    return {
      title: "絞り込む条件",
      condition: "＋ タグ・投稿者・長さなど",
      predicate: "＋ AI に見分けてもらう",
    };
  }
  return {
    title: "この条件に合う動画を自動で追加",
    condition: "＋ タグ・投稿者・長さなど",
    predicate: "＋ AI に見分けてもらう",
  };
};

/** @stability experimental */
export const RulesPanel = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { model, snapshot, view } = showed;
  if (!model.showsRules) {
    return [];
  }
  const labels = labelsFor(view);
  const conditions = ConditionEditor({
    html,
    videos: snapshot.videos,
    root: view.deterministic,
    adder: labels.condition,
    onChange: (deterministic) => PageMessage.EditedView({ view: { ...view, deterministic } }),
  });
  const addPredicate = html.button
    .class("adder")
    .attr("type", "button")
    .on("click", PageMessage.OpenedDialog({ dialog: DialogName.enums.predicate }))
    .children(labels.predicate);
  const close = IconButton({
    html,
    icon: "close",
    label: "条件を閉じる",
    onPress: PageMessage.ToggledRules(),
  });
  return [
    html.section
      .class("rules")
      .key("rules")
      .attr("aria-label", labels.title)
      .children(
        html.div.class("rules-head").children(html.h3(labels.title), close),
        html.div.class("condition-line").children(conditions, addPredicate),
        html.div.class("bindings").children(Bindings(html, showed)),
        ...GateBar(html, showed),
      ),
  ];
};
