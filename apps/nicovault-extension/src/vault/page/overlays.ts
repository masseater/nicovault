import type { Showing } from "./catalog/index.ts";
import { AddToView, SelectionBar } from "./lists/index.ts";
import { NoticeToast } from "./notices/index.ts";
import { PageDialogs } from "./page-dialogs.ts";
import { VaultPageDef } from "./session/index.ts";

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
