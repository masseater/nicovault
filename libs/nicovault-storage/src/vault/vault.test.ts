import { layer } from "@effect/vitest";
import {
  hashOf,
  samplePredicate,
  sampleVideo,
  sampleView,
  verdictsOf,
} from "@nicovault/sorting/samples";
import { Array as Arr, Effect, Scheduler, Schema, Stream, pipe } from "effect";
import { expect } from "vite-plus/test";

import { watchSavedIds } from "#/saved-ids/index.ts";

import { freshVault } from "./fresh-vault.fixture.ts";
import { Vault } from "./index.ts";
import { VaultDb } from "./vault-db/index.ts";

/** @hime5 storage.vault-test.once */
const ONCE = 1;

/** @hime5 storage.vault-test.first-saved-ids */
const firstSavedIds = watchSavedIds.pipe(
  Stream.unwrap,
  Stream.runHead,
  Effect.flatMap(Effect.fromOption),
  Effect.map((ids) => [...ids]),
);

/** @hime5 storage.vault-test.first-snapshot */
const firstSnapshot = Vault.pipe(
  Effect.map(({ snapshots }) => snapshots),
  Stream.unwrap,
  Stream.runHead,
  Effect.flatMap(Effect.fromOption),
);

/** @hime5 storage.vault-test.counts */
const counts = firstSnapshot.pipe(
  Effect.map(({ overrides, predicates, verdicts, videos, views }) => ({
    videos: videos.length,
    predicates: predicates.length,
    views: views.length,
    verdicts: verdicts.length,
    overrides: overrides.length,
  })),
);

/** @hime5 storage.vault-test.filled */
const filled = Effect.gen(function* filled() {
  const vault = yield* Vault;
  yield* vault.videos.save([sampleVideo(), sampleVideo({ videoId: "so10" })]);
  yield* vault.judgments.savePredicate(samplePredicate());
  yield* vault.lists.save([sampleView()]).pipe(Effect.asVoid);
  yield* vault.judgments.saveVerdicts(
    verdictsOf("sm9", { [hashOf("a")]: { type: "noul", noul: 0.9 } }),
  );
  yield* vault.lists
    .place({ viewId: "view", videoIds: ["sm9"], decision: "pin" })
    .pipe(Effect.asVoid);
});

/** @hime5 storage.vault-test.emptied */
const emptied = Effect.callback<string>((resume) => {
  const request = globalThis.indexedDB.deleteDatabase("nicovault");
  request.addEventListener("success", () => {
    resume(Effect.succeed(request.readyState));
  });
});

layer(freshVault, { buildPerTest: true })("a vault in daily use", (it) => {
  it.effect("keeps a video that is gone with its tags and its place in a view", () =>
    Effect.gen(function* gone() {
      const vault = yield* Vault;
      yield* filled;
      yield* vault.videos.markGone(["sm9"]);
      const { overrides, videos } = yield* firstSnapshot;
      const [video] = videos;

      expect(video).toMatchObject({ isDeletedOnRemote: true, tags: sampleVideo().tags });
      expect(overrides).toHaveLength(ONCE);
    }),
  );

  it.effect("refreshes what is saved without adding what is not", () =>
    Effect.gen(function* refreshed() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo()]);
      yield* vault.videos.refresh([
        sampleVideo({ title: "改題", updatedAt: 5 }),
        sampleVideo({ videoId: "sm99" }),
      ]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ title: "改題", updatedAt: 5 })]);
    }),
  );

  it.effect("skips a row of another version instead of failing as a whole", () =>
    Effect.gen(function* skipped() {
      const vault = yield* Vault;
      const database = yield* VaultDb;
      yield* vault.videos.save([sampleVideo()]);
      yield* database.commit([
        { _tag: "Put", store: "videos", key: "sm10", value: { videoId: "sm10" } },
      ]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo()]);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("a vault that is interrupted", (it) => {
  it.effect("opens the database again after the browser wiped it", () =>
    Effect.gen(function* wiped() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo()]);
      yield* emptied;
      yield* vault.videos.save([sampleVideo({ videoId: "sm10" })]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ videoId: "sm10" })]);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("vault rows", (it) => {
  it.effect("keep the first savedAt when a video is saved again", () =>
    Effect.gen(function* again() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo({ savedAt: 1 })]);
      yield* vault.videos.save([sampleVideo({ savedAt: 5, updatedAt: 5, title: "new" })]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ savedAt: 1, updatedAt: 5, title: "new" })]);
    }),
  );

  it.effect("keep the verdicts of a removed video and drop those of a purged one", () =>
    Effect.gen(function* dropped() {
      const vault = yield* Vault;
      yield* filled;
      yield* vault.videos.remove("sm9");
      const removed = yield* counts;
      yield* vault.videos.purge(["sm9"]).pipe(Effect.asVoid);
      const purged = yield* counts;

      expect(removed).toMatchObject({ videos: 1, verdicts: 1, overrides: 1 });
      expect(purged).toMatchObject({ videos: 1, verdicts: 0, overrides: 0 });
    }),
  );

  it.effect("leave with the view or the predicate they belong to", () =>
    Effect.gen(function* dropped() {
      const vault = yield* Vault;
      yield* filled;
      yield* vault.lists.remove("view").pipe(Effect.asVoid);
      yield* vault.judgments.removePredicate(hashOf("a"));
      const left = yield* counts;

      expect(left).toStrictEqual({
        videos: 2,
        predicates: 0,
        views: 0,
        verdicts: 0,
        overrides: 0,
      });
    }),
  );
});

layer(freshVault, { buildPerTest: true })("an edit", (it) => {
  it.effect("is taken back with every row it touched", () =>
    Effect.gen(function* takenBack() {
      const vault = yield* Vault;
      yield* filled;
      const before = yield* firstSnapshot;
      const undos = [yield* vault.lists.remove("view"), yield* vault.videos.purge(["sm9", "so10"])];
      const none = yield* counts;
      const backs = yield* Effect.all(Arr.reverse(undos), { concurrency: 1 });
      const after = yield* firstSnapshot;

      expect(none).toMatchObject({ videos: 0, views: 0, verdicts: 0, overrides: 0 });
      expect(backs).toStrictEqual([["sm9", "so10"], []]);
      expect(after).toStrictEqual(before);
    }),
  );

  it.effect("puts a hand-made choice back to what it was", () =>
    Effect.gen(function* placedBack() {
      const vault = yield* Vault;
      yield* filled;
      const { overrides } = yield* firstSnapshot;
      const undo = yield* vault.lists.place({
        viewId: "view",
        videoIds: ["sm9", "so10"],
        decision: "exclude",
      });
      yield* undo;
      const after = yield* firstSnapshot;

      expect(after.overrides).toStrictEqual(overrides);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("backup", (it) => {
  it.effect("restores to the same rows", () =>
    Effect.gen(function* restored() {
      const vault = yield* Vault;
      yield* filled;
      const before = yield* firstSnapshot;
      const text = yield* vault.backup.write({});
      yield* vault.videos.purge(["sm9", "so10"]).pipe(Effect.asVoid);
      yield* vault.lists.remove("view").pipe(Effect.asVoid);
      yield* vault.judgments.removePredicate(hashOf("a"));
      yield* vault.backup.restore(text);
      const after = yield* firstSnapshot;

      expect(after).toStrictEqual(before);
    }),
  );

  it.effect("does not overwrite newer rows", () =>
    Effect.gen(function* newer() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo({ savedAt: 1, updatedAt: 1, title: "old" })]);
      const text = yield* vault.backup.write({});
      yield* vault.videos.purge(["sm9"]).pipe(Effect.asVoid);
      yield* vault.videos.save([sampleVideo({ savedAt: 7, updatedAt: 7, title: "new" })]);
      yield* vault.backup.restore(text);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ savedAt: 1, updatedAt: 7, title: "new" })]);
    }),
  );

  it.effect("changes nothing when it does not fit the format", () =>
    Effect.gen(function* refused() {
      const vault = yield* Vault;
      yield* filled;
      const before = yield* firstSnapshot;
      const failure = yield* vault.backup
        .restore('{"formatVersion":1,"videos":[{}]}')
        .pipe(Effect.flip);
      const after = yield* firstSnapshot;

      expect(failure.cause).toMatchObject({ _tag: "SchemaError" });
      expect(after).toStrictEqual(before);
    }),
  );
});

/** @hime5 storage.vault-test.operation */
const Operation = Schema.Struct({
  act: Schema.Literals(["save", "remove", "purge", "project"]),
  videoId: Schema.Literals(["sm1", "sm2", "sm3"]),
});

const performed = Effect.fn(function* performed({ act, videoId }: typeof Operation.Type) {
  const vault = yield* Vault;
  if (act === "save") {
    yield* vault.videos.save([sampleVideo({ videoId })]);
  }
  if (act === "remove") {
    yield* vault.videos.remove(videoId);
  }
  if (act === "purge") {
    yield* vault.videos.purge([videoId]).pipe(Effect.asVoid);
  }
  if (act === "project") {
    yield* vault.projectSavedIds;
  }
});

layer(freshVault, { buildPerTest: true })("savedIds", (it) => {
  it.effect.prop(
    "equal the saved videos after any interleaving of writes",
    { operations: Schema.Array(Operation) },
    ({ operations }) =>
      Effect.gen(function* interleaved() {
        yield* Effect.forEach(operations, performed, { concurrency: "unbounded" });
        const database = yield* VaultDb;
        const keys = yield* database.videos.keys;
        const ids = yield* firstSavedIds;

        expect(ids).toStrictEqual(keys);
      }),
  );
});

/** @hime5 storage.vault-test.reads */
const READS = 2000;

/** @hime5 storage.vault-test.every-step */
const EVERY_STEP = 1;

layer(freshVault, { buildPerTest: true })("a busy page", (it) => {
  it.effect("gets every answer when the runtime yields after each step", () =>
    Effect.gen(function* busy() {
      const database = yield* VaultDb;
      const answers = yield* pipe(
        Arr.makeBy(READS, () => database.videos.keys),
        (reads) => Effect.all(reads, { concurrency: "unbounded" }),
        Effect.provideService(Scheduler.MaxOpsBeforeYield, EVERY_STEP),
      );

      expect(answers).toHaveLength(READS);
    }),
  );
});
