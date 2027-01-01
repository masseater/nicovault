import { layer } from "@effect/vitest";
import {
  hashOf,
  samplePredicate,
  sampleVideo,
  sampleView,
  verdictsOf,
} from "@nicovault/core/samples";
import { Array as Arr, Effect, Option, Redacted, Scheduler, Schema, Stream, pipe } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { freshVault } from "#/samples/index.ts";

import {
  ExtensionArea,
  VaultDb,
  exportBackup,
  followMylist,
  isFollowingMylist,
  markGone,
  noteMylistChange,
  placeVideos,
  projectSavedIds,
  purgeVideos,
  readAiConfig,
  refreshVideos,
  settleMylistChange,
  waitingMylistChanges,
  removeAiConfig,
  removePredicate,
  removeVideo,
  removeView,
  restoreBackup,
  saveOverride,
  savePredicate,
  saveVerdicts,
  saveViews,
  savedIdsOf,
  snapshotsOf,
  undoEdit,
  upsertVideos,
  writeAiConfig,
} from "./index.ts";

/** @hime5 storage.vault-test.once */
const ONCE = 1;

/** @hime5 storage.vault-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 storage.vault-test.first-saved-ids */
const firstSavedIds = ExtensionArea.pipe(
  Effect.flatMap((area) => Stream.runHead(savedIdsOf(area))),
  Effect.flatMap(Effect.fromOption),
  Effect.map((ids) => [...ids]),
);

/** @hime5 storage.vault-test.first-snapshot */
const firstSnapshot = VaultDb.pipe(
  Effect.flatMap((database) => Stream.runHead(snapshotsOf(database))),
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
  yield* upsertVideos([sampleVideo(), sampleVideo({ videoId: "so10" })]);
  yield* savePredicate(samplePredicate());
  yield* saveViews([sampleView()]);
  yield* saveVerdicts(verdictsOf("sm9", { [hashOf("a")]: { type: "noul", noul: 0.9 } }));
  yield* saveOverride({ viewId: "view", videoId: "sm9", decision: "pin", updatedAt: 1 });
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
      yield* filled;
      yield* markGone(["sm9"]);
      const { overrides, videos } = yield* firstSnapshot;
      const [video] = videos;

      expect(video).toMatchObject({ isDeletedOnRemote: true, tags: sampleVideo().tags });
      expect(overrides).toHaveLength(ONCE);
    }),
  );

  it.effect("refreshes what is saved without adding what is not", () =>
    Effect.gen(function* refreshed() {
      yield* upsertVideos([sampleVideo()]);
      yield* refreshVideos([
        sampleVideo({ title: "改題", updatedAt: 5 }),
        sampleVideo({ videoId: "sm99" }),
      ]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ title: "改題", updatedAt: 5 })]);
    }),
  );

  it.effect("skips a row of another version instead of failing as a whole", () =>
    Effect.gen(function* skipped() {
      const database = yield* VaultDb;
      yield* upsertVideos([sampleVideo()]);
      yield* database.commit([{ _tag: "Put", store: "videos", value: { videoId: "sm10" } }]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo()]);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("a vault that is interrupted", (it) => {
  it.effect("opens the database again after the browser wiped it", () =>
    Effect.gen(function* wiped() {
      yield* upsertVideos([sampleVideo()]);
      yield* emptied;
      yield* upsertVideos([sampleVideo({ videoId: "sm10" })]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ videoId: "sm10" })]);
    }),
  );

  it.effect("holds the latest change of a mylist until that one is settled", () =>
    Effect.gen(function* held() {
      yield* noteMylistChange("sm9", true);
      const [first] = yield* waitingMylistChanges;
      yield* TestClock.adjust("2 millis");
      yield* noteMylistChange("sm9", false);
      const before = yield* Effect.fromNullishOr(first);
      yield* settleMylistChange(before);
      const waiting = yield* waitingMylistChanges;

      expect(waiting).toMatchObject([{ videoId: "sm9", isSaved: false }]);
    }),
  );

  it.effect("follows no mylist until told to and then forgets older changes", () =>
    Effect.gen(function* followed() {
      const atFirst = yield* isFollowingMylist;
      yield* noteMylistChange("sm9", true);
      yield* followMylist(true);
      const isFollowing = yield* isFollowingMylist;
      const waiting = yield* waitingMylistChanges;

      expect([atFirst, isFollowing]).toStrictEqual([false, true]);
      expect(waiting).toStrictEqual([]);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("vault rows", (it) => {
  it.effect("keep the first savedAt when a video is saved again", () =>
    Effect.gen(function* again() {
      yield* upsertVideos([sampleVideo({ savedAt: 1 })]);
      yield* upsertVideos([sampleVideo({ savedAt: 5, updatedAt: 5, title: "new" })]);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ savedAt: 1, updatedAt: 5, title: "new" })]);
    }),
  );

  it.effect("keep the verdicts of a removed video and drop those of a purged one", () =>
    Effect.gen(function* dropped() {
      yield* filled;
      yield* removeVideo("sm9");
      const removed = yield* counts;
      yield* purgeVideos(["sm9"]);
      const purged = yield* counts;

      expect(removed).toMatchObject({ videos: 1, verdicts: 1, overrides: 1 });
      expect(purged).toMatchObject({ videos: 1, verdicts: 0, overrides: 0 });
    }),
  );

  it.effect("leave with the view or the predicate they belong to", () =>
    Effect.gen(function* dropped() {
      yield* filled;
      yield* removeView("view");
      yield* removePredicate(hashOf("a"));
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
      yield* filled;
      const before = yield* firstSnapshot;
      const undos = [yield* removeView("view"), yield* purgeVideos(["sm9", "so10"])];
      const none = yield* counts;
      const backs = yield* Effect.forEach(Arr.reverse(undos), undoEdit, { concurrency: 1 });
      const after = yield* firstSnapshot;

      expect(none).toMatchObject({ videos: 0, views: 0, verdicts: 0, overrides: 0 });
      expect(backs).toStrictEqual([["sm9", "so10"], []]);
      expect(after).toStrictEqual(before);
    }),
  );

  it.effect("puts a hand-made choice back to what it was", () =>
    Effect.gen(function* placedBack() {
      yield* filled;
      const { overrides } = yield* firstSnapshot;
      const undo = yield* placeVideos({
        viewId: "view",
        videoIds: ["sm9", "so10"],
        decision: "exclude",
      });
      yield* undoEdit(undo);
      const after = yield* firstSnapshot;

      expect(after.overrides).toStrictEqual(overrides);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("backup", (it) => {
  it.effect("restores to the same rows", () =>
    Effect.gen(function* restored() {
      yield* filled;
      const before = yield* firstSnapshot;
      const text = yield* exportBackup();
      yield* purgeVideos(["sm9", "so10"]);
      yield* removeView("view");
      yield* removePredicate(hashOf("a"));
      yield* restoreBackup(text);
      const after = yield* firstSnapshot;

      expect(after).toStrictEqual(before);
    }),
  );

  it.effect("does not overwrite newer rows", () =>
    Effect.gen(function* newer() {
      yield* upsertVideos([sampleVideo({ savedAt: 1, updatedAt: 1, title: "old" })]);
      const text = yield* exportBackup();
      yield* purgeVideos(["sm9"]);
      yield* upsertVideos([sampleVideo({ savedAt: 7, updatedAt: 7, title: "new" })]);
      yield* restoreBackup(text);
      const { videos } = yield* firstSnapshot;

      expect(videos).toStrictEqual([sampleVideo({ savedAt: 1, updatedAt: 7, title: "new" })]);
    }),
  );

  it.effect("changes nothing when it does not fit the format", () =>
    Effect.gen(function* refused() {
      yield* filled;
      const before = yield* firstSnapshot;
      const outcome = yield* restoreBackup('{"formatVersion":1,"videos":[{}]}').pipe(Effect.option);
      const after = yield* firstSnapshot;

      expect(outcome).toStrictEqual(Option.none());
      expect(after).toStrictEqual(before);
    }),
  );
});

/** @hime5 storage.vault-test.key */
const KEY = "secret-of-the-owner";

/** @hime5 storage.vault-test.configured */
const configured = writeAiConfig({
  cloudflare: NOTHING,
  typesafe: { apiKey: Redacted.make(KEY) },
  concurrency: 4,
});

layer(freshVault, { buildPerTest: true })("settings of the decision models", (it) => {
  it.effect("keep the key until they are removed", () =>
    Effect.gen(function* kept() {
      yield* configured;
      const config = yield* readAiConfig();
      const { typesafe } = yield* Effect.fromOption(config);
      const { apiKey } = yield* Effect.fromNullishOr(typesafe);
      yield* removeAiConfig();
      const removed = yield* readAiConfig();

      expect(Redacted.value(apiKey)).toBe(KEY);
      expect(removed).toStrictEqual(Option.none());
    }),
  );

  it.effect("stay out of backups", () =>
    Effect.gen(function* secret() {
      yield* configured;
      const text = yield* exportBackup();

      expect(text).not.toContain(KEY);
    }),
  );
});

/** @hime5 storage.vault-test.operation */
const Operation = Schema.Struct({
  act: Schema.Literals(["save", "remove", "purge", "project"]),
  videoId: Schema.Literals(["sm1", "sm2", "sm3"]),
});

const performed = Effect.fn(function* performed({ act, videoId }: typeof Operation.Type) {
  if (act === "save") {
    yield* upsertVideos([sampleVideo({ videoId })]);
  }
  if (act === "remove") {
    yield* removeVideo(videoId);
  }
  if (act === "purge") {
    yield* purgeVideos([videoId]);
  }
  if (act === "project") {
    yield* projectSavedIds();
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
        const keys = yield* database.keys("videos");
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
        Arr.makeBy(READS, () => database.keys("videos")),
        (reads) => Effect.all(reads, { concurrency: "unbounded" }),
        Effect.provideService(Scheduler.MaxOpsBeforeYield, EVERY_STEP),
      );

      expect(answers).toHaveLength(READS);
    }),
  );
});
