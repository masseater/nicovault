import { EXCLUDED, GRAY_ZONE, MATCHED, PENDING } from "@nicovault/schema";
import type { ViewBucket } from "@nicovault/schema";
import { Array as Arr, pipe } from "effect";

import type { Showing } from "#/vault/page/catalog/index.ts";
import { pressed } from "#/vault/page/controls/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

type Box = ReturnType<PageHtml["div"]["attr"]>;

/** @hime5 extension.grid-bar.unlisted-count */
const UNLISTED_COUNT = 0;

/** @hime5 extension.grid-bar.only-tab */
const ONLY_TAB = 1;

type Bucket = Exclude<typeof ViewBucket.Type, "rejected">;

/** @hime5 extension.grid-bar.tab-names */
const TAB_NAMES = {
  [MATCHED]: "入っている",
  [GRAY_ZONE]: "迷っている",
  [PENDING]: "まだ見ていない",
  [EXCLUDED]: "外した",
} as const;

export const asksModel = ({ view }: Showing): boolean => Arr.isReadonlyArrayNonEmpty(view.semantic);

const tabsOf = (showed: Showing): readonly Readonly<{ value: Bucket; count: number }>[] => {
  const { model, result } = showed;
  const counts = [
    { value: MATCHED, count: result[MATCHED].length, isShown: true },
    { value: GRAY_ZONE, count: result[GRAY_ZONE].length, isShown: asksModel(showed) },
    { value: PENDING, count: result[PENDING].length, isShown: asksModel(showed) },
    { value: EXCLUDED, count: result[EXCLUDED].length, isShown: false },
  ] as const;
  return pipe(
    counts,
    Arr.filter(
      ({ count, isShown, value }) => isShown || count > UNLISTED_COUNT || model.tab === value,
    ),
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

export const hasTabs = (showed: Showing): boolean =>
  showed.model.showsRules && (tabsOf(showed).length > ONLY_TAB || asksModel(showed));

/** @stability experimental */
export const GridBar = (html: PageHtml, showed: Showing): Content =>
  html.div
    .class("grid-bar")
    .children(Tabs(html, showed), asksModel(showed) && PendingSwitch(html, showed));
