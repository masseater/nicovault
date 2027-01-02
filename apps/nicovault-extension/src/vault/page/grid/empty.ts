import { Array as Arr, String as Str } from "effect";

import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { TextButton } from "#/vault/page/controls/index.ts";
import { DialogName, FolderAct, PageMessage } from "#/vault/page/session/index.ts";
import type { PageHtml } from "#/vault/page/session/index.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

const NotFound = (html: PageHtml, { model, view }: Showing): Box => {
  const clear = TextButton({
    html,
    label: "検索を消す",
    onPress: PageMessage.Searched({ text: "" }),
  });
  const widen = TextButton({
    html,
    label: "すべての動画から探す",
    tone: "strong",
    onPress: PageMessage.ChoseScope({ searchesHere: false }),
  });
  return html.div
    .class("empty")
    .children(
      html.p(`「${model.search}」に合う動画はありません`),
      html.div
        .class("empty-actions")
        .children(clear, model.searchesHere && view.viewId !== ALL_VIDEOS.viewId && widen),
    );
};

const Unfilled = (html: PageHtml, isManual: boolean): Box => {
  if (!isManual) {
    return html.div.class("empty").children(html.p("当てはまる動画はありません"));
  }
  return html.div.class("empty").children(
    html.p("動画を選んで、このリストに入れてください"),
    TextButton({
      html,
      label: "動画を選ぶ",
      tone: "strong",
      onPress: PageMessage.ChoseView({ viewId: ALL_VIDEOS.viewId }),
    }),
  );
};

/** @stability experimental */
export const Empty = (html: PageHtml, showed: Showing): Box => {
  const { isManual, model, snapshot } = showed;
  const isFilled = Arr.isReadonlyArrayNonEmpty(snapshot.videos);
  if (isFilled && Str.isNonEmpty(model.search)) {
    return NotFound(html, showed);
  }
  if (isFilled) {
    return Unfilled(html, isManual);
  }
  return html.div.class("empty").children(
    html.p("保存した動画はまだありません"),
    TextButton({
      html,
      label: "マイリストを取り込む",
      tone: "strong",
      onPress: PageMessage.OpenedDialog({ dialog: DialogName.enums.import }),
    }),
    TextButton({
      html,
      label: "同期フォルダから戻す",
      onPress: PageMessage.TendedFolder({ act: FolderAct.enums.choose }),
    }),
    html.a
      .class("link")
      .attrs({ href: "https://www.nicovideo.jp/", target: "_blank", rel: "noreferrer" })
      .children("ニコニコ動画を開く"),
  );
};
