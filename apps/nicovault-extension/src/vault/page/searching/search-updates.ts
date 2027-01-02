import { MATCHED } from "@nicovault/schema";
import { HtmlCommand } from "effect/ui/html";

import { PageMessage, VaultPageDef } from "#/vault/page/session/index.ts";

import { SearchRef } from "./search-ref.ts";

/**
 * @hime5 extension.search-updates.search-updates
 * @stability experimental
 */
export const searchUpdates = {
  Searched: VaultPageDef.update("Searched", (step, { text }) =>
    step.evolve({ search: text, anchor: "", selected: [], tab: MATCHED }),
  ),
  ChoseScope: VaultPageDef.update("ChoseScope", (step, { searchesHere }) =>
    step.evolve({ searchesHere, tab: MATCHED, selected: [] }),
  ),
  FocusedSearch: VaultPageDef.update("FocusedSearch", (step) =>
    step
      .run(HtmlCommand.focus(SearchRef, () => PageMessage.DidWork()))
      .run(HtmlCommand.select(SearchRef, () => PageMessage.DidWork())),
  ),
};
