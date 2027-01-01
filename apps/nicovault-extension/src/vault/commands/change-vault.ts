import { OverrideRecord, VideoId, ViewDefinition } from "@nicovault/schema";
import {
  addView,
  isFollowingMylist,
  noteMylistChange,
  placeVideos,
  projectSavedIds,
  purgeVideos,
  removeView,
  saveViews,
  undoEdit,
} from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Array as Arr, Clock, Effect, Option, Random, Ref, Schema, pipe } from "effect";
import { Command } from "effect/ui";

import { DraftView, PageMessage } from "#/vault/state/index.ts";

/** @hime5 extension.change-vault.id-radix */
const ID_RADIX = 36;

/** @hime5 extension.change-vault.last */
const LAST = 1;

/** @hime5 extension.change-vault.one-by-one */
const ONE_BY_ONE = { concurrency: 1, discard: true } as const;

/** @hime5 extension.change-vault.vault-change */
export const VaultChange = Schema.TaggedUnion({
  Project: {},
  CreateView: {
    view: DraftView,
    videoIds: Schema.Array(VideoId),
    opens: Schema.Boolean,
    text: Schema.String,
  },
  SaveViews: { views: Schema.Array(ViewDefinition) },
  RemoveView: { viewId: Schema.String, text: Schema.String },
  PurgeVideos: { videoIds: Schema.Array(VideoId), text: Schema.String },
  PlaceVideos: {
    viewId: Schema.String,
    videoIds: Schema.Array(VideoId),
    decision: Schema.Union([OverrideRecord.fields.decision, Schema.Literal("none")]),
    text: Schema.String,
  },
  Undo: {},
});

/** @stability experimental */
export class ChangeVault extends Command.Service<ChangeVault>()("nicovault/ChangeVault", {
  args: { change: VaultChange },
  success: PageMessage,
  mode: "queue",
}) {}

type Undo = Parameters<typeof undoEdit>[0];

/** @hime5 extension.change-vault.undos */
type Undos = Ref.Ref<readonly Undo[]>;

const kept = Effect.fn(function* kept(undos: Undos, undo: Undo, text: string) {
  yield* Ref.update(undos, Arr.append(undo));
  return PageMessage.Changed({ text, stays: false });
});

const noteMylist = Effect.fn(function* noteMylist(videoIds: readonly string[], isSaved: boolean) {
  const isFollowing = yield* isFollowingMylist;
  if (isFollowing) {
    yield* Effect.forEach(videoIds, (videoId) => noteMylistChange(videoId, isSaved), ONE_BY_ONE);
  }
});

const createView = Effect.fn(function* createView(
  undos: Undos,
  { opens, text, videoIds, view }: typeof VaultChange.cases.CreateView.Type,
) {
  const updatedAt = yield* Clock.currentTimeMillis;
  const random = yield* Random.nextInt;
  const viewId = `view-${updatedAt.toString(ID_RADIX)}-${Math.abs(random).toString(ID_RADIX)}`;
  const made = { ...view, viewId, updatedAt };
  const undo = yield* addView(made, videoIds);
  if (opens) {
    return PageMessage.CreatedView({ view: made });
  }
  return yield* kept(undos, undo, text);
});

const purge = Effect.fn(function* purge(
  undos: Undos,
  { text, videoIds }: typeof VaultChange.cases.PurgeVideos.Type,
) {
  const undo = yield* purgeVideos(videoIds);
  yield* noteMylist(videoIds, false);
  yield* kept(undos, undo, text);
  return PageMessage.Changed({ text, stays: true });
});

const takeBack = Effect.fn(function* takeBack(undos: Undos) {
  const known = yield* Ref.get(undos);
  const last = Arr.last(known);
  yield* Ref.set(undos, pipe(known, Arr.dropRight(LAST)));
  if (Option.isNone(last)) {
    return PageMessage.DidWork();
  }
  const returned = yield* undoEdit(last.value);
  yield* noteMylist(returned, true);
  return PageMessage.Undone();
});

const applied = Effect.fn(function* applied(undos: Undos, change: typeof VaultChange.Type) {
  return yield* VaultChange.match(change, {
    Project: () => projectSavedIds().pipe(Effect.as(PageMessage.DidWork())),
    SaveViews: ({ views }) => saveViews(views).pipe(Effect.as(PageMessage.DidWork())),
    CreateView: (wanted) => createView(undos, wanted),
    RemoveView: ({ text, viewId }) =>
      removeView(viewId).pipe(Effect.flatMap((undo) => kept(undos, undo, text))),
    PurgeVideos: (wanted) => purge(undos, wanted),
    PlaceVideos: ({ text, ...placing }) =>
      placeVideos(placing).pipe(Effect.flatMap((undo) => kept(undos, undo, text))),
    Undo: () => takeBack(undos),
  });
});

/**
 * @hime5 extension.change-vault.change-vault-layer
 * @stability experimental
 */
export const changeVaultLayer = ChangeVault.toLayer(
  Effect.gen(function* changing() {
    const context = yield* Effect.context<VaultDb | ExtensionArea>();
    const undos: Undos = yield* Ref.make<readonly Undo[]>([]);
    return ({ change }): Effect.Effect<typeof PageMessage.Type> =>
      applied(undos, change).pipe(
        Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "保存できませんでした" })),
        Effect.provideContext(context),
      );
  }),
);
