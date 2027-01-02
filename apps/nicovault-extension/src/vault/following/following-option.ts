import { PageMessage } from "#/vault/session/index.ts";
import type { Content, PageHtml } from "#/vault/session/index.ts";

/** @stability experimental */
export const FollowingOption = (html: PageHtml, isFollowing: boolean): Content =>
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
