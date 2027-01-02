import { PlacingDecision } from "@nicovault/schema";
import type { OverrideRecord, ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Random, pipe } from "effect";

import { VaultDb } from "./vault-db/index.ts";
import { inWriteLock } from "./write-lock.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 storage.views.placing */
export type Placing = Readonly<{
  viewId: string;
  videoIds: readonly string[];
  decision: typeof PlacingDecision.Type;
}>;

export const placeVideos = Effect.fn(function* placeVideos({
  decision,
  videoIds,
  viewId,
}: Placing) {
  const { commitUndoably, overrides } = yield* VaultDb;
  const updatedAt = yield* Clock.currentTimeMillis;
  if (decision === PlacingDecision.enums.none) {
    const keys = pipe(
      videoIds,
      Arr.map((videoId) => [viewId, videoId]),
    );
    return yield* commitUndoably(overrides.deletes(keys));
  }
  const placed = pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision, updatedAt })),
  );
  return yield* commitUndoably(overrides.puts(placed));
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
): readonly (typeof OverrideRecord.Type)[] =>
  pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision: "pin", updatedAt }) as const),
  );

export type Draft = Omit<View, "viewId" | "updatedAt">;

export const addView = Effect.fn(function* addView(draft: Draft, videoIds: readonly string[]) {
  const { commitUndoably, overrides, views } = yield* VaultDb;
  const updatedAt = yield* Clock.currentTimeMillis;
  const viewId = yield* newViewId;
  const view: View = { ...draft, viewId, updatedAt };
  const changes = yield* commitUndoably([
    ...views.puts([view]),
    ...overrides.puts(pinned(view, videoIds)),
  ]);
  return { view, changes };
}, inWriteLock);

export const saveViews = Effect.fn(function* saveViews(saved: readonly View[]) {
  const { commit, views } = yield* VaultDb;
  yield* commit(views.puts(saved));
});

export const arrangeViews = Effect.fn(function* arrangeViews(arranged: readonly View[]) {
  const { commitUndoably, views } = yield* VaultDb;
  return yield* commitUndoably(views.puts(arranged));
}, inWriteLock);

export const removeView = Effect.fn(function* removeView(viewId: string) {
  const { commitUndoably, overrides, views } = yield* VaultDb;
  const placed = yield* overrides.keysBy("by_viewId", viewId);
  return yield* commitUndoably([...views.deletes([viewId]), ...overrides.deletes(placed)]);
}, inWriteLock);
