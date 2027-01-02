import { AddToView } from "#/vault/lists/index.ts";
import { NoticeToast } from "#/vault/notices/index.ts";
import type { Options } from "#/vault/options/index.ts";
import { SelectionBar } from "#/vault/selection/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

import { PageDialogs } from "./page-dialogs.ts";

/** @stability experimental */
export const Overlays = VaultPageDef.fragment((html, showed: Showing, options: Options) => {
  const floats = [...SelectionBar(html, showed), ...NoticeToast(html, showed.model)];
  return html.div
    .class("overlays")
    .children(
      html.div.class("floats").children(floats),
      ...AddToView(html, showed),
      PageDialogs(html, showed, options),
    );
});
