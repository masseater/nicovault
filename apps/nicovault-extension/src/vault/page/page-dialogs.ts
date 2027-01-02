import { Option } from "effect";

import type { Showing } from "#/vault/catalog/index.ts";
import { ImportDialog } from "#/vault/importing/index.ts";
import { OptionsDialog } from "#/vault/options/index.ts";
import { ChoosePredicate } from "#/vault/rules/index.ts";
import { VaultPageDef } from "#/vault/session/index.ts";

/** @stability experimental */
export const PageDialogs = VaultPageDef.fragment((html, showed: Showing) => {
  const { dialog } = showed.model;
  return html.div
    .class("dialogs")
    .children(
      Option.contains(dialog, "predicate") && ChoosePredicate(html, showed),
      Option.contains(dialog, "import") && ImportDialog(html),
      OptionsDialog(html, Option.contains(dialog, "options")),
    );
});
