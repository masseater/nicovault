import { mergeVideo } from "@nicovault/core";
import {
  OverrideRecord,
  PredicateSpec,
  VaultBackup,
  VerdictRecord,
  VideoRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Option, Schema, String as Str, pipe } from "effect";

import { exclusively } from "./exclusively.ts";
import { writeSavedIds } from "./saved-ids.ts";
import { announce } from "./sync-channel.ts";
import { OVERRIDES, PREDICATES, VERDICTS, VIDEOS, VIEWS, VaultDb } from "./vault-db.ts";
import type { Change, StoreName } from "./vault-db.ts";

/** @hime5 storage.write-coordinator.write-lock */
const WRITE_LOCK = "nicovault-write";

const locked = exclusively(WRITE_LOCK);

export const puts = (store: typeof StoreName.Type, values: readonly unknown[]): readonly Change[] =>
  pipe(
    values,
    Arr.map((value) => ({ _tag: "Put", store, value }) as const),
  );

export const deletes = (
  store: typeof StoreName.Type,
  keys: readonly IDBValidKey[],
): readonly Change[] =>
  pipe(
    keys,
    Arr.map((key) => ({ _tag: "Delete", store, key }) as const),
  );

export const commit = Effect.fn(function* commit(changes: readonly Change[]) {
  const database = yield* VaultDb;
  yield* database.commit(changes);
  yield* pipe(
    changes,
    Arr.map(({ store }) => store),
    Arr.dedupe,
    announce,
  );
});

const project = Effect.fn(function* project() {
  const database = yield* VaultDb;
  const keys = yield* database.keys(VIDEOS);
  yield* pipe(keys, Arr.filter(Str.isString), writeSavedIds);
});

export const projectSavedIds = Effect.fn(function* projectSavedIds() {
  yield* project();
}, locked);

const mergedWithStored = Effect.fn(function* mergedWithStored(found: typeof VideoRecord.Type) {
  const database = yield* VaultDb;
  const stored = yield* database.row(VIDEOS, found.videoId);
  return pipe(
    stored,
    Option.flatMap(Schema.decodeUnknownOption(VideoRecord)),
    Option.match({ onNone: () => found, onSome: (known) => mergeVideo(known, found) }),
  );
});

export const upsertVideos = Effect.fn(function* upsertVideos(
  videos: readonly (typeof VideoRecord.Type)[],
) {
  const merged = yield* Effect.forEach(videos, mergedWithStored, { concurrency: 1 });
  yield* commit(puts(VIDEOS, merged));
  yield* project();
}, locked);

export const removeVideo = Effect.fn(function* removeVideo(videoId: string) {
  yield* commit(deletes(VIDEOS, [videoId]));
  yield* project();
}, locked);

export const markGone = Effect.fn(function* markGone(videoId: string) {
  const database = yield* VaultDb;
  const stored = yield* database.row(VIDEOS, videoId);
  const updatedAt = yield* Clock.currentTimeMillis;
  const gone = pipe(
    stored,
    Option.flatMap(Schema.decodeUnknownOption(VideoRecord)),
    Option.map((known) => ({ ...known, updatedAt, isDeletedOnRemote: true })),
    Option.toArray,
  );
  yield* commit(puts(VIDEOS, gone));
}, locked);

export const refreshVideos = Effect.fn(function* refreshVideos(
  videos: readonly (typeof VideoRecord.Type)[],
) {
  const database = yield* VaultDb;
  const keys = yield* database.keys(VIDEOS);
  const saved = new Set(keys);
  const known = pipe(
    videos,
    Arr.filter(({ videoId }) => saved.has(videoId)),
  );
  const merged = yield* Effect.forEach(known, mergedWithStored, { concurrency: 1 });
  yield* commit(puts(VIDEOS, merged));
}, locked);

const isOfVideo =
  (videoId: string) =>
  (key: IDBValidKey): boolean =>
    Arr.isArray(key) && pipe(key, Arr.contains<IDBValidKey>(videoId));

export const purgeVideo = Effect.fn(function* purgeVideo(videoId: string) {
  const database = yield* VaultDb;
  const verdicts = yield* database.keysIn({ store: VERDICTS, name: "by_videoId", key: videoId });
  const overrides = yield* database.keys(OVERRIDES);
  const ofVideo = pipe(overrides, Arr.filter(isOfVideo(videoId)));
  yield* commit([
    ...deletes(VIDEOS, [videoId]),
    ...deletes(VERDICTS, verdicts),
    ...deletes(OVERRIDES, ofVideo),
  ]);
  yield* project();
}, locked);

const fresher = Effect.fn(function* fresher<Row>({
  keyOf,
  rows,
  schema,
  store,
  timeOf,
}: Readonly<{
  rows: readonly Row[];
  store: typeof StoreName.Type;
  schema: Schema.Codec<Row>;
  keyOf: (row: Row) => IDBValidKey;
  timeOf: (row: Row) => number;
}>) {
  const database = yield* VaultDb;
  const decode = Schema.decodeUnknownOption(schema);
  const kept = yield* Effect.filter(
    rows,
    (row) =>
      database
        .row(store, keyOf(row))
        .pipe(
          Effect.map(Option.flatMap(decode)),
          Effect.map(
            Option.match({ onNone: () => true, onSome: (known) => timeOf(known) < timeOf(row) }),
          ),
        ),
    { concurrency: 1 },
  );
  return puts(store, kept);
});

const restoredVideo = Effect.fn(function* restoredVideo(saved: typeof VideoRecord.Type) {
  const database = yield* VaultDb;
  const stored = yield* database.row(VIDEOS, saved.videoId);
  return pipe(
    stored,
    Option.flatMap(Schema.decodeUnknownOption(VideoRecord)),
    Option.match({
      onNone: () => saved,
      onSome: (known) => {
        const savedAt = Math.min(known.savedAt, saved.savedAt);
        if (known.updatedAt >= saved.updatedAt) {
          return { ...known, savedAt };
        }
        return { ...saved, savedAt };
      },
    }),
  );
});

export const restoreBackup = Effect.fn(function* restoreBackup(text: string) {
  const backup = yield* Schema.decodeEffect(Schema.fromJsonString(VaultBackup))(text);
  const videos = yield* Effect.forEach(backup.videos, restoredVideo, { concurrency: 1 });
  const views = yield* fresher({
    rows: backup.views,
    store: VIEWS,
    schema: ViewDefinition,
    keyOf: ({ viewId }) => viewId,
    timeOf: ({ updatedAt }) => updatedAt,
  });
  const verdicts = yield* fresher({
    rows: backup.verdicts,
    store: VERDICTS,
    schema: VerdictRecord,
    keyOf: ({ predicateHash, videoId }) => [videoId, predicateHash],
    timeOf: ({ evaluatedAt }) => evaluatedAt,
  });
  const overrides = yield* fresher({
    rows: backup.overrides,
    store: OVERRIDES,
    schema: OverrideRecord,
    keyOf: ({ videoId, viewId }) => [viewId, videoId],
    timeOf: ({ updatedAt }) => updatedAt,
  });
  const predicates = yield* fresher({
    rows: backup.predicates,
    store: PREDICATES,
    schema: PredicateSpec,
    keyOf: ({ predicateHash }) => predicateHash,
    timeOf: ({ createdAt }) => createdAt,
  });
  yield* commit([...puts(VIDEOS, videos), ...predicates, ...views, ...verdicts, ...overrides]);
  yield* project();
  return videos.length;
}, locked);
