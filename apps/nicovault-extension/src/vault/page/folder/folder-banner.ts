import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import { Trouble } from "#/synced-folder/index.ts";
import type { FolderState } from "#/synced-folder/index.ts";
import { TextButton } from "#/vault/page/controls/index.ts";
import { FolderAct, PageMessage, VaultPageDef } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { folderText } from "./folder-text.ts";

const Remedy = (html: PageHtml, { trouble }: typeof FolderState.Type): readonly Content[] => {
  if (Option.contains(trouble, Trouble.enums.lapsed)) {
    return [
      html.span.class("banner-note").children("「サイトアクセス時は常に許可」で次から自動"),
      TextButton({
        html,
        label: "許可して同期",
        tone: "strong",
        onPress: PageMessage.TendedFolder({ act: FolderAct.enums.allow }),
      }),
    ];
  }
  return [
    TextButton({
      html,
      label: "フォルダを選び直す",
      tone: "strong",
      onPress: PageMessage.TendedFolder({ act: FolderAct.enums.choose }),
    }),
  ];
};

/** @stability experimental */
export const FolderBanner = VaultPageDef.fragment((html) => {
  const banner = pipe(
    AsyncResult.value(html.queries.folder),
    Option.flatten,
    Option.filter(({ trouble }) => Option.isSome(trouble)),
    Option.map((state) =>
      html.div
        .class("banner")
        .attr("role", "status")
        .children(html.strong(folderText(state)), ...Remedy(html, state)),
    ),
    Option.toArray,
  );
  return html.div.class("banners").children(banner);
});
