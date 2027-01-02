import { dropPlaceSchema } from "@r_masseater/dorvelin/behaviors";
import { Array as Arr, Option, pipe } from "effect";

/** @hime5 extension.arranging.places */
const PLACES = dropPlaceSchema().enums;

/** @hime5 extension.arranging.side */
type Side = typeof PLACES.before | typeof PLACES.after;

/** @hime5 extension.arranging.just-after */
const JUST_AFTER = 1;

/** @hime5 extension.arranging.nowhere */
const NOWHERE = -1;

/** @hime5 extension.arranging.moving */
type Moving = Readonly<{ moving: readonly string[]; target: string }>;

const placeOf = (ids: readonly string[], wanted: string): number =>
  pipe(
    ids,
    Arr.findFirstIndex((id) => id === wanted),
    Option.getOrElse(() => NOWHERE),
  );

const goesAfter = (ids: readonly string[], grabbed: string, target: string): boolean =>
  placeOf(ids, grabbed) < placeOf(ids, target);

export const sideOf = (ids: readonly string[], { moving, target }: Moving): Option.Option<Side> =>
  pipe(
    Arr.head(moving),
    Option.filter((grabbed) => ids.includes(grabbed) && !moving.includes(target)),
    Option.map((grabbed) => {
      if (goesAfter(ids, grabbed, target)) {
        return PLACES.after;
      }
      return PLACES.before;
    }),
  );

const parted = (
  ids: readonly string[],
  moving: readonly string[],
): readonly [readonly string[], readonly string[]] => {
  const moved = new Set(moving);
  return [
    pipe(
      ids,
      Arr.filter((id) => moved.has(id)),
    ),
    pipe(
      ids,
      Arr.filter((id) => !moved.has(id)),
    ),
  ];
};

export const movedTo = (
  ids: readonly string[],
  { moving, target }: Moving,
): Option.Option<readonly string[]> =>
  pipe(
    sideOf(ids, { moving, target }),
    Option.map((side) => {
      const [moved, kept] = parted(ids, moving);
      const place = placeOf(kept, target) + Number(side === PLACES.after) * JUST_AFTER;
      const [before, after] = pipe(kept, Arr.splitAt(place));
      return pipe(before, Arr.appendAll(moved), Arr.appendAll(after));
    }),
  );

export const movedToEdge = (
  ids: readonly string[],
  { moving, toEnd }: Readonly<{ moving: readonly string[]; toEnd: boolean }>,
): readonly string[] => {
  const [moved, kept] = parted(ids, moving);
  if (toEnd) {
    return [...kept, ...moved];
  }
  return [...moved, ...kept];
};
