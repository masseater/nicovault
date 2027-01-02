import { Array as Arr, String as Str, pipe } from "effect";

import { ALL_VIDEOS, evaluable, evaluated, searched, sortedViews } from "#/vault/catalog/index.ts";
import { pressed } from "#/vault/controls/index.ts";
import { PlayButtons } from "#/vault/playing/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";
import { viewOf } from "#/vault/showing.ts";
import type { Showing } from "#/vault/showing.ts";

const countIn = ({ model, snapshot }: Showing, viewId: string): number => {
  const view = viewOf({ ...model, viewId }, snapshot);
  const whole = evaluated(snapshot, evaluable(view));
  return searched(snapshot, whole, model.search).matched.length;
};

const Scope = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { model, snapshot } = showed;
  const place = viewOf(model, snapshot);
  if (place.viewId === ALL_VIDEOS.viewId) {
    return [];
  }
  const choices = [
    { searchesHere: false, name: ALL_VIDEOS.name, viewId: ALL_VIDEOS.viewId },
    { searchesHere: true, name: place.name, viewId: place.viewId },
  ];
  const buttons = pipe(
    choices,
    Arr.map(({ name, searchesHere, viewId }) =>
      html.button
        .class("tab")
        .key(viewId)
        .attrs({ type: "button", "aria-pressed": pressed(model.searchesHere === searchesHere) })
        .on("click", PageMessage.ChoseScope({ searchesHere }))
        .children(
          name,
          html.span.class("count").children(countIn(showed, viewId).toLocaleString()),
        ),
    ),
  );
  return [
    html.div.class("tabs").attrs({ role: "group", "aria-label": "探す範囲" }).children(buttons),
  ];
};

const FoundLists = (html: PageHtml, { model, snapshot }: Showing): readonly Content[] => {
  const wanted = Str.toLowerCase(Str.trim(model.search));
  const links = pipe(
    sortedViews(snapshot),
    Arr.filter(({ name }) => pipe(Str.toLowerCase(name), Str.includes(wanted))),
    Arr.map(({ name, viewId }) =>
      html.button
        .class("found-list")
        .key(viewId)
        .attr("type", "button")
        .on("click", PageMessage.ChoseView({ viewId }))
        .children(name),
    ),
  );
  if (Arr.isReadonlyArrayEmpty(links)) {
    return [];
  }
  return [html.div.class("found-lists").children(html.span("リスト"), ...links)];
};

/** @stability experimental */
export const ResultsHeader = (
  html: PageHtml,
  showed: Showing,
): ReturnType<PageHtml["header"]["attr"]> => {
  const count = html.span.class("count").children(showed.result.matched.length.toLocaleString());
  const name = `「${Str.trim(showed.model.search)}」`;
  const title = html.h2.class("list-title").children(name, count, " 本");
  const buttons = [...PlayButtons(html, showed), ...Scope(html, showed)];
  const actions = html.div.class("list-actions").children(buttons);
  const text = html.div.class("list-text").children(title, ...FoundLists(html, showed), actions);
  return html.header.class("list-header").children(text);
};
