import { layer } from "@effect/vitest";
import { ExtensionArea } from "@nicovault/storage/extension-area";
import { freshOrigin } from "@nicovault/storage/samples";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { followMylist, isFollowingMylist } from "./follow-mylist.ts";
import { noteChange, settleChange, waitingChanges } from "./waiting-changes.ts";

layer(freshOrigin, { buildPerTest: true })("the changes that wait for the mylist", (it) => {
  it.effect("holds the latest change of a video until that one is settled", () =>
    Effect.gen(function* held() {
      yield* noteChange("sm9", true);
      const [first] = yield* waitingChanges;
      yield* TestClock.adjust("2 millis");
      yield* noteChange("sm9", false);
      const before = yield* Effect.fromNullishOr(first);
      yield* settleChange(before);
      const waiting = yield* waitingChanges;

      expect(waiting).toMatchObject([{ videoId: "sm9", isSaved: false }]);
    }),
  );

  it.effect("follows no mylist until told to and then forgets older changes", () =>
    Effect.gen(function* followed() {
      const atFirst = yield* isFollowingMylist;
      yield* noteChange("sm9", true);
      yield* followMylist(true);
      const isFollowing = yield* isFollowingMylist;
      const waiting = yield* waitingChanges;

      expect([atFirst, isFollowing]).toStrictEqual([false, true]);
      expect(waiting).toStrictEqual([]);
    }),
  );

  it.effect("keeps the keys that an installed extension has stored", () =>
    Effect.gen(function* keys() {
      yield* followMylist(true);
      yield* noteChange("sm9", true);
      const area = yield* ExtensionArea;
      const stored = yield* area.readAll;

      expect(stored).toStrictEqual({
        followsMylist: true,
        "mylistChange:sm9": { videoId: "sm9", isSaved: true, at: 0 },
      });
    }),
  );
});
