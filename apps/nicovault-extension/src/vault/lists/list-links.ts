import { Array as Arr, pipe } from "effect";

import { ALL_VIDEOS, listIn } from "#/vault/catalog/index.ts";
import type { Showing } from "#/vault/catalog/index.ts";
import { Icon, IconButton, pressed } from "#/vault/controls/index.ts";
import { Cover } from "#/vault/cover.ts";
import { HOME, PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

import { newList } from "./new-list.ts";
import { DROP_TARGET, dropped } from "./placing.ts";

const isAt = ({ model }: Showing, viewId: string): boolean =>
  model.viewId === viewId && (model.search === "" || model.searchesHere);

/** @hime5 nicovault-extension.vault.page.frame.sidebar.place */
type Place = Readonly<{
  viewId: string;
  name: string;
  picture: Content;
  count: readonly Content[];
}>;

const PlaceButton = (
  html: PageHtml,
  showed: Showing,
  { count, name, picture, viewId }: Place,
): ReturnType<PageHtml["button"]["attr"]> => {
  const isCurrent = isAt(showed, viewId);
  return html.button
    .class(
      "view-button",
      isCurrent && "view-button-current",
      showed.model.dropping === viewId && "view-button-dropping",
    )
    .attrs({ type: "button", "aria-current": pressed(isCurrent) })
    .on("click", PageMessage.ChoseView({ viewId }))
    .children(picture, html.span.class("view-name").children(name), ...count);
};

const ListLink = (html: PageHtml, showed: Showing, viewId: string): Content => {
  const { matched, view } = listIn(showed, viewId);
  const count = html.span.class("count").children(matched.length.toLocaleString());
  const picture = Cover(html, matched, true);
  return html.li
    .key(viewId)
    .dropTarget(DROP_TARGET)
    .on("dragenter", PageMessage.DraggedOver({ viewId }))
    .on("dragleave", PageMessage.DraggedOver({ viewId: "" }))
    .on("drop", ({ data }) => dropped(view, data))
    .children(PlaceButton(html, showed, { viewId, name: view.name, picture, count: [count] }));
};

const Places = (html: PageHtml, showed: Showing): Content => {
  const home = PlaceButton(html, showed, {
    viewId: HOME,
    name: "ホーム",
    picture: Icon(html, "home"),
    count: [],
  });
  const total = showed.snapshot.videos.length.toLocaleString();
  const all = PlaceButton(html, showed, {
    viewId: ALL_VIDEOS.viewId,
    name: ALL_VIDEOS.name,
    picture: Icon(html, "videos"),
    count: [html.span.class("count").children(total)],
  });
  return html.ul.class("views").children(html.li(home), html.li(all));
};

/** @stability experimental */
export const ListLinks = (html: PageHtml, showed: Showing): readonly Content[] => {
  const links = pipe(
    showed.lists,
    Arr.map(({ viewId }) => ListLink(html, showed, viewId)),
  );
  const add = IconButton({ html, icon: "plus", label: "新しいリスト", onPress: newList(showed) });
  return [
    Places(html, showed),
    html.div.class("side-heading").children(html.h2("リスト"), add),
    html.ul.class("views views-own").children(links),
  ];
};
