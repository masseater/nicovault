import { ViewDefinition } from "@nicovault/schema";
import { saveViews } from "@nicovault/storage";
import type { VaultDb } from "@nicovault/storage";
import { Clock, Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/session/index.ts";

/** @hime5 extension.save-draft.settle-time */
const SETTLE_TIME = "300 millis";

/** @stability experimental */
export class SaveDraft extends Command.Service<SaveDraft>()("nicovault/SaveDraft", {
  args: { viewId: Schema.String, view: ViewDefinition },
  success: PageMessage,
  mode: "switch",
  group: ["viewId"],
}) {}

/**
 * @hime5 extension.save-draft.save-draft-layer
 * @stability experimental
 */
export const saveDraftLayer = SaveDraft.toLayer(
  Effect.context<VaultDb>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* settled({ view }: Readonly<{ view: typeof ViewDefinition.Type }>) {
          yield* Effect.sleep(SETTLE_TIME);
          const updatedAt = yield* Clock.currentTimeMillis;
          yield* saveViews([{ ...view, updatedAt }]);
          return PageMessage.DidWork();
        },
        Effect.orElseSucceed(() =>
          PageMessage.FailedWork({ text: "リストを保存できませんでした" }),
        ),
        Effect.provideContext(context),
      ),
    ),
  ),
);
