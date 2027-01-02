import type { Showing } from "./catalog/index.ts";
import { Icon } from "./controls/index.ts";
import type { IconName } from "./controls/index.ts";
import { ImportPanel } from "./importing/index.ts";
import { ListLinks } from "./lists/index.ts";
import { DialogName, PageMessage, VaultPageDef } from "./session/index.ts";
import type { Content, PageHtml } from "./session/index.ts";

const SideAction = (
  html: PageHtml,
  { icon, label }: Readonly<{ icon: IconName; label: string }>,
  message: typeof PageMessage.Type,
): Content =>
  html.button
    .class("side-action")
    .attr("type", "button")
    .on("click", message)
    .children(Icon(html, icon), label);

/** @stability experimental */
export const Sidebar = VaultPageDef.fragment((html, showed: Showing) => {
  const openImport = SideAction(
    html,
    { icon: "importList", label: "マイリストを取り込む" },
    PageMessage.OpenedDialog({ dialog: DialogName.enums.import }),
  );
  const openOptions = SideAction(
    html,
    { icon: "gear", label: "設定" },
    PageMessage.OpenedDialog({ dialog: DialogName.enums.options }),
  );
  const panel = ImportPanel(html, showed.snapshot);
  return html.nav
    .class("sidebar")
    .attr("aria-label", "移動")
    .children(
      html.h1.class("brand").children("NicoVault"),
      ...ListLinks(html, showed),
      html.div.class("side-actions").children(panel, openImport, openOptions),
    );
});
