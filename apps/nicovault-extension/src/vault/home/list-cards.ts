import { Array as Arr, String as Str, pipe } from "effect";

import { MYLIST_PREFIX } from "#/importing/index.ts";
import { evaluable, evaluated, sortedViews, untitledView } from "#/vault/catalog/index.ts";
import type { Snapshot, View } from "#/vault/catalog/index.ts";
import { Icon, IconButton } from "#/vault/controls/index.ts";
import { Cover } from "#/vault/cover.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

const ListCard = (html: PageHtml, snapshot: Snapshot, view: View): Content => {
  const { name, viewId } = view;
  const { matched } = evaluated(snapshot, evaluable(view));
  const isFilled = Arr.isReadonlyArrayNonEmpty(matched);
  const open = html.button
    .class("list-card-open")
    .attr("type", "button")
    .on("click", PageMessage.ChoseView({ viewId }))
    .children(
      Cover(html, matched, false),
      html.span.class("list-card-name").children(name),
      html.span.class("list-card-count").children(`${matched.length.toLocaleString()} 本`),
    );
  const play = IconButton({
    html,
    icon: "play",
    label: `${name} を続けて再生`,
    onPress: PageMessage.PlayedView({ viewId }),
  }).class("list-card-play");
  return html.li
    .class("list-card")
    .key(viewId)
    .children(open, isFilled && play);
};

/** @hime5 nicovault-extension.vault.page.home.list-cards.adding-card */
type AddingCard = Readonly<{
  label: string;
  icon: "plus" | "importList";
  message: typeof PageMessage.Type;
}>;

const AddCard = (html: PageHtml, { icon, label, message }: AddingCard): Content => {
  const picture = html.span.class("cover cover-blank").children(Icon(html, icon));
  const open = html.button
    .class("list-card-open")
    .attr("type", "button")
    .on("click", message)
    .children(picture, html.span.class("list-card-name").children(label));
  return html.li.key(label).children(open);
};

/** @stability experimental */
export const ListCards = (html: PageHtml, snapshot: Snapshot): Content => {
  const views = sortedViews(snapshot);
  const cards = pipe(
    views,
    Arr.map((view) => ListCard(html, snapshot, view)),
  );
  const isImported = pipe(
    views,
    Arr.some(({ viewId }) => pipe(viewId, Str.startsWith(MYLIST_PREFIX))),
  );
  const create = PageMessage.RequestedView({
    view: untitledView(snapshot),
    videoIds: [],
    opens: true,
  });
  const openImport = PageMessage.OpenedDialog({ dialog: "import" });
  return html.ul
    .class("list-cards")
    .children(
      ...cards,
      !isImported &&
        AddCard(html, { label: "マイリストから作る", message: openImport, icon: "importList" }),
      AddCard(html, { label: "新しいリスト", message: create, icon: "plus" }),
    );
};
