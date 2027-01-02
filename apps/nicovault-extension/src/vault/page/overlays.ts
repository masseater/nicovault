import type { Showing } from "#/vault/catalog/index.ts";
import { AddToView, SelectionBar } from "#/vault/lists/index.ts";
import { NoticeToast } from "#/vault/notices/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

import { PageDialogs } from "./page-dialogs.ts";

/** @stability experimental */
export const Overlays = VaultPageDef.fragment((html, showed: Showing) => {
  const floats = [...SelectionBar(html, showed), ...NoticeToast(html, showed.model)];
  return html.div
    .class("overlays")
    .children(
      html.div.class("floats").children(floats),
      ...AddToView(html, showed),
      PageDialogs(html, showed),
    );
});
