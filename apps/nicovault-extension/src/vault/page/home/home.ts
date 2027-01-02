import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { TextButton } from "#/vault/page/controls/index.ts";
import { VideoShelves } from "#/vault/page/grid/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml, Plays } from "#/vault/page/session/index.ts";

import { ListCards } from "./list-cards.ts";
import { longUnseen, watchedLately } from "./pick-videos.ts";

const Lists = (html: PageHtml, showed: Showing): Content => {
  const heading = html.div.class("shelf-head").children(html.h2("リスト"));
  return html.section
    .class("shelf")
    .key("lists")
    .attr("aria-label", "リスト")
    .children(heading, ListCards(html, showed));
};

/** @stability experimental */
export const Home = (html: PageHtml, showed: Showing, plays: Plays): Content => {
  const { model, whole } = showed;
  const entries = whole.matched;
  const all = TextButton({
    html,
    label: "すべて見る",
    onPress: PageMessage.ChoseView({ viewId: ALL_VIDEOS.viewId }),
  });
  const reroll = TextButton({ html, label: "入れ替える", onPress: PageMessage.Rerolled() });
  const unseen = longUnseen(entries, plays, model.rerolled);
  return VideoShelves(html, showed, {
    shelves: [
      { title: "最近見た", entries: watchedLately(entries, plays), action: [] },
      { title: "最近保存した", entries, action: [all] },
      { title: "しばらく見ていない", entries: unseen, action: [reroll] },
    ],
    rest: Lists(html, showed),
  });
};
