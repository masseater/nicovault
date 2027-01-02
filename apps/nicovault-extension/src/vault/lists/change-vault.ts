import { OverrideRecord, VideoId, ViewDefinition } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { Array as Arr, Effect, Option, Ref, Schema, pipe } from "effect";
import { Command } from "effect/ui";

import { MylistFollowing } from "#/mylist-following/index.ts";
import { DraftView, PageMessage } from "#/vault/session/index.ts";

/** @hime5 extension.change-vault.last */
const LAST = 1;

/** @hime5 extension.change-vault.vault-change */
export const VaultChange = Schema.TaggedUnion({
  CreateView: {
    view: DraftView,
    videoIds: Schema.Array(VideoId),
    opens: Schema.Boolean,
    text: Schema.String,
  },
  SaveViews: { views: Schema.Array(ViewDefinition), text: Schema.String },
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

/** @hime5 nicovault-extension.vault.lists.change-vault.undo */
type Undo = Effect.Success<ReturnType<Vault["Service"]["lists"]["place"]>>;

/** @hime5 extension.change-vault.undos */
type Undos = Ref.Ref<readonly Undo[]>;

const kept = Effect.fn(function* kept(undos: Undos, undo: Undo, text: string) {
  yield* Ref.update(undos, Arr.append(undo));
  return PageMessage.Changed({ text, stays: false });
});

const createView = Effect.fn(function* createView(
  undos: Undos,
  { opens, text, videoIds, view }: typeof VaultChange.cases.CreateView.Type,
) {
  const { lists } = yield* Vault;
  const made = yield* lists.add(view, videoIds);
  if (opens) {
    return PageMessage.CreatedView({ view: made.view });
  }
  return yield* kept(undos, made.undo, text);
});

const purge = Effect.fn(function* purge(
  undos: Undos,
  { text, videoIds }: typeof VaultChange.cases.PurgeVideos.Type,
) {
  const { videos } = yield* Vault;
  const { followLater } = yield* MylistFollowing;
  const undo = yield* videos.purge(videoIds);
  yield* followLater(videoIds, false);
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
  const { followLater } = yield* MylistFollowing;
  const returned = yield* last.value;
  yield* followLater(returned, true);
  return PageMessage.Undone();
});

const applied = Effect.fn(function* applied(undos: Undos, change: typeof VaultChange.Type) {
  const { lists } = yield* Vault;
  return yield* VaultChange.match(change, {
    SaveViews: ({ text, views }) =>
      lists.save(views).pipe(Effect.flatMap((undo) => kept(undos, undo, text))),
    CreateView: (wanted) => createView(undos, wanted),
    RemoveView: ({ text, viewId }) =>
      lists.remove(viewId).pipe(Effect.flatMap((undo) => kept(undos, undo, text))),
    PurgeVideos: (wanted) => purge(undos, wanted),
    PlaceVideos: ({ text, ...placing }) =>
      lists.place(placing).pipe(Effect.flatMap((undo) => kept(undos, undo, text))),
    Undo: () => takeBack(undos),
  });
});

/**
 * @hime5 extension.change-vault.change-vault-layer
 * @stability experimental
 */
export const changeVaultLayer = ChangeVault.toLayer(
  Effect.gen(function* changing() {
    const context = yield* Effect.context<Vault | MylistFollowing>();
    const undos: Undos = yield* Ref.make<readonly Undo[]>([]);
    return ({ change }): Effect.Effect<typeof PageMessage.Type> =>
      applied(undos, change).pipe(
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "保存できませんでした" })),
        Effect.provideContext(context),
      );
  }),
);
