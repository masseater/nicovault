import { ContentRequest, ContentResponse } from "@nicovault/schema";
import { Clock, Effect, Option, Schema, pipe } from "effect";

import { callChrome } from "#/chrome/index.ts";
import { VideoGone, fetchLikedAt, fetchVideo, followSave } from "#/niconico/index.ts";

import { hideViews, markPicked, showTrouble, showViews } from "./view-picker.ts";
import type { Picked } from "./view-picker.ts";

/** @hime5 extension.change-video.just-liked */
const JUST_LIKED = 120_000;

export const sent = Effect.fn(function* sent(request: typeof ContentRequest.Type) {
  const message = yield* Schema.encodeEffect(ContentRequest)(request);
  const answer = yield* callChrome((): Promise<unknown> => chrome.runtime.sendMessage(message));
  return yield* Schema.decodeUnknownEffect(ContentResponse)(answer);
});

const save = Effect.fn(function* save(videoId: string, isLiked: boolean) {
  const video = yield* fetchVideo(videoId);
  return yield* sent({ _tag: "UpsertCapturedVideo", video, isLiked });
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
    return sent({ _tag: "RemoveSavedVideo", videoId });
  }
  return save(videoId, false);
};

/** @stability experimental */
export const changeVideo = Effect.fn(function* changeVideo(videoId: string, wasSaved: boolean) {
  const trouble = yield* changed(videoId, wasSaved).pipe(
    Effect.filterOrFail(ContentResponse.guards.Ok),
    Effect.flip,
    Effect.map(troubleOf),
    Effect.option,
  );
  return pipe(
    trouble,
    Option.map((text) => showTrouble(videoId, text)),
    Option.isNone,
  );
});

const offerViews = Effect.fn(function* offerViews(videoId: string) {
  const answer = yield* sent({ _tag: "ListViews", videoId });
  if (ContentResponse.guards.Views(answer)) {
    showViews(videoId, answer.views);
  }
}, Effect.exit);

/** @stability experimental */
export const followChange = Effect.fn(function* followChange(videoId: string, isSaved: boolean) {
  hideViews();
  if (isSaved) {
    yield* offerViews(videoId);
  }
  const trouble = yield* followSave(videoId, isSaved);
  return pipe(
    trouble,
    Option.map((text) => showTrouble(videoId, text)),
  );
});

export const putInView = Effect.fn(function* putInView(picked: Picked) {
  const answer = yield* sent({ _tag: "PutInView", ...picked });
  if (ContentResponse.guards.Ok(answer)) {
    markPicked(picked);
  }
});

export const createView = Effect.fn(function* createView(videoId: string, name: string) {
  const answer = yield* sent({ _tag: "CreateView", name, videoId });
  if (ContentResponse.guards.Views(answer)) {
    showViews(videoId, answer.views);
  }
});

/** @stability experimental */
export const saveLiked = Effect.fn(function* saveLiked(videoId: string) {
  const likedAt = yield* fetchLikedAt(videoId);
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
export const openVault = sent({ _tag: "OpenVaultTab" }).pipe(Effect.asVoid);

/** @hime5 extension.change-video.open-import */
export const openImport = sent({ _tag: "OpenImport" }).pipe(Effect.asVoid);
