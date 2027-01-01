import { String as Str } from "effect";

import { VideoGrid } from "#/vault/grid/index.ts";
import { IconButton } from "#/vault/parts/index.ts";
import { PageMessage } from "#/vault/state/index.ts";
import type { Showing } from "#/vault/state/index.ts";

import { AddToView } from "./add-to-view.ts";
import { ConfirmQuestion } from "./confirm-question.ts";
import { GateBar } from "./gate-bar.ts";
import { VaultPageDef } from "./page-def.ts";
import { PageDialogs } from "./page-dialogs.ts";
import { ViewHeader } from "./view-header.ts";

/** @stability experimental */
export const PageBody = VaultPageDef.fragment((html, showed: Showing) => {
  const { model } = showed;
  const dismiss = IconButton({
    html,
    icon: "close",
    label: "閉じる",
    onPress: PageMessage.DismissedNotice(),
  });
  return html.main
    .class("main")
    .children(
      ViewHeader(html, showed),
      ...GateBar(html, showed),
      VideoGrid(html, showed),
      Str.isNonEmpty(model.notice) &&
        html.div.class("notice").attr("role", "status").children(model.notice, dismiss),
      ...ConfirmQuestion(html, model),
      ...AddToView(html, showed),
      PageDialogs(html, showed),
    );
});
