import { EXCLUDED, GRAY_ZONE, MATCHED, PENDING } from "@nicovault/schema";
import type { ViewBucket } from "@nicovault/schema";
import { VirtualList } from "@r_masseater/dorvelin";
import { Array as Arr, pipe } from "effect";
import { Mount } from "effect/ui";
import { HtmlMount } from "effect/ui/html";

import type { ViewEntry } from "#/vault/data/index.ts";
import { TextButton, pressed } from "#/vault/parts/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";
import { PageMessage, entriesIn, handExcluded } from "#/vault/state/index.ts";

import { Tile } from "./tile.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.video-grid.tile */
const TILE = { narrowest: 208, gap: 16, rowGap: 32, text: 154, ratio: 0.5625 } as const;

/** @hime5 extension.video-grid.fewest-columns */
const FEWEST_COLUMNS = 1;

/** @hime5 extension.video-grid.none */
const NONE = 0;

/** @hime5 extension.video-grid.overscan */
const OVERSCAN = 2;

/** @hime5 extension.video-grid.first-rows */
const FIRST_ROWS = 6;

type Bucket = Exclude<typeof ViewBucket.Type, "rejected">;

/** @hime5 extension.video-grid.tab-names */
const TAB_NAMES = {
  [MATCHED]: "採用",
  [GRAY_ZONE]: "要確認",
  [PENDING]: "未判定",
  [EXCLUDED]: "手動で除外",
} as const;

const tabsOf = (showed: Showing): readonly Readonly<{ value: Bucket; count: number }>[] => {
  const { result } = showed;
  const excluded = handExcluded(showed).length;
  return [
    { value: MATCHED, count: result[MATCHED].length },
    { value: GRAY_ZONE, count: result[GRAY_ZONE].length },
    { value: PENDING, count: result[PENDING].length },
    ...pipe(
      Arr.of({ value: EXCLUDED, count: excluded }),
      Arr.filter(({ count }) => count > NONE || showed.model.tab === EXCLUDED),
    ),
  ];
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
  return html.div.class("tabs").attrs({ role: "group", "aria-label": "判定の区分" }).children(tabs);
};

const PendingSwitch = (html: PageHtml, { model }: Showing): Content =>
  html.label
    .class("check")
    .children(
      html.input
        .attrs({ type: "checkbox", role: "switch" })
        .checked(model.showsPending)
        .on("change", PageMessage.ToggledPending()),
      "未判定の動画も一覧に出す",
    );

const Empty = (html: PageHtml, { snapshot }: Showing): Box => {
  if (Arr.isReadonlyArrayNonEmpty(snapshot.videos)) {
    return html.div.class("empty").children(html.p("当てはまる動画はありません"));
  }
  return html.div.class("empty").children(
    html.p("保存した動画はまだありません"),
    TextButton({
      html,
      label: "マイリストを取り込む",
      tone: "strong",
      onPress: PageMessage.OpenedDialog({ dialog: "import" }),
    }),
    html.a
      .class("link")
      .attrs({ href: "https://www.nicovideo.jp/", target: "_blank", rel: "noreferrer" })
      .children("ニコニコ動画を開く"),
  );
};

/** @hime5 extension.video-grid.grid-shape */
type GridShape = Readonly<{ columns: number; rowSize: number }>;

const shapeFor = (width: number): GridShape => {
  const step = TILE.narrowest + TILE.gap;
  const columns = Math.max(FEWEST_COLUMNS, Math.floor((width + TILE.gap) / step));
  const tile = (width + TILE.gap) / columns - TILE.gap;
  return { columns, rowSize: Math.round(tile * TILE.ratio) + TILE.text + TILE.rowGap };
};

const Rows = (html: PageHtml, showed: Showing, entries: readonly ViewEntry[]): Content => {
  const { model, result } = showed;
  const { columns, rowSize } = shapeFor(model.width);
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
        return Tile(html, { showed, entry, isPending });
      }),
    );
  return VirtualList(html, {
    props: {
      count: Math.ceil(entries.length / columns),
      itemSize: rowSize,
      overscan: OVERSCAN,
      initialCount: FIRST_ROWS,
      dataset: `${showed.view.viewId} ${model.tab}`,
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

/** @stability experimental */
export const VideoGrid = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["section"]["attr"]> => {
  const entries = entriesIn(showed);
  const measured = HtmlMount.Size().pipe(Mount.map(({ width }) => PageMessage.Measured({ width })));
  return html.section
    .class("grid-pane")
    .attr("aria-label", showed.view.name)
    .children(
      html.div.class("grid-bar").children(Tabs(html, showed), PendingSwitch(html, showed)),
      html.div.class("grid-measure").onMount(measured),
      Arr.match(entries, {
        onEmpty: () => Empty(html, showed),
        onNonEmpty: (found) => Rows(html, showed, found),
      }),
    );
};
