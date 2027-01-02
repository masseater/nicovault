import { layer } from "@effect/vitest";
import { sampleVideo, sampleView } from "@nicovault/sorting/samples";
import { Array as Arr, Effect, Fiber, Stream, pipe } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { freshVault } from "./fresh-vault.fixture.ts";
import { Vault } from "./index.ts";

/** @hime5 storage.lists-and-plays-test.mylist */
const MYLIST = { viewId: "mylist-7", name: "作業用" };

/** @hime5 storage.lists-and-plays-test.played-at */
const PLAYED_AT = 5;

/** @hime5 storage.lists-and-plays-test.played-later */
const PLAYED_LATER = 9;

/** @hime5 storage.lists-and-plays-test.snapshot */
const snapshot = Vault.pipe(
  Effect.map(({ snapshots }) => snapshots),
  Stream.unwrap,
  Stream.runHead,
  Effect.flatMap(Effect.fromOption),
);

layer(freshVault, { buildPerTest: true })("a mylist that became a list", (it) => {
  it.effect("is filled once and keeps what its owner took out", () =>
    Effect.gen(function* filled() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo(), sampleVideo({ videoId: "sm10" })]);
      yield* vault.lists.gather(MYLIST, ["sm9"]);
      yield* vault.lists
        .place({ viewId: MYLIST.viewId, videoIds: ["sm9"], decision: "exclude" })
        .pipe(Effect.asVoid);
      yield* vault.lists.gather(MYLIST, ["sm9", "sm10"]);
      const { overrides, views } = yield* snapshot;
      const decisions = pipe(
        overrides,
        Arr.map(({ decision, videoId }) => `${videoId} ${decision}`),
      );

      expect(views).toMatchObject([MYLIST]);
      expect(new Set(decisions)).toStrictEqual(new Set(["sm9 exclude", "sm10 pin"]));
    }),
  );
});

layer(freshVault, { buildPerTest: true })("an edited list", (it) => {
  it.effect("is in a backup that is written before the edit has settled", () =>
    Effect.gen(function* edited() {
      const { backup, lists } = yield* Vault;
      const view = sampleView({ name: "直した名前" });
      yield* lists.edit(view).pipe(Effect.forkChild({ startImmediately: true }));
      const text = yield* backup.write({});

      expect(text).toContain("直した名前");
    }),
  );

  it.effect("does not come back after it is removed", () =>
    Effect.gen(function* removed() {
      const { lists } = yield* Vault;
      const view = sampleView();
      const saving = yield* lists.edit(view).pipe(Effect.forkChild({ startImmediately: true }));
      yield* lists.remove(view.viewId).pipe(Effect.asVoid);
      yield* TestClock.adjust("1 second");
      yield* Fiber.join(saving);
      const { views } = yield* snapshot;

      expect(views).toStrictEqual([]);
    }),
  );
});

/** @hime5 storage.lists-and-plays-test.played-twice */
const playedTwice = Effect.gen(function* playedTwice() {
  const { backup, notePlay, videos } = yield* Vault;
  yield* videos.save([sampleVideo(), sampleVideo({ videoId: "sm10" })]);
  yield* TestClock.setTime(PLAYED_AT);
  yield* notePlay("sm9");
  yield* notePlay("sm10");
  const text = yield* backup.write({ followsMylist: true });
  yield* TestClock.setTime(PLAYED_LATER);
  yield* notePlay("sm10");
  return text;
});

layer(freshVault, { buildPerTest: true })("the plays", (it) => {
  it.effect("keep the last time of saved videos only", () =>
    Effect.gen(function* played() {
      const vault = yield* Vault;
      yield* vault.videos.save([sampleVideo()]);
      yield* TestClock.setTime(PLAYED_AT);
      yield* vault.notePlay("sm9");
      yield* vault.notePlay("sm404");
      const lastAt = yield* vault.plays.pipe(Stream.runHead, Effect.flatMap(Effect.fromOption));

      expect(lastAt).toStrictEqual({ sm9: PLAYED_AT });
    }),
  );

  it.effect("and the setting come back from a backup and keep the later time", () =>
    Effect.gen(function* restored() {
      const { backup, plays } = yield* Vault;
      const text = yield* playedTwice;
      const { settings } = yield* backup.restore(text);
      const lastAt = yield* plays.pipe(Stream.runHead, Effect.flatMap(Effect.fromOption));

      expect(settings).toStrictEqual({ followsMylist: true });
      expect(lastAt).toStrictEqual({ sm9: PLAYED_AT, sm10: PLAYED_LATER });
    }),
  );
});
