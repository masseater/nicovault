import { Option, pipe } from "effect";

import type { Plays } from "#/vault/data/index.ts";
import { VideoGrid } from "#/vault/grid/index.ts";
import { Home } from "#/vault/page/home/index.ts";
import { ListHeader, ResultsHeader, RulesPanel } from "#/vault/page/list/index.ts";
import { HOME } from "#/vault/state/index.ts";
import type { Content, PageHtml, Showing } from "#/vault/state/index.ts";

/** @hime5 extension.content.no-plays */
const NO_PLAYS: Plays = { lastAt: {}, openedAt: 0 };

/** @stability experimental */
export const PageContent = (
  html: PageHtml,
  showed: Showing,
  known: Option.Option<Plays>,
): readonly Content[] => {
  const { search, viewId } = showed.model;
  if (search !== "") {
    return [ResultsHeader(html, showed), VideoGrid(html, showed)];
  }
  if (viewId === HOME) {
    const plays = pipe(
      known,
      Option.getOrElse(() => NO_PLAYS),
    );
    return [Home(html, showed, plays)];
  }
  return [ListHeader(html, showed), ...RulesPanel(html, showed), VideoGrid(html, showed)];
};
