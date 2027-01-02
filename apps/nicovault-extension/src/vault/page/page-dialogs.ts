import { Match, Option, pipe } from "effect";

import { SettingsDialog } from "#/vault/ai-settings/index.ts";
import { ChooseLists } from "#/vault/importing/index.ts";
import { OptionsDialog } from "#/vault/options/index.ts";
import type { Options } from "#/vault/options/index.ts";
import { ChoosePredicate } from "#/vault/rules/index.ts";
import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";
import type { Showing } from "#/vault/showing.ts";

/** @stability experimental */
export const PageDialogs = VaultPageDef.fragment((html, showed: Showing, options: Options) => {
  const close = { Dismissed: (): typeof PageMessage.Type => PageMessage.ClosedDialog() };
  const opened = pipe(
    showed.model.dialog,
    Option.map((name) =>
      Match.value(name).pipe(
        Match.when("predicate", () => ChoosePredicate(html, showed)),
        Match.when("import", () => ChooseLists(html)),
        Match.when("options", () => OptionsDialog(html, options)),
        Match.when("settings", () => SettingsDialog(html, { onEmit: close })),
        Match.exhaustive,
      ),
    ),
    Option.toArray,
  );
  return html.div.class("dialogs").children(...opened);
});
