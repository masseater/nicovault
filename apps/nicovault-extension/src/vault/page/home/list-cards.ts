import { Array as Arr, pipe } from "effect";

import { isFromMylist } from "#/importing/index.ts";
import { listIn } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { Icon, IconButton } from "#/vault/page/controls/index.ts";
import { Cover } from "#/vault/page/cover.ts";
import { movableList, newList } from "#/vault/page/lists/index.ts";
import { DialogName, PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

const ListCard = (html: PageHtml, showed: Showing, viewId: string): Content => {
  const { matched, view } = listIn(showed, viewId);
  const { name } = view;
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
  const card = html.li
    .class("list-card")
    .key(viewId)
    .children(open, isFilled && play);
  return movableList(card, showed, view);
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
export const ListCards = (html: PageHtml, showed: Showing): Content => {
  const { lists } = showed;
  const cards = pipe(
    lists,
    Arr.map(({ viewId }) => ListCard(html, showed, viewId)),
  );
  const isImported = pipe(
    lists,
    Arr.some(({ viewId }) => isFromMylist(viewId)),
  );
  const create = newList(showed);
  const openImport = PageMessage.OpenedDialog({ dialog: DialogName.enums.import });
  return html.ul
    .class("list-cards")
    .children(
      ...cards,
      !isImported &&
        AddCard(html, { label: "マイリストから作る", message: openImport, icon: "importList" }),
      AddCard(html, { label: "新しいリスト", message: create, icon: "plus" }),
    );
};
