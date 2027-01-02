import { MATCHED, PENDING } from "@nicovault/schema";
import { VirtualList } from "@r_masseater/dorvelin";
import { Array as Arr, pipe } from "effect";

import type { ViewEntry } from "#/vault/catalog/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

import { asksModel } from "./grid-bar.ts";
import { TILE, shapeFor } from "./grid-shape.ts";
import { Tile } from "./tile.ts";

/** @hime5 extension.grid-rows.overscan */
const OVERSCAN = 2;

/** @hime5 extension.grid-rows.first-rows */
const FIRST_ROWS = 6;

/** @stability experimental */
export const GridRows = (
  html: PageHtml,
  showed: Showing,
  entries: readonly ViewEntry[],
): Content => {
  const { model, result } = showed;
  const answers = Number(asksModel(showed) && model.showsRules) * TILE.answers;
  const { columns, rowSize } = shapeFor(model.width, TILE.text + answers);
  const selected = new Set(model.selected);
  const gridTemplateColumns = `repeat(${String(columns)}, minmax(0, 1fr))`;
  const firstPending = result[MATCHED].length;
  const tilesIn = (row: number): readonly Content[] =>
    pipe(
      entries,
      Arr.drop(row * columns),
      Arr.take(columns),
      Arr.map((entry, column) => {
        const isPending =
          model.tab === PENDING ||
          (model.tab === MATCHED && row * columns + column >= firstPending);
        const isSelected = selected.has(entry.video.videoId);
        return Tile(html, { showed, entry, isPending, isSelected, playsOn: true });
      }),
    );
  return VirtualList(html, {
    props: {
      count: Math.ceil(entries.length / columns),
      itemSize: rowSize,
      overscan: OVERSCAN,
      initialCount: FIRST_ROWS,
      dataset: `${showed.view.viewId} ${showed.view.sortKey} ${model.tab} ${model.search}`,
    },
    view: (list) => {
      const rows = pipe(
        list.items,
        Arr.map((index) => {
          const element = html.div.class("row").style({ gridTemplateColumns }).key(String(index));
          return list.item({ element, index }).children(tilesIn(index));
        }),
      );
      const body = list.list(html.div.class("rows")).children(rows);
      return list.viewport(html.div.class("scroller").attr("aria-label", "動画")).children(body);
    },
  });
};
