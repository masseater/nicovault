import { layer } from "@effect/vitest";
import {
  hashOf,
  samplePredicate,
  sampleVideo,
  sampleView,
  verdictsOf,
} from "@nicovault/sorting/samples";
import { Array as Arr, Effect, Option, Redacted, pipe } from "effect";
import { TestClock } from "effect/testing";
import { expect } from "vite-plus/test";

import { writeAiConfig } from "#/ai-config/index.ts";
import { ExtensionArea } from "#/extension-area/index.ts";
import { freshVault } from "#/samples/index.ts";

import {
  notePlay,
  placeVideos,
  savePredicate,
  saveVerdicts,
  saveViews,
  upsertVideos,
} from "./vault/index.ts";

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
  yield* TestClock.setTime(PLAYED_AT);
  yield* upsertVideos([sampleVideo()]);
  yield* savePredicate(samplePredicate());
  yield* saveViews([sampleView()]);
  yield* saveVerdicts(verdictsOf("sm9", { [hashOf("a")]: { type: "noul", noul: 0.9 } }));
  yield* placeVideos({ viewId: "view", videoIds: ["sm9"], decision: "pin" });
  yield* notePlay("sm9");
  yield* writeAiConfig({
    cloudflare: Option.getOrNull(Option.none()),
    typesafe: { apiKey: Redacted.make("secret") },
    concurrency: 4,
  });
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
        aiConfig: {
          cloudflare: Option.getOrNull(Option.none()),
          typesafe: { apiKey: "secret" },
          concurrency: 4,
        },
      });
    }),
  );
});
