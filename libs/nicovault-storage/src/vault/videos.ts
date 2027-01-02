import type { VideoRecord } from "@nicovault/schema";
import { lacksDetails, mergeVideo } from "@nicovault/sorting";
import { Array as Arr, Clock, Effect, Option, pipe } from "effect";

import { VIDEOS, VaultDb, commit, deletes, puts, readableRowsOf, rowOf } from "#/vault-db/index.ts";

import { projectWhileLocked } from "./project-saved-ids.ts";
import { inWriteLock } from "./write-lock.ts";

type Video = typeof VideoRecord.Type;

const mergedWithStored = Effect.fn(function* mergedWithStored(found: Video) {
  const stored = yield* rowOf(VIDEOS, found.videoId);
  return pipe(
    stored,
    Option.match({ onNone: () => found, onSome: (known) => mergeVideo(known, found) }),
  );
});

export const upsertVideos = Effect.fn(function* upsertVideos(videos: readonly Video[]) {
  const merged = yield* Effect.forEach(videos, mergedWithStored, { concurrency: 1 });
  yield* commit(puts(VIDEOS, merged));
  yield* projectWhileLocked();
}, inWriteLock);

export const refreshVideos = Effect.fn(function* refreshVideos(videos: readonly Video[]) {
  const database = yield* VaultDb;
  const keys = yield* database.keys(VIDEOS.store);
  const saved = new Set(keys);
  const known = pipe(
    videos,
    Arr.filter(({ videoId }) => saved.has(videoId)),
  );
  const merged = yield* Effect.forEach(known, mergedWithStored, { concurrency: 1 });
  yield* commit(puts(VIDEOS, merged));
}, inWriteLock);

const goneNow = Effect.fn(function* goneNow(videoId: string) {
  const stored = yield* rowOf(VIDEOS, videoId);
  const updatedAt = yield* Clock.currentTimeMillis;
  return pipe(
    stored,
    Option.map((known) => ({ ...known, updatedAt, isDeletedOnRemote: true })),
    Option.toArray,
  );
});

export const markGone = Effect.fn(function* markGone(videoIds: readonly string[]) {
  const gone = yield* Effect.forEach(videoIds, goneNow, { concurrency: 1 });
  yield* commit(puts(VIDEOS, Arr.flatten(gone)));
}, inWriteLock);

export const removeVideo = Effect.fn(function* removeVideo(videoId: string) {
  yield* commit(deletes(VIDEOS, [videoId]));
  yield* projectWhileLocked();
}, inWriteLock);

export const titleOf = Effect.fn(function* titleOf(videoId: string) {
  const stored = yield* rowOf(VIDEOS, videoId);
  return pipe(stored, Option.match({ onNone: () => "", onSome: ({ title }) => title }));
});

/** @hime5 storage.videos.videos-lacking-details */
export const videosLackingDetails = readableRowsOf(VIDEOS).pipe(
  Effect.map(Arr.filter(lacksDetails)),
  Effect.map(Arr.map(({ videoId }) => videoId)),
);
