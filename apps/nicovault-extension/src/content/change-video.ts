import { Clock, Effect, Option, Schema, pipe } from "effect";

import { MylistFollowing } from "#/mylist-following/index.ts";
import { Niconico, VideoGone } from "#/niconico/index.ts";
import { askViews, tellWorker } from "#/worker-protocol/index.ts";

import { hideViews, markPicked, showTrouble, showViews } from "./view-picker.ts";
import type { Picked } from "./view-picker.ts";

/** @hime5 extension.change-video.just-liked */
const JUST_LIKED = 120_000;

const save = Effect.fn(function* save(videoId: string, isLiked: boolean) {
  const niconico = yield* Niconico;
  const video = yield* niconico.video(videoId);
  yield* tellWorker({ _tag: "UpsertCapturedVideo", video, isLiked });
});

/** @hime5 extension.change-video.unsaved */
const UNSAVED = "NicoVault に反映できませんでした。ページを再読み込みしてやり直してください";

const isGone = Schema.is(VideoGone);

const troubleOf = (error: unknown): string => {
  if (isGone(error)) {
    return "この動画は削除されたか、非公開になっています";
  }
  return UNSAVED;
};

const changed = (videoId: string, wasSaved: boolean): ReturnType<typeof save> => {
  if (wasSaved) {
    return tellWorker({ _tag: "RemoveSavedVideo", videoId });
  }
  return save(videoId, false);
};

/** @stability experimental */
export const changeVideo = Effect.fn(function* changeVideo(videoId: string, wasSaved: boolean) {
  const trouble = yield* changed(videoId, wasSaved).pipe(
    Effect.flip,
    Effect.map(troubleOf),
    Effect.option,
  );
  return pipe(
    trouble,
    Option.map((text) => showTrouble(globalThis.document, videoId, text)),
    Option.isNone,
  );
});

const offerViews = Effect.fn(function* offerViews(videoId: string) {
  const views = yield* askViews({ _tag: "ListViews", videoId });
  showViews(globalThis.document, videoId, views);
}, Effect.exit);

/** @stability experimental */
export const followChange = Effect.fn(function* followChange(videoId: string, isSaved: boolean) {
  const following = yield* MylistFollowing;
  hideViews(globalThis.document);
  if (isSaved) {
    yield* offerViews(videoId);
  }
  const trouble = yield* following.follow(videoId, isSaved);
  return pipe(
    trouble,
    Option.map((text) => showTrouble(globalThis.document, videoId, text)),
  );
});

export const putInView = Effect.fn(function* putInView(picked: Picked) {
  yield* tellWorker({ _tag: "PutInView", ...picked });
  markPicked(globalThis.document, picked);
});

export const createView = Effect.fn(function* createView(videoId: string, name: string) {
  const views = yield* askViews({ _tag: "CreateView", name, videoId });
  showViews(globalThis.document, videoId, views);
});

/** @stability experimental */
export const saveLiked = Effect.fn(function* saveLiked(videoId: string) {
  const niconico = yield* Niconico;
  const likedAt = yield* niconico.likedAt(videoId);
  const now = yield* Clock.currentTimeMillis;
  const isNew = pipe(
    likedAt,
    Option.exists((at) => now - at < JUST_LIKED),
  );
  if (isNew) {
    yield* save(videoId, true);
  }
});

/** @hime5 extension.change-video.open-vault */
export const openVault = tellWorker({ _tag: "OpenVaultTab" });

/** @hime5 extension.change-video.open-import */
export const openImport = tellWorker({ _tag: "OpenImport" });
