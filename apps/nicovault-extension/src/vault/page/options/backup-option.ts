import { TextButton } from "#/vault/page/controls/index.ts";

import { OptionsMessage } from "./options-message.ts";
import type { OptionsContent, OptionsHtml } from "./options-message.ts";

/** @stability experimental */
export const BackupOption = (html: OptionsHtml): OptionsContent => {
  const file = html.input
    .class("visually-hidden")
    .attrs({ type: "file", accept: ".json,application/json" })
    .value("")
    .on("change", ({ files }) => OptionsMessage.ChoseBackup({ files }));
  return html.div
    .class("option")
    .children(
      html.span.class("option-text").children("バックアップ"),
      TextButton({ html, label: "JSON に書き出す", onPress: OptionsMessage.ClickedExport() }),
      html.label.class("button button-file").children("JSON を読み込む", file),
    );
};
