import { Option, pipe } from "effect";

import type { Showing } from "#/vault/catalog/index.ts";
import { VideoGrid } from "#/vault/grid/index.ts";
import { Home } from "#/vault/home/index.ts";
import { ListHeader } from "#/vault/lists/index.ts";
import { RulesPanel } from "#/vault/rules/index.ts";
import { ResultsHeader } from "#/vault/searching/index.ts";
import { HOME } from "#/vault/session/index.ts";
import type { Content, PageHtml, Plays } from "#/vault/session/index.ts";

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
