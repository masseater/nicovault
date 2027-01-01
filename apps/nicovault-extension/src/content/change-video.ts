import { ContentRequest, ContentResponse } from "@nicovault/schema";
import { Clock, Effect, Option, Schema, pipe } from "effect";
import type { HttpClient } from "effect/http";

import { callChrome } from "#/chrome/index.ts";
import { fetchLikedAt, fetchVideo, followSave } from "#/niconico/index.ts";

import { markPicked, showTrouble, showViews } from "./view-picker.ts";
import type { Picked } from "./view-picker.ts";

/** @hime5 extension.change-video.just-liked */
const JUST_LIKED = 120_000;

const sent = Effect.fn(function* sent(request: typeof ContentRequest.Type) {
  const message = yield* Schema.encodeEffect(ContentRequest)(request);
  const answer = yield* callChrome((): Promise<unknown> => chrome.runtime.sendMessage(message));
  return yield* Schema.decodeUnknownEffect(ContentResponse)(answer);
});

const save = Effect.fn(function* save(videoId: string) {
  const video = yield* fetchVideo(videoId);
  return yield* sent({ _tag: "UpsertCapturedVideo", video });
});

/** @stability experimental */
export const changeVideo = (
  videoId: string,
  wasSaved: boolean,
): Effect.Effect<boolean, never, HttpClient.HttpClient> => {
  const change = pipe(
    Option.some(sent({ _tag: "RemoveSavedVideo", videoId })),
    Option.filter(() => wasSaved),
    Option.getOrElse(() => save(videoId)),
  );
  return change.pipe(
    Effect.map(ContentResponse.guards.Ok),
    Effect.orElseSucceed(() => false),
  );
};

const offerViews = Effect.fn(function* offerViews(videoId: string) {
  const answer = yield* sent({ _tag: "ListViews", videoId });
  if (ContentResponse.guards.Views(answer)) {
    showViews(videoId, answer.views);
  }
}, Effect.exit);

/** @stability experimental */
export const followChange = Effect.fn(function* followChange(videoId: string, isSaved: boolean) {
  if (isSaved) {
    yield* offerViews(videoId);
  }
  const trouble = yield* followSave(videoId, isSaved);
  return pipe(
    trouble,
    Option.map((code) =>
      showTrouble(videoId, `ニコニコのマイリストは変更できませんでした: ${code}`),
    ),
  );
});

export const putInView = Effect.fn(function* putInView(picked: Picked) {
  const answer = yield* sent({ _tag: "PutInView", ...picked });
  if (ContentResponse.guards.Ok(answer)) {
    markPicked(picked);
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
    yield* save(videoId);
  }
});

/** @hime5 extension.change-video.open-vault */
export const openVault = sent({ _tag: "OpenVaultTab" }).pipe(Effect.asVoid);

/** @hime5 extension.change-video.open-import */
export const openImport = sent({ _tag: "OpenImport" }).pipe(Effect.asVoid);
