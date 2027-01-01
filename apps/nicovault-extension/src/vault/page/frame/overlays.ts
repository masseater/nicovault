import { VaultPageDef } from "#/vault/page/page-def.ts";
import type { Showing } from "#/vault/state/index.ts";

import { AddToView } from "./add-to-view.ts";
import { NoticeToast } from "./notice-toast.ts";
import type { Options } from "./options-dialog.ts";
import { PageDialogs } from "./page-dialogs.ts";
import { SelectionBar } from "./selection-bar.ts";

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
