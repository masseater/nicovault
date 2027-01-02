import { Array as Arr, Option, pipe } from "effect";

import { evaluable, sortedViews } from "#/vault/catalog/index.ts";
import type { View } from "#/vault/catalog/index.ts";
import { Icon } from "#/vault/controls/index.ts";
import type { IconName } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

/** @hime5 extension.list-menu.menu-id */
const MENU = "list-menu";

/** @hime5 extension.list-menu.earlier */
const EARLIER = -1;

/** @hime5 extension.list-menu.later */
const LATER = 1;

/** @hime5 extension.list-menu.first */
const FIRST = 0;

const numbered = (views: readonly View[]): readonly View[] =>
  pipe(
    views,
    Arr.map((view, order) => ({ ...view, order: order + LATER })),
  );

const moved = (views: readonly View[], from: number, offset: number): readonly View[] => {
  const kept = pipe(
    views,
    Arr.filter((_view, place) => place !== from),
  );
  const own = pipe(
    views,
    Arr.filter((_view, place) => place === from),
  );
  const [before, after] = pipe(kept, Arr.splitAt(from + offset));
  return numbered([...before, ...own, ...after]);
};

const copyOf = ({ snapshot, view }: Showing): typeof PageMessage.Type => {
  const videoIds = pipe(
    snapshot.overrides,
    Arr.filter((known) => known.viewId === view.viewId && known.decision === "pin"),
    Arr.map(({ videoId }) => videoId),
  );
  const copied = {
    ...evaluable(view),
    name: `${view.name}のコピー`,
    order: snapshot.views.length + LATER,
  };
  return PageMessage.RequestedView({ view: copied, videoIds, opens: true });
};

/** @hime5 nicovault-extension.vault.page.list.list-menu.item */
type Item = Readonly<{
  icon: IconName;
  label: string;
  message: typeof PageMessage.Type;
  isOff: boolean;
}>;

const itemsFor = (showed: Showing): readonly Item[] => {
  const { snapshot, view } = showed;
  const { name, viewId } = view;
  const views = sortedViews(snapshot);
  const place = pipe(
    views,
    Arr.findFirstIndex((known) => known.viewId === viewId),
    Option.getOrElse(() => FIRST),
  );
  const move = (offset: number): typeof PageMessage.Type =>
    PageMessage.ReorderedViews({ views: moved(views, place, offset) });
  return [
    { icon: "up", label: "上へ移動", message: move(EARLIER), isOff: place === FIRST },
    {
      icon: "down",
      label: "下へ移動",
      message: move(LATER),
      isOff: place + LATER >= views.length,
    },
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
