import { Option, pipe } from "effect";

import type { Showing } from "./catalog/index.ts";
import { VideoGrid } from "./grid/index.ts";
import { Home } from "./home/index.ts";
import { ListHeader } from "./lists/index.ts";
import { RulesPanel } from "./rules/index.ts";
import { ResultsHeader } from "./searching/index.ts";
import { HOME } from "./session/index.ts";
import type { Content, PageHtml, Plays } from "./session/index.ts";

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
