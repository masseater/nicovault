import { Array as Arr, pipe } from "effect";

import type { Showing, ViewEntry } from "#/vault/page/catalog/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { Empty } from "./empty.ts";
import { columnsFor } from "./grid-shape.ts";
import { Tile } from "./tile.ts";
import { WidthProbe } from "./width-probe.ts";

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

/** @stability experimental */
export const VideoShelves = (
  html: PageHtml,
  showed: Showing,
  { rest, shelves }: Readonly<{ shelves: readonly ShelfSource[]; rest: Content }>,
): Content => {
  if (Arr.isReadonlyArrayEmpty(showed.whole.matched)) {
    return Empty(html, showed);
  }
  const isSelecting = Arr.isReadonlyArrayNonEmpty(showed.model.selected);
  return html.div.class("home", isSelecting && "grid-selecting").children(
    WidthProbe(html),
    ...pipe(
      shelves,
      Arr.flatMap((shelf) => Shelf(html, showed, shelf)),
    ),
    rest,
  );
};
