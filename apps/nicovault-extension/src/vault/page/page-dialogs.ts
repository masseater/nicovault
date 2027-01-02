import { Option } from "effect";

import type { Showing } from "./catalog/index.ts";
import { ImportDialog } from "./importing/index.ts";
import { OptionsDialog } from "./options/index.ts";
import { ChoosePredicate } from "./rules/index.ts";
import { DialogName, VaultPageDef } from "./session/index.ts";

/** @stability experimental */
export const PageDialogs = VaultPageDef.fragment((html, showed: Showing) => {
  const { dialog } = showed.model;
  return html.div
    .class("dialogs")
    .children(
      Option.contains(dialog, DialogName.enums.predicate) && ChoosePredicate(html, showed),
      Option.contains(dialog, DialogName.enums.import) && ImportDialog(html),
      OptionsDialog(html, Option.contains(dialog, DialogName.enums.options)),
    );
});
