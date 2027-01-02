import { VaultBackup } from "@nicovault/schema";
import type { VideoRecord } from "@nicovault/schema";
import { Clock, Effect, Option, Schema, pipe } from "effect";

import { VaultDb } from "#/vault-db/index.ts";
import type { Rows } from "#/vault-db/index.ts";

import { readPlays, restorePlays } from "./plays.ts";
import { projectWhileLocked } from "./project-saved-ids.ts";
import { readSnapshot } from "./snapshot.ts";
import type { Settings } from "./vault.ts";
import { inWriteLock } from "./write-lock.ts";

/** @hime5 storage.backup.format */
const FORMAT = 1;

/** @hime5 storage.backup.backup-json */
const BackupJson = Schema.fromJsonString(VaultBackup);

export const exportBackup = Effect.fn(function* exportBackup(settings: Settings) {
  const exportedAt = yield* Clock.currentTimeMillis;
  const rows = yield* readSnapshot();
  const plays = yield* readPlays;
  return yield* Schema.encodeEffect(BackupJson)({
    ...rows,
    ...settings,
    plays,
    formatVersion: FORMAT,
    exportedAt,
  });
});

const fresher = Effect.fn(function* fresher<Row>(
  table: Rows<Row>,
  timeOf: (row: Row) => number,
  rows: readonly Row[],
) {
  const kept = yield* Effect.filter(
    rows,
    (row) =>
      table
        .rowLike(row)
        .pipe(
          Effect.map(
            Option.match({ onNone: () => true, onSome: (known) => timeOf(known) < timeOf(row) }),
          ),
        ),
    { concurrency: 1 },
  );
  return table.puts(kept);
});

const restoredVideo = Effect.fn(function* restoredVideo(saved: typeof VideoRecord.Type) {
  const { videos } = yield* VaultDb;
  const stored = yield* videos.row(saved.videoId);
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

const restoreRows = Effect.fn(function* restoreRows(backup: typeof VaultBackup.Type) {
  const database = yield* VaultDb;
  const videos = yield* Effect.forEach(backup.videos, restoredVideo, { concurrency: 1 });
  const views = yield* fresher(database.views, ({ updatedAt }) => updatedAt, backup.views);
  const verdicts = yield* fresher(
    database.verdicts,
    ({ evaluatedAt }) => evaluatedAt,
    backup.verdicts,
  );
  const overrides = yield* fresher(
    database.overrides,
    ({ updatedAt }) => updatedAt,
    backup.overrides,
  );
  const predicates = yield* fresher(
    database.predicates,
    ({ createdAt }) => createdAt,
    backup.predicates,
  );
  yield* database.commit([
    ...database.videos.puts(videos),
    ...predicates,
    ...views,
    ...verdicts,
    ...overrides,
  ]);
  yield* projectWhileLocked();
  return videos.length;
}, inWriteLock);

export const restoreBackup = Effect.fn(function* restoreBackup(text: string) {
  const backup = yield* Schema.decodeEffect(BackupJson)(text);
  const { followsMylist, plays = {} } = backup;
  const count = yield* restoreRows(backup);
  yield* restorePlays(plays);
  return { count, settings: { followsMylist } };
});
