import { layer } from "@effect/vitest";
import { sampleVideo } from "@nicovault/sorting/samples";
import { Array as Arr, Effect, Stream, pipe } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { freshVault } from "#/samples/index.ts";

import {
  fillView,
  notePlay,
  placeVideos,
  watchPlays,
  watchSnapshots,
  upsertVideos,
} from "./index.ts";

/** @hime5 storage.lists-and-plays-test.mylist */
const MYLIST = { viewId: "mylist-7", name: "作業用" };

/** @hime5 storage.lists-and-plays-test.played-at */
const PLAYED_AT = 5;

/** @hime5 storage.lists-and-plays-test.snapshot */
const snapshot = watchSnapshots.pipe(
  Stream.unwrap,
  Stream.runHead,
  Effect.flatMap(Effect.fromOption),
);

layer(freshVault, { buildPerTest: true })("a mylist that became a list", (it) => {
  it.effect("is filled once and keeps what its owner took out", () =>
    Effect.gen(function* filled() {
      yield* upsertVideos([sampleVideo(), sampleVideo({ videoId: "sm10" })]);
      yield* fillView(MYLIST, ["sm9"]);
      yield* placeVideos({ viewId: MYLIST.viewId, videoIds: ["sm9"], decision: "exclude" });
      yield* fillView(MYLIST, ["sm9", "sm10"]);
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

layer(freshVault, { buildPerTest: true })("the plays", (it) => {
  it.effect("keep the last time of saved videos only", () =>
    Effect.gen(function* played() {
      yield* upsertVideos([sampleVideo()]);
      yield* TestClock.setTime(PLAYED_AT);
      yield* notePlay("sm9");
      yield* notePlay("sm404");
      const lastAt = yield* watchPlays.pipe(
        Stream.unwrap,
        Stream.runHead,
        Effect.flatMap(Effect.fromOption),
      );

      expect(lastAt).toStrictEqual({ sm9: PLAYED_AT });
    }),
  );
});
