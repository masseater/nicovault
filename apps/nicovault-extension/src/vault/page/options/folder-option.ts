import { Option, pipe } from "effect";

import type { FolderState } from "#/synced-folder/index.ts";
import { TextButton } from "#/vault/page/controls/index.ts";
import { folderText } from "#/vault/page/folder/index.ts";
import { FolderAct } from "#/vault/page/session/index.ts";

import { OptionsMessage } from "./options-message.ts";
import type { OptionsContent, OptionsHtml } from "./options-message.ts";

/** @stability experimental */
export const FolderOption = (
  html: OptionsHtml,
  state: Option.Option<typeof FolderState.Type>,
): OptionsContent => {
  const notes = pipe(
    state,
    Option.map((known) => html.span.class("option-note").children(folderText(known))),
    Option.toArray,
  );
  const leave = pipe(
    state,
    Option.map(() =>
      TextButton({
        html,
        label: "同期をやめる",
        onPress: OptionsMessage.TendedFolder({ act: FolderAct.enums.leave }),
      }),
    ),
    Option.toArray,
  );
  const label = pipe(
    state,
    Option.match({ onNone: () => "フォルダを選ぶ", onSome: () => "フォルダを変える" }),
  );
  return html.div.class("option").children(
    html.span.class("option-text").children("PC のフォルダと同期", ...notes),
    ...leave,
    TextButton({
      html,
      label,
      onPress: OptionsMessage.TendedFolder({ act: FolderAct.enums.choose }),
    }),
  );
};
