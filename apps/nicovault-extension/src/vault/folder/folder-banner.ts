import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { FolderState } from "#/synced-folder/index.ts";
import { TextButton } from "#/vault/controls/index.ts";
import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

import { folderText } from "./folder-text.ts";

const Remedy = (html: PageHtml, { trouble }: typeof FolderState.Type): readonly Content[] => {
  if (Option.contains(trouble, "lapsed")) {
    return [
      html.span.class("banner-note").children("「サイトアクセス時は常に許可」で次から自動"),
      TextButton({
        html,
        label: "許可して同期",
        tone: "strong",
        onPress: PageMessage.TendedFolder({ act: "allow" }),
      }),
    ];
  }
  return [
    TextButton({
      html,
      label: "フォルダを選び直す",
      tone: "strong",
      onPress: PageMessage.TendedFolder({ act: "choose" }),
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
