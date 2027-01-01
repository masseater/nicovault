import { OverrideRecord, VideoId, ViewDefinition } from "@nicovault/schema";
import {
  noteMylistChange,
  projectSavedIds,
  purgeVideo,
  removeOverride,
  removeView,
  saveOverride,
  saveViews,
} from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Clock, Effect, Random, Schema } from "effect";
import { Command } from "effect/ui";

import { DraftView, PageMessage } from "#/vault/state/index.ts";

/** @hime5 extension.change-vault.id-radix */
const ID_RADIX = 36;

/** @hime5 extension.change-vault.vault-change */
export const VaultChange = Schema.TaggedUnion({
  Project: {},
  CreateView: { view: DraftView, videoIds: Schema.Array(VideoId) },
  SaveViews: { views: Schema.Array(ViewDefinition) },
  RemoveView: { viewId: Schema.String },
  PurgeVideo: { videoId: Schema.String },
  Decide: {
    viewId: Schema.String,
    videoId: OverrideRecord.fields.videoId,
    decision: OverrideRecord.fields.decision,
  },
  Undecide: { viewId: Schema.String, videoId: OverrideRecord.fields.videoId },
});

/** @stability experimental */
export class ChangeVault extends Command.Service<ChangeVault>()("nicovault/ChangeVault", {
  args: { change: VaultChange },
  success: PageMessage,
  mode: "queue",
}) {}

const createView = Effect.fn(function* createView(
  view: typeof ViewDefinition.Type,
  videoIds: readonly string[],
) {
  const updatedAt = yield* Clock.currentTimeMillis;
  const random = yield* Random.nextInt;
  const viewId = `view-${updatedAt.toString(ID_RADIX)}-${Math.abs(random).toString(ID_RADIX)}`;
  yield* saveViews([{ ...view, viewId, updatedAt }]);
  yield* Effect.forEach(
    videoIds,
    (videoId) => saveOverride({ viewId, videoId, decision: "pin", updatedAt }),
    { concurrency: 1, discard: true },
  );
  return PageMessage.CreatedView({ viewId });
});

const applied = Effect.fn(function* applied(change: typeof VaultChange.Type) {
  const updatedAt = yield* Clock.currentTimeMillis;
  return yield* VaultChange.match(change, {
    Project: () => projectSavedIds(),
    CreateView: ({ videoIds, view }) => createView(view, videoIds),
    SaveViews: ({ views }) => saveViews(views),
    RemoveView: ({ viewId }) => removeView(viewId),
    PurgeVideo: ({ videoId }) =>
      purgeVideo(videoId).pipe(Effect.andThen(noteMylistChange(videoId, false))),
    Decide: ({ decision, videoId, viewId }) =>
      saveOverride({ viewId, videoId, decision, updatedAt }),
    Undecide: ({ videoId, viewId }) => removeOverride({ viewId, videoId }),
  });
});

/**
 * @hime5 extension.change-vault.change-vault-layer
 * @stability experimental
 */
export const changeVaultLayer = ChangeVault.toLayer(
  Effect.context<VaultDb | ExtensionArea>().pipe(
    Effect.map(
      (context) =>
        ({ change }): Effect.Effect<typeof PageMessage.Type> =>
          applied(change).pipe(
            Effect.map((message) => message ?? PageMessage.DidWork()),
            Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "保存できませんでした" })),
            Effect.provideContext(context),
          ),
    ),
  ),
);
