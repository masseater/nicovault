import { EXCLUDED, GRAY_ZONE, MATCHED, PENDING } from "@nicovault/schema";
import type { ViewBucket } from "@nicovault/schema";
import { VirtualList } from "@r_masseater/dorvelin";
import { Array as Arr, pipe } from "effect";
import { Mount } from "effect/ui";
import { HtmlMount } from "effect/ui/html";

import type { ViewEntry } from "#/vault/data/index.ts";
import { pressed } from "#/vault/parts/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { PageMessage, entriesIn, handExcluded } from "#/vault/state/index.ts";

import { Empty } from "./empty.ts";
import { Tile } from "./tile.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.video-grid.tile */
const TILE = {
  narrowest: 200,
  gap: 16,
  rowGap: 20,
  text: 66,
  answers: 24,
  ratio: 0.5625,
} as const;

/** @hime5 extension.video-grid.fewest-columns */
const FEWEST_COLUMNS = 1;

/** @hime5 extension.video-grid.none */
const NONE = 0;

/** @hime5 extension.video-grid.only-tab */
const ONLY_TAB = 1;

/** @hime5 extension.video-grid.overscan */
const OVERSCAN = 2;

/** @hime5 extension.video-grid.first-rows */
const FIRST_ROWS = 6;

type Bucket = Exclude<typeof ViewBucket.Type, "rejected">;

/** @hime5 extension.video-grid.tab-names */
const TAB_NAMES = {
  [MATCHED]: "入っている",
  [GRAY_ZONE]: "迷っている",
  [PENDING]: "まだ見ていない",
  [EXCLUDED]: "外した",
} as const;

const asksModel = ({ view }: Showing): boolean => Arr.isReadonlyArrayNonEmpty(view.semantic);

const tabsOf = (showed: Showing): readonly Readonly<{ value: Bucket; count: number }>[] => {
  const { model, result } = showed;
  const counts = [
    { value: MATCHED, count: result[MATCHED].length, isShown: true },
    { value: GRAY_ZONE, count: result[GRAY_ZONE].length, isShown: asksModel(showed) },
    { value: PENDING, count: result[PENDING].length, isShown: asksModel(showed) },
    { value: EXCLUDED, count: handExcluded(showed).length, isShown: false },
  ] as const;
  return pipe(
    counts,
    Arr.filter(({ count, isShown, value }) => isShown || count > NONE || model.tab === value),
  );
};

const Tabs = (html: PageHtml, showed: Showing): Box => {
  const { model } = showed;
  const tabs = pipe(
    tabsOf(showed),
    Arr.map(({ count, value }) => {
      const number = html.span.class("count").children(count.toLocaleString());
      return html.button
        .class("tab")
        .key(value)
        .attrs({ type: "button", "aria-pressed": pressed(model.tab === value) })
        .on("click", PageMessage.ChoseTab({ tab: value }))
        .children(TAB_NAMES[value], number);
    }),
  );
  return html.div.class("tabs").attrs({ role: "group", "aria-label": "動画の区分" }).children(tabs);
};

const PendingSwitch = (html: PageHtml, { model }: Showing): Content =>
  html.label
    .class("check")
    .children(
      html.input
        .attrs({ type: "checkbox", role: "switch" })
        .checked(model.showsPending)
        .on("change", PageMessage.ToggledPending()),
      "まだ見ていない動画も並べる",
    );

/** @hime5 extension.video-grid.grid-shape */
type GridShape = Readonly<{ columns: number; rowSize: number }>;

const shapeFor = (width: number, text: number): GridShape => {
  const step = TILE.narrowest + TILE.gap;
  const columns = Math.max(FEWEST_COLUMNS, Math.floor((width + TILE.gap) / step));
  const tile = (width + TILE.gap) / columns - TILE.gap;
  return { columns, rowSize: Math.round(tile * TILE.ratio) + text + TILE.rowGap };
};

export const columnsFor = (width: number): number => shapeFor(width, TILE.text).columns;

const Rows = (html: PageHtml, showed: Showing, entries: readonly ViewEntry[]): Content => {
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

const hasTabs = (showed: Showing): boolean =>
  showed.model.showsRules && (tabsOf(showed).length > ONLY_TAB || asksModel(showed));

const GridBar = (html: PageHtml, showed: Showing): Content =>
  html.div
    .class("grid-bar")
    .children(Tabs(html, showed), asksModel(showed) && PendingSwitch(html, showed));

/** @stability experimental */
export const VideoGrid = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["section"]["attr"]> => {
  const entries = entriesIn(showed);
  const measured = HtmlMount.Size().pipe(Mount.map(({ width }) => PageMessage.Measured({ width })));
  const isSelecting = Arr.isReadonlyArrayNonEmpty(showed.model.selected);
  return html.section
    .class("grid-pane", isSelecting && "grid-selecting")
    .attr("aria-label", showed.view.name)
    .children(
      hasTabs(showed) && GridBar(html, showed),
      html.div.class("grid-measure").onMount(measured),
      Arr.match(entries, {
        onEmpty: () => Empty(html, showed),
        onNonEmpty: (found) => Rows(html, showed, found),
      }),
    );
};
