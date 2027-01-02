import type { VideoRecord } from "@nicovault/schema";
import { lacksDetails } from "@nicovault/sorting";
import { Array as Arr, Clock, Effect, Option, pipe } from "effect";

import { projectWhileLocked } from "#/vault/project-saved-ids.ts";
import { VaultDb } from "#/vault/vault-db/index.ts";
import { inWriteLock } from "#/vault/write-lock.ts";

import { mergeVideo } from "./merge-video.ts";

type Video = typeof VideoRecord.Type;

const mergedWithStored = Effect.fn(function* mergedWithStored(found: Video) {
  const { videos } = yield* VaultDb;
  const stored = yield* videos.row(found.videoId);
  return pipe(
    stored,
    Option.match({ onNone: () => found, onSome: (known) => mergeVideo(known, found) }),
  );
});

export const upsertVideos = Effect.fn(function* upsertVideos(found: readonly Video[]) {
  const { commit, videos } = yield* VaultDb;
  const merged = yield* Effect.forEach(found, mergedWithStored, { concurrency: 1 });
  yield* commit(videos.puts(merged));
  yield* projectWhileLocked();
}, inWriteLock);

export const refreshVideos = Effect.fn(function* refreshVideos(found: readonly Video[]) {
  const { commit, videos } = yield* VaultDb;
  const keys = yield* videos.keys;
  const saved = new Set(keys);
  const known = pipe(
    found,
    Arr.filter(({ videoId }) => saved.has(videoId)),
  );
  const merged = yield* Effect.forEach(known, mergedWithStored, { concurrency: 1 });
  yield* commit(videos.puts(merged));
}, inWriteLock);

const goneNow = Effect.fn(function* goneNow(videoId: string) {
  const { videos } = yield* VaultDb;
  const stored = yield* videos.row(videoId);
  const updatedAt = yield* Clock.currentTimeMillis;
  return pipe(
    stored,
    Option.map((known) => ({ ...known, updatedAt, isDeletedOnRemote: true })),
    Option.toArray,
  );
});

export const markGone = Effect.fn(function* markGone(videoIds: readonly string[]) {
  const { commit, videos } = yield* VaultDb;
  const gone = yield* Effect.forEach(videoIds, goneNow, { concurrency: 1 });
  yield* commit(videos.puts(Arr.flatten(gone)));
}, inWriteLock);

export const removeVideo = Effect.fn(function* removeVideo(videoId: string) {
  const { commit, videos } = yield* VaultDb;
  yield* commit(videos.deletes([videoId]));
  yield* projectWhileLocked();
}, inWriteLock);

export const titleOf = Effect.fn(function* titleOf(videoId: string) {
  const { videos } = yield* VaultDb;
  const stored = yield* videos.row(videoId);
  return pipe(stored, Option.match({ onNone: () => "", onSome: ({ title }) => title }));
});

export const videosLackingDetails = Effect.fn(function* videosLackingDetails() {
  const { videos } = yield* VaultDb;
  const stored = yield* videos.readable;
  return pipe(
    stored,
    Arr.filter(lacksDetails),
    Arr.map(({ videoId }) => videoId),
  );
});
