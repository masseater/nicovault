import { Array as Arr } from "effect";

import type { Showing } from "#/vault/page/catalog/index.ts";
import type { PageHtml } from "#/vault/page/session/index.ts";

import { Empty } from "./empty.ts";
import { GridBar, hasTabs } from "./grid-bar.ts";
import { GridRows } from "./grid-rows.ts";
import { WidthProbe } from "./width-probe.ts";

/** @stability experimental */
export const VideoGrid = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["section"]["attr"]> => {
  const isSelecting = Arr.isReadonlyArrayNonEmpty(showed.model.selected);
  return html.section
    .class("grid-pane", isSelecting && "grid-selecting")
    .attr("aria-label", showed.view.name)
    .children(
      hasTabs(showed) && GridBar(html, showed),
      WidthProbe(html),
      Arr.match(showed.entries, {
        onEmpty: () => Empty(html, showed),
        onNonEmpty: () => GridRows(html, showed),
      }),
    );
};
