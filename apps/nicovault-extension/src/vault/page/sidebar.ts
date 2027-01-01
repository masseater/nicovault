import { Array as Arr, Option, Record, pipe } from "effect";

import type { AiStatus } from "#/judge/index.ts";
import { evaluated } from "#/vault/data/index.ts";
import type { Snapshot } from "#/vault/data/index.ts";
import { Icon, IconButton, pressed } from "#/vault/parts/index.ts";
import type { IconName } from "#/vault/parts/index.ts";
import type { PageHtml, PageModel } from "#/vault/state/index.ts";
import {
  ALL_VIDEOS,
  PageMessage,
  blankView,
  evaluable,
  sortedViews,
  viewOf,
} from "#/vault/state/index.ts";

/** @hime5 extension.sidebar.sidebar-source */
type SidebarSource = Readonly<{
  isFollowing: boolean;
  model: typeof PageModel.Type;
  snapshot: Snapshot;
  status: Option.Option<typeof AiStatus.Type>;
}>;

/** @hime5 extension.sidebar.none */
const NONE = 0;

const ViewButton = (
  html: PageHtml,
  { model, snapshot }: SidebarSource,
  viewId: string,
): ReturnType<PageHtml["li"]["attr"]> => {
  const view = viewOf({ ...model, viewId }, snapshot);
  const { matched, pending } = evaluated(snapshot, evaluable(view));
  const isCurrent = model.viewId === viewId;
  const label = `未判定 ${String(pending.length)} 件`;
  const button = html.button
    .class("view-button", isCurrent && "view-button-current")
    .attrs({ type: "button", "aria-current": pressed(isCurrent) })
    .on("click", PageMessage.ChoseView({ viewId }))
    .children(
      html.span.class("view-name").children(view.name),
      pending.length > NONE &&
        html.span.class("pending-dot").attrs({ role: "img", "aria-label": label }),
      html.span.class("count").children(matched.length.toLocaleString()),
    );
  return html.li.key(viewId).children(button);
};

/** @hime5 extension.sidebar.provider-names */
const PROVIDER_NAMES = { cloudflare: "Clef", typesafe: "Jev" } as const;

const permissionText = (status: SidebarSource["status"]): string => {
  const names: readonly string[] = pipe(
    status,
    Option.match({
      onNone: Arr.empty<string>,
      onSome: (known) =>
        pipe(
          PROVIDER_NAMES,
          Record.filter((_name, provider) => known[provider]),
          Record.values,
        ),
    }),
  );
  return pipe(
    names,
    Arr.match({
      onEmpty: () => "未許可",
      onNonEmpty: (known) => `${pipe(known, Arr.join("・"))} 許可済み`,
    }),
  );
};

const ActionButton = (
  html: PageHtml,
  { icon, label }: Readonly<{ icon: IconName; label: string }>,
  message: typeof PageMessage.Type,
): ReturnType<PageHtml["button"]["attr"]> =>
  html.button
    .class("side-action")
    .attr("type", "button")
    .on("click", message)
    .children(Icon(html, icon), label);

const FollowingSwitch = (
  html: PageHtml,
  isFollowing: boolean,
): ReturnType<PageHtml["label"]["attr"]> =>
  html.label.class("side-action following").children(
    Icon(html, "follow"),
    html.span
      .class("following-text")
      .children(
        "マイリストにも登録",
        html.span
          .class("following-note")
          .children("非公開の一覧を 1 つ作成", html.br, "ニコニコの上限件数を使用"),
      ),
    html.input
      .attrs({ type: "checkbox", role: "switch", "aria-label": "マイリストにも登録" })
      .checked(isFollowing)
      .on("change", PageMessage.SwitchedFollowing({ follows: !isFollowing })),
  );

const Actions = (
  html: PageHtml,
  { isFollowing, status }: SidebarSource,
): ReturnType<PageHtml["div"]["attr"]> => {
  const openImport = PageMessage.OpenedDialog({ dialog: "import" });
  const openSettings = PageMessage.OpenedDialog({ dialog: "settings" });
  const permission = html.span.class("permission").children(permissionText(status));
  return html.div.class("side-actions").children(
    ActionButton(html, { icon: "importList", label: "マイリストを取り込む" }, openImport),
    FollowingSwitch(html, isFollowing),
    ActionButton(html, { icon: "save", label: "JSON に書き出す" }, PageMessage.ClickedExport()),
    html.label.class("side-action").children(
      Icon(html, "open"),
      "JSON を読み込む",
      html.input
        .class("visually-hidden")
        .attrs({ type: "file", accept: ".json,application/json" })
        .value("")
        .on("change", ({ files }) => PageMessage.ChoseBackup({ files })),
    ),
    ActionButton(html, { icon: "gear", label: "AI 設定" }, openSettings).children(permission),
  );
};

/** @stability experimental */
export const Sidebar = (
  html: PageHtml,
  source: SidebarSource,
): ReturnType<PageHtml["nav"]["attr"]> => {
  const { snapshot } = source;
  const own = pipe(
    sortedViews(snapshot),
    Arr.map(({ viewId }) => ViewButton(html, source, viewId)),
  );
  const create = PageMessage.RequestedView({ view: blankView(snapshot), videoIds: [] });
  return html.nav
    .class("sidebar")
    .attr("aria-label", "ビュー")
    .children(
      html.h1.class("brand").children("NicoVault"),
      html.ul.class("views").children(ViewButton(html, source, ALL_VIDEOS.viewId)),
      html.div.class("side-heading").children(
        html.h2("ビュー"),
        IconButton({
          html,
          icon: "plus",
          label: "ビューを作る",
          onPress: create,
        }),
      ),
      html.ul.class("views views-own").children(own),
      Actions(html, source),
    );
};
