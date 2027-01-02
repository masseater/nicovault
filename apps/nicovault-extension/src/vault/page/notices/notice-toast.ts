import { Option, pipe } from "effect";

import { IconButton, TextButton } from "#/vault/page/controls/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml, PageModel } from "#/vault/page/session/index.ts";

/** @stability experimental */
export const NoticeToast = (
  html: PageHtml,
  { notice }: typeof PageModel.Type,
): readonly Content[] =>
  pipe(
    notice,
    Option.map(({ canUndo, text }) =>
      html.div
        .class("toast")
        .key("toast")
        .attr("role", "status")
        .on("pointerenter", PageMessage.HeldNotice())
        .on("pointerleave", PageMessage.ReleasedNotice())
        .children(
          html.span.class("toast-text").children(text),
          canUndo && TextButton({ html, label: "元に戻す", onPress: PageMessage.ClickedUndo() }),
          IconButton({
            html,
            icon: "close",
            label: "閉じる",
            onPress: PageMessage.DismissedNotice(),
          }),
        ),
    ),
    Option.toArray,
  );
