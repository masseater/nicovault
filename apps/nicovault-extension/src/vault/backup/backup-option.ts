import { TextButton } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

/** @stability experimental */
export const BackupOption = (html: PageHtml): Content => {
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
