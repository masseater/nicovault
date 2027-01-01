import { Array as Arr, Option, Record, pipe } from "effect";

import type { AiStatus } from "#/judge/index.ts";
import { Modal, TextButton } from "#/vault/parts/index.ts";
import type { Content, PageHtml } from "#/vault/state/index.ts";
import { PageMessage } from "#/vault/state/index.ts";

/** @hime5 extension.options-dialog.options */
export type Options = Readonly<{
  isFollowing: boolean;
  status: Option.Option<typeof AiStatus.Type>;
}>;

/** @hime5 extension.options-dialog.provider-names */
const PROVIDER_NAMES = { cloudflare: "Clef", typesafe: "Jev" } as const;

const permissionText = (status: Options["status"]): string => {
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

const Following = (html: PageHtml, isFollowing: boolean): Content =>
  html.label.class("option").children(
    html.span
      .class("option-text")
      .children(
        "保存した動画をマイリストにも登録",
        html.span
          .class("option-note")
          .children("非公開の一覧「NicoVault」を作り、ニコニコの上限件数を使います"),
      ),
    html.input
      .attrs({ type: "checkbox", role: "switch", "aria-label": "マイリストにも登録" })
      .checked(isFollowing)
      .on("change", PageMessage.SwitchedFollowing({ follows: !isFollowing })),
  );

const Backup = (html: PageHtml): Content => {
  const file = html.input
    .class("visually-hidden")
    .attrs({ type: "file", accept: ".json,application/json" })
    .value("")
    .on("change", ({ files }) => PageMessage.ChoseBackup({ files }));
  return html.div
    .class("option")
    .children(
      html.span.class("option-text").children("バックアップ"),
      TextButton({ html, label: "JSON に書き出す", onPress: PageMessage.ClickedExport() }),
      html.label.class("button button-file").children("JSON を読み込む", file),
    );
};

/** @stability experimental */
export const OptionsDialog = (html: PageHtml, { isFollowing, status }: Options): Content => {
  const openAi = TextButton({
    html,
    label: "AI 設定",
    onPress: PageMessage.OpenedDialog({ dialog: "settings" }),
  });
  const note = html.span.class("option-note").children(permissionText(status));
  const name = html.span.class("option-text").children("動画を見分ける AI", note);
  const ai = html.div.class("option").children(name, openAi);
  return Modal({
    html,
    title: "設定",
    onClose: PageMessage.ClosedDialog(),
    children: [Following(html, isFollowing), Backup(html), ai],
  });
};
