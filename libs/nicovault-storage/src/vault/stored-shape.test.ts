import { layer } from "@effect/vitest";
import {
  hashOf,
  samplePredicate,
  sampleVideo,
  sampleView,
  verdictsOf,
} from "@nicovault/sorting/samples";
import { Array as Arr, Effect, pipe } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { ExtensionArea } from "#/extension-area/index.ts";

import { freshVault } from "./fresh-vault.fixture.ts";
import { Vault } from "./index.ts";

/** @hime5 storage.stored-shape-test.played-at */
const PLAYED_AT = 7;

/** @hime5 storage.stored-shape-test.version */
const VERSION = 1;

/** @hime5 storage.stored-shape-test.opened */
const opened = Effect.callback<IDBDatabase>((resume) => {
  const request = globalThis.indexedDB.open("nicovault");
  request.addEventListener("success", () => {
    resume(Effect.succeed(request.result));
  });
});

const keysIn = (database: IDBDatabase, store: string): Effect.Effect<readonly IDBValidKey[]> =>
  Effect.callback((resume) => {
    const request = database.transaction(store).objectStore(store).getAllKeys();
    request.addEventListener("success", () => {
      resume(Effect.succeed(request.result));
    });
  });

const shapeOf = (database: IDBDatabase, name: string): readonly unknown[] => {
  const store = database.transaction(name).objectStore(name);
  return [name, store.keyPath, [...store.indexNames]];
};

/** @hime5 storage.stored-shape-test.filled */
const filled = Effect.gen(function* filled() {
  const vault = yield* Vault;
  yield* TestClock.setTime(PLAYED_AT);
  yield* vault.videos.save([sampleVideo()]);
  yield* vault.judgments.savePredicate(samplePredicate());
  yield* vault.lists.save([sampleView()]).pipe(Effect.asVoid);
  yield* vault.judgments.saveVerdicts(
    verdictsOf("sm9", { [hashOf("a")]: { type: "noul", noul: 0.9 } }),
  );
  yield* vault.lists
    .place({ viewId: "view", videoIds: ["sm9"], decision: "pin" })
    .pipe(Effect.asVoid);
  yield* vault.notePlay("sm9");
});

layer(freshVault, { buildPerTest: true })("what an installed extension has stored", (it) => {
  it.effect("keeps its stores, keys and indexes", () =>
    Effect.gen(function* stores() {
      yield* filled;
      const database = yield* opened;
      const names = [...database.objectStoreNames];
      const shapes = pipe(
        names,
        Arr.map((name) => shapeOf(database, name)),
      );
      const keys = yield* Effect.forEach(names, (name) => keysIn(database, name), {
        concurrency: 1,
      });
      database.close();

      expect(database.version).toBe(VERSION);
      expect(shapes).toStrictEqual([
        ["overrides", ["viewId", "videoId"], ["by_viewId"]],
        ["predicates", "predicateHash", []],
        ["verdicts", ["videoId", "predicateHash"], ["by_predicateHash", "by_videoId"]],
        [
          "videos",
          "videoId",
          ["by_durationSec", "by_ownerId", "by_registeredAt", "by_savedAt", "by_tagNames"],
        ],
        ["views", "viewId", ["by_order"]],
      ]);
      expect(keys).toStrictEqual([
        [["view", "sm9"]],
        [hashOf("a")],
        [["sm9", hashOf("a")]],
        ["sm9"],
        ["view"],
      ]);
    }),
  );
});

layer(freshVault, { buildPerTest: true })("what the browser holds outside the database", (it) => {
  it.effect("keeps its keys and values", () =>
    Effect.gen(function* values() {
      yield* filled;
      const area = yield* ExtensionArea;
      const all = yield* area.readAll;

      expect(all).toStrictEqual({
        savedIds: ["sm9"],
        plays: { sm9: PLAYED_AT },
      });
    }),
  );
});
