import { Array as Arr } from "effect";
import { Mount } from "effect/ui";
import { HtmlMount } from "effect/ui/html";

import { PageMessage } from "#/vault/session/index.ts";
import type { PageHtml } from "#/vault/session/index.ts";
import { entriesIn } from "#/vault/showing.ts";
import type { Showing } from "#/vault/showing.ts";

import { Empty } from "./empty.ts";
import { GridBar, hasTabs } from "./grid-bar.ts";
import { GridRows } from "./grid-rows.ts";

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
        onNonEmpty: (found) => GridRows(html, showed, found),
      }),
    );
};
