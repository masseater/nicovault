import { VaultBackup } from "@nicovault/schema";
import type { VideoRecord } from "@nicovault/schema";
import { Clock, Effect, Option, Schema, pipe } from "effect";

import {
  OVERRIDES,
  PREDICATES,
  VERDICTS,
  VIDEOS,
  VIEWS,
  commit,
  puts,
  rowOf,
} from "#/vault-db/index.ts";
import type { Table } from "#/vault-db/index.ts";

import { projectWhileLocked } from "./project-saved-ids.ts";
import { readSnapshot } from "./snapshot.ts";
import { inWriteLock } from "./write-lock.ts";

/** @hime5 storage.backup.format */
const FORMAT = 1;

/** @hime5 storage.backup.backup-json */
const BackupJson = Schema.fromJsonString(VaultBackup);

export const exportBackup = Effect.fn(function* exportBackup() {
  const exportedAt = yield* Clock.currentTimeMillis;
  const rows = yield* readSnapshot;
  return yield* Schema.encodeEffect(BackupJson)({ ...rows, formatVersion: FORMAT, exportedAt });
});

const fresher = Effect.fn(function* fresher<Row>(
  table: Table<Row>,
  timeOf: (row: Row) => number,
  rows: readonly Row[],
) {
  const kept = yield* Effect.filter(
    rows,
    (row) =>
      rowOf(table, table.keyOf(row)).pipe(
        Effect.map(
          Option.match({ onNone: () => true, onSome: (known) => timeOf(known) < timeOf(row) }),
        ),
      ),
    { concurrency: 1 },
  );
  return puts(table, kept);
});

const restoredVideo = Effect.fn(function* restoredVideo(saved: typeof VideoRecord.Type) {
  const stored = yield* rowOf(VIDEOS, saved.videoId);
  return pipe(
    stored,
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
  const backup = yield* Schema.decodeEffect(BackupJson)(text);
  const videos = yield* Effect.forEach(backup.videos, restoredVideo, { concurrency: 1 });
  const views = yield* fresher(VIEWS, ({ updatedAt }) => updatedAt, backup.views);
  const verdicts = yield* fresher(VERDICTS, ({ evaluatedAt }) => evaluatedAt, backup.verdicts);
  const overrides = yield* fresher(OVERRIDES, ({ updatedAt }) => updatedAt, backup.overrides);
  const predicates = yield* fresher(PREDICATES, ({ createdAt }) => createdAt, backup.predicates);
  yield* commit([...puts(VIDEOS, videos), ...predicates, ...views, ...verdicts, ...overrides]);
  yield* projectWhileLocked();
  return videos.length;
}, inWriteLock);
