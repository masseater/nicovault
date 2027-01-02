import { PlacingDecision } from "@nicovault/schema";
import type { ViewDefinition } from "@nicovault/schema";
import { Array as Arr, Effect, Order, pipe } from "effect";

import { VaultDb } from "./vault-db/index.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 storage.view-choices.never */
const NEVER = 0;

const inOrder = Order.mapInput(Order.Number, ({ order }: Pick<View, "order">) => order);

export const viewChoicesFor = Effect.fn(function* viewChoicesFor(videoId: string) {
  const database = yield* VaultDb;
  const [views, overrides] = yield* Effect.all(
    [database.views.readable, database.overrides.readable],
    { concurrency: "unbounded" },
  );
  const inside = new Set(
    pipe(
      overrides,
      Arr.filter(
        (known) => known.videoId === videoId && known.decision === PlacingDecision.enums.pin,
      ),
      Arr.map(({ viewId }) => viewId),
    ),
  );
  const usedAt = new Map(
    pipe(
      overrides,
      Arr.sortWith(({ updatedAt }) => updatedAt, Order.Number),
      Arr.map(({ updatedAt, viewId }) => [viewId, updatedAt] as const),
    ),
  );
  const lastUsed = Order.mapInput(
    Order.flip(Order.Number),
    ({ viewId }: Pick<View, "viewId">) => usedAt.get(viewId) ?? NEVER,
  );
  return pipe(
    views,
    Arr.sortBy(lastUsed, inOrder),
    Arr.map(({ name, viewId }) => ({ viewId, name, isInside: inside.has(viewId) })),
  );
});
