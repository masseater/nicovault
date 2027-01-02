import type { OverrideRecord, ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Random, pipe } from "effect";

import {
  OVERRIDES,
  VIEWS,
  VaultDb,
  commit,
  commitUndoably,
  deletes,
  puts,
} from "#/vault-db/index.ts";

import { inWriteLock } from "./write-lock.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 storage.views.placing */
type Placing = Readonly<{
  viewId: string;
  videoIds: readonly string[];
  decision: (typeof OverrideRecord.Type)["decision"] | "none";
}>;

export const placeVideos = Effect.fn(function* placeVideos({
  decision,
  videoIds,
  viewId,
}: Placing) {
  const updatedAt = yield* Clock.currentTimeMillis;
  if (decision === "none") {
    const keys = pipe(
      videoIds,
      Arr.map((videoId) => [viewId, videoId]),
    );
    return yield* commitUndoably(deletes(OVERRIDES, keys));
  }
  const placed = pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision, updatedAt })),
  );
  return yield* commitUndoably(puts(OVERRIDES, placed));
}, inWriteLock);

/** @hime5 storage.views.id-radix */
const ID_RADIX = 36;

/** @hime5 storage.views.new-view-id */
export const newViewId = Effect.gen(function* newViewId() {
  const at = yield* Clock.currentTimeMillis;
  const random = yield* Random.nextInt;
  return `view-${at.toString(ID_RADIX)}-${Math.abs(random).toString(ID_RADIX)}`;
});

export const pinned = (
  { updatedAt, viewId }: Pick<View, "viewId" | "updatedAt">,
  videoIds: readonly string[],
): ReturnType<typeof puts> => {
  const rows = pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision: "pin", updatedAt }) as const),
  );
  return puts(OVERRIDES, rows);
};

export const addView = Effect.fn(function* addView(view: View, videoIds: readonly string[]) {
  return yield* commitUndoably([...puts(VIEWS, [view]), ...pinned(view, videoIds)]);
}, inWriteLock);

export const saveViews = Effect.fn(function* saveViews(views: readonly View[]) {
  yield* commit(puts(VIEWS, views));
});

export const placedIn = Effect.fn(function* placedIn(viewId: string) {
  const database = yield* VaultDb;
  return yield* database.keysIn({ store: OVERRIDES.store, name: "by_viewId", key: viewId });
});

export const removeView = Effect.fn(function* removeView(viewId: string) {
  const overrides = yield* placedIn(viewId);
  return yield* commitUndoably([...deletes(VIEWS, [viewId]), ...deletes(OVERRIDES, overrides)]);
}, inWriteLock);
