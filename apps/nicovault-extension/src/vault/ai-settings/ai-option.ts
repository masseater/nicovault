import { Array as Arr, Option, Record, pipe } from "effect";

import type { AiStatus } from "#/judge/index.ts";
import { TextButton } from "#/vault/controls/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

/** @hime5 extension.ai-option.provider-names */
const PROVIDER_NAMES = { cloudflare: "Clef", typesafe: "Jev" } as const;

const permissionText = (status: Option.Option<typeof AiStatus.Type>): string => {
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

/** @stability experimental */
export const AiOption = (html: PageHtml, status: Option.Option<typeof AiStatus.Type>): Content => {
  const openAi = TextButton({
    html,
    label: "AI 設定",
    onPress: PageMessage.OpenedDialog({ dialog: "settings" }),
  });
  const note = html.span.class("option-note").children(permissionText(status));
  const name = html.span.class("option-text").children("動画を見分ける AI", note);
  return html.div.class("option").children(name, openAi);
};
