import { ViewDefinition } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { Effect } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/page/session/index.ts";

/** @stability experimental */
export class SaveDraft extends Command.Service<SaveDraft>()("nicovault/SaveDraft", {
  args: { view: ViewDefinition },
  success: PageMessage,
  mode: "concurrent",
}) {}

/**
 * @hime5 extension.save-draft.save-draft-layer
 * @stability experimental
 */
export const saveDraftLayer = SaveDraft.toLayer(
  Vault.pipe(
    Effect.map(
      ({ lists }) =>
        ({ view }): Effect.Effect<typeof PageMessage.Type> =>
          lists.edit(view).pipe(
            Effect.as(PageMessage.DidWork()),
            Effect.orElseSucceed(() =>
              PageMessage.FailedWork({ text: "リストを保存できませんでした" }),
            ),
          ),
    ),
  ),
);
