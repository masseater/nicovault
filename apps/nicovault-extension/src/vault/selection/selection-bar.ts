import { EXCLUDED } from "@nicovault/schema";
import { Array as Arr } from "effect";

import { ALL_VIDEOS } from "#/vault/catalog/index.ts";
import { IconButton, TextButton } from "#/vault/controls/index.ts";
import { takenOut } from "#/vault/lists/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";
import { entriesIn } from "#/vault/showing.ts";
import type { Showing } from "#/vault/showing.ts";

const OutButton = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { model, view } = showed;
  if (view.viewId === ALL_VIDEOS.viewId) {
    return [];
  }
  const onPress = takenOut(showed, model.selected);
  if (model.tab === EXCLUDED) {
    return [TextButton({ html, label: "リストに戻す", onPress })];
  }
  return [TextButton({ html, label: "リストから外す", onPress })];
};

/** @stability experimental */
export const SelectionBar = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { selected } = showed.model;
  if (Arr.isReadonlyArrayEmpty(selected)) {
    return [];
  }
  const { length } = entriesIn(showed);
  return [
    html.div
      .class("selection")
      .key("selection")
      .attrs({ role: "toolbar", "aria-label": "選択した動画" })
      .children(
        html.span
          .class("selection-count")
          .attr("role", "status")
          .children(`${selected.length.toLocaleString()} 本を選択`),
        selected.length < length &&
          TextButton({
            html,
            label: `すべて選択 ${length.toLocaleString()} 本`,
            onPress: PageMessage.SelectedAll(),
          }),
        TextButton({
          html,
          label: "リストに追加",
          tone: "strong",
          onPress: PageMessage.OpenedAdding({ videoIds: selected }),
        }),
        ...OutButton(html, showed),
        TextButton({
          html,
          label: "削除",
          tone: "danger",
          onPress: PageMessage.PurgedVideos({ videoIds: selected }),
        }),
        IconButton({
          html,
          icon: "close",
          label: "選択を解除",
          onPress: PageMessage.ClearedSelection(),
        }),
      ),
  ];
};
