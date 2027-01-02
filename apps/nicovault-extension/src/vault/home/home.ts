import { Array as Arr, pipe } from "effect";
import { Mount } from "effect/ui";
import { HtmlMount } from "effect/ui/html";

import { ALL_VIDEOS } from "#/vault/catalog/index.ts";
import type { ViewEntry } from "#/vault/catalog/index.ts";
import { TextButton } from "#/vault/controls/index.ts";
import { Empty, Tile, columnsFor } from "#/vault/grid/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml, Plays } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

import { ListCards } from "./list-cards.ts";
import { longUnseen, watchedLately } from "./pick-videos.ts";

/** @hime5 nicovault-extension.vault.page.home.home.shelf-source */
type ShelfSource = Readonly<{
  title: string;
  entries: readonly ViewEntry[];
  action: readonly Content[];
}>;

const Shelf = (
  html: PageHtml,
  showed: Showing,
  { action, entries, title }: ShelfSource,
): readonly Content[] => {
  if (Arr.isReadonlyArrayEmpty(entries)) {
    return [];
  }
  const { selected, width } = showed.model;
  const columns = columnsFor(width);
  const gridTemplateColumns = `repeat(${String(columns)}, minmax(0, 1fr))`;
  const tiles = pipe(
    entries,
    Arr.take(columns),
    Arr.map((entry) =>
      Tile(html, {
        showed,
        entry,
        isPending: false,
        isSelected: selected.includes(entry.video.videoId),
        playsOn: false,
      }),
    ),
  );
  const head = html.div.class("shelf-head").children(html.h2(title), ...action);
  const row = html.div.class("row").style({ gridTemplateColumns }).children(tiles);
  return [html.section.class("shelf").key(title).attr("aria-label", title).children(head, row)];
};

const Lists = (html: PageHtml, snapshot: Showing["snapshot"]): Content => {
  const heading = html.div.class("shelf-head").children(html.h2("リスト"));
  return html.section
    .class("shelf")
    .key("lists")
    .attr("aria-label", "リスト")
    .children(heading, ListCards(html, snapshot));
};

/** @stability experimental */
export const Home = (html: PageHtml, showed: Showing, plays: Plays): Content => {
  const { model, snapshot, whole } = showed;
  const measured = HtmlMount.Size().pipe(Mount.map(({ width }) => PageMessage.Measured({ width })));
  const entries = whole.matched;
  if (Arr.isReadonlyArrayEmpty(entries)) {
    return Empty(html, showed);
  }
  const all = TextButton({
    html,
    label: "すべて見る",
    onPress: PageMessage.ChoseView({ viewId: ALL_VIDEOS.viewId }),
  });
  const reroll = TextButton({ html, label: "入れ替える", onPress: PageMessage.Rerolled() });
  const isSelecting = Arr.isReadonlyArrayNonEmpty(model.selected);
  return html.div.class("home", isSelecting && "grid-selecting").children(
    html.div.class("grid-measure").onMount(measured),
    ...Shelf(html, showed, {
      title: "最近見た",
      entries: watchedLately(entries, plays),
      action: [],
    }),
    ...Shelf(html, showed, { title: "最近保存した", entries, action: [all] }),
    ...Shelf(html, showed, {
      title: "しばらく見ていない",
      entries: longUnseen(entries, plays, model.rerolled),
      action: [reroll],
    }),
    Lists(html, snapshot),
  );
};
