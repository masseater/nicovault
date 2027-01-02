import { PlacingDecision } from "@nicovault/schema";
import { Array as Arr, String as Str, pipe } from "effect";

import { storable } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { Icon } from "#/vault/page/controls/index.ts";
import type { IconName } from "#/vault/page/controls/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { listIds } from "./arranging/index.ts";
import { newList } from "./new-list.ts";

/** @hime5 extension.list-menu.menu-id */
const MENU = "list-menu";

/** @hime5 extension.list-menu.earlier */
const EARLIER = -1;

/** @hime5 extension.list-menu.later */
const LATER = 1;

const copyOf = ({ snapshot, view }: Showing): typeof PageMessage.Type => {
  const videoIds = pipe(
    snapshot.overrides,
    Arr.filter(
      (known) => known.viewId === view.viewId && known.decision === PlacingDecision.enums.pin,
    ),
    Arr.map(({ videoId }) => videoId),
  );
  const { name, order: _order, updatedAt: _at, viewId: _id, ...rules } = storable(view);
  return newList({ snapshot }, { ...rules, name: `${name}のコピー`, videoIds });
};

/** @hime5 nicovault-extension.vault.page.list.list-menu.menu-item */
type MenuItem = Readonly<{
  icon: IconName;
  label: string;
  message: typeof PageMessage.Type;
  isOff: boolean;
}>;

const itemsFor = (showed: Showing): readonly MenuItem[] => {
  const { lists, view } = showed;
  const { name, viewId } = view;
  const own = listIds(showed).indexOf(viewId);
  const beside = (offset: number): string =>
    pipe(
      lists,
      Arr.filter((_list, place) => place === own + offset),
      Arr.map((list) => list.viewId),
      Arr.join(""),
    );
  const move = (offset: number): Pick<MenuItem, "message" | "isOff"> => {
    const target = beside(offset);
    return {
      message: PageMessage.ArrangedLists({ viewId, target }),
      isOff: Str.isEmpty(target),
    };
  };
  return [
    { icon: "up", label: "上へ移動", ...move(EARLIER) },
    { icon: "down", label: "下へ移動", ...move(LATER) },
    { icon: "copy", label: "複製", message: copyOf(showed), isOff: false },
    {
      icon: "trash",
      label: "リストを削除",
      message: PageMessage.RemovedView({ viewId, name }),
      isOff: false,
    },
  ];
};

/** @stability experimental */
export const ListMenu = (html: PageHtml, showed: Showing): readonly Content[] => {
  const items = pipe(
    itemsFor(showed),
    Arr.map(({ icon, isOff, label, message }) =>
      html.button
        .class("menu-item")
        .key(label)
        .attrs({ type: "button", popovertarget: MENU, popovertargetaction: "hide" })
        .disabled(isOff)
        .on("click", message)
        .children(Icon(html, icon), label),
    ),
  );
  return [
    html.button
      .class("icon-button menu-open")
      .key("open")
      .attrs({
        type: "button",
        popovertarget: MENU,
        "aria-label": "リストの操作",
        title: "リストの操作",
      })
      .children(Icon(html, "more")),
    html.div.class("menu").key("menu").attrs({ id: MENU, popover: "auto" }).children(items),
  ];
};
