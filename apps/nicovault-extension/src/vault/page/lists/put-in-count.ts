import { PlacingDecision } from "@nicovault/schema";
import { Array as Arr, Function as Fn, pipe } from "effect";

import type { Snapshot } from "#/vault/page/catalog/index.ts";

const handPlaced = Fn.memoize(
  (overrides: Snapshot["overrides"]): ReadonlySet<string> =>
    new Set(
      pipe(
        overrides,
        Arr.filter(({ decision }) => decision === PlacingDecision.enums.pin),
        Arr.map(({ videoId, viewId }) => `${viewId} ${videoId}`),
      ),
    ),
);

export const putInCount = (
  { overrides }: Snapshot,
  viewId: string,
  videoIds: readonly string[],
): number => {
  const placed = handPlaced(overrides);
  return pipe(
    videoIds,
    Arr.countBy((videoId) => placed.has(`${viewId} ${videoId}`)),
  );
};
