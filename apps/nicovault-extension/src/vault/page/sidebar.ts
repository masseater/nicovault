import { Array as Arr, pipe } from "effect";

import {
  ALL_VIDEOS,
  evaluable,
  evaluated,
  sortedViews,
  untitledView,
} from "#/vault/catalog/index.ts";
import { Icon, IconButton, pressed } from "#/vault/controls/index.ts";
import type { IconName } from "#/vault/controls/index.ts";
import { Cover } from "#/vault/cover.ts";
import { ImportPanel } from "#/vault/importing/index.ts";
import type { PanelSource } from "#/vault/importing/index.ts";
import { DRAGGED, dropped } from "#/vault/lists/index.ts";
import { HOME, PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml, PageModel } from "#/vault/session/index.ts";
import { viewOf } from "#/vault/showing.ts";

/** @hime5 extension.sidebar.sidebar-source */
type SidebarSource = PanelSource & Readonly<{ model: typeof PageModel.Type }>;

const isAt = ({ model }: SidebarSource, viewId: string): boolean =>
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
  source: SidebarSource,
  { count, name, picture, viewId }: Place,
): ReturnType<PageHtml["button"]["attr"]> => {
  const isCurrent = isAt(source, viewId);
  return html.button
    .class(
      "view-button",
      isCurrent && "view-button-current",
      source.model.dropping === viewId && "view-button-dropping",
    )
    .attrs({ type: "button", "aria-current": pressed(isCurrent) })
    .on("click", PageMessage.ChoseView({ viewId }))
    .children(picture, html.span.class("view-name").children(name), ...count);
};

const ListButton = (html: PageHtml, source: SidebarSource, viewId: string): Content => {
  const view = viewOf({ ...source.model, viewId }, source.snapshot);
  const { matched } = evaluated(source.snapshot, evaluable(view));
  const count = html.span.class("count").children(matched.length.toLocaleString());
  const picture = Cover(html, matched, true);
  return html.li
    .key(viewId)
    .dropTarget({ accepts: [DRAGGED], dropEffect: "copy" })
    .on("dragenter", PageMessage.DraggedOver({ viewId }))
    .on("dragleave", PageMessage.DraggedOver({ viewId: "" }))
    .on("drop", ({ data }) => dropped(view, data[DRAGGED] ?? ""))
    .children(PlaceButton(html, source, { viewId, name: view.name, picture, count: [count] }));
};

const SideAction = (
  html: PageHtml,
  { icon, label }: Readonly<{ icon: IconName; label: string }>,
  message: typeof PageMessage.Type,
): Content =>
  html.button
    .class("side-action")
    .attr("type", "button")
    .on("click", message)
    .children(Icon(html, icon), label);

const Places = (html: PageHtml, source: SidebarSource): Content => {
  const home = PlaceButton(html, source, {
    viewId: HOME,
    name: "ホーム",
    picture: Icon(html, "home"),
    count: [],
  });
  const total = source.snapshot.videos.length.toLocaleString();
  const all = PlaceButton(html, source, {
    viewId: ALL_VIDEOS.viewId,
    name: ALL_VIDEOS.name,
    picture: Icon(html, "videos"),
    count: [html.span.class("count").children(total)],
  });
  return html.ul.class("views").children(html.li(home), html.li(all));
};

const Actions = (html: PageHtml, source: SidebarSource): Content => {
  const openImport = SideAction(
    html,
    { icon: "importList", label: "マイリストを取り込む" },
    PageMessage.OpenedDialog({ dialog: "import" }),
  );
  const openOptions = SideAction(
    html,
    { icon: "gear", label: "設定" },
    PageMessage.OpenedDialog({ dialog: "options" }),
  );
  const panel = ImportPanel(html, source);
  return html.div.class("side-actions").children(...panel, openImport, openOptions);
};

/** @stability experimental */
export const Sidebar = (
  html: PageHtml,
  source: SidebarSource,
): ReturnType<PageHtml["nav"]["attr"]> => {
  const { snapshot } = source;
  const lists = pipe(
    sortedViews(snapshot),
    Arr.map(({ viewId }) => ListButton(html, source, viewId)),
  );
  const onPress = PageMessage.RequestedView({
    view: untitledView(snapshot),
    videoIds: [],
    opens: true,
  });
  const add = IconButton({ html, icon: "plus", label: "新しいリスト", onPress });
  return html.nav
    .class("sidebar")
    .attr("aria-label", "移動")
    .children(
      html.h1.class("brand").children("NicoVault"),
      Places(html, source),
      html.div.class("side-heading").children(html.h2("リスト"), add),
      html.ul.class("views views-own").children(lists),
      Actions(html, source),
    );
};
