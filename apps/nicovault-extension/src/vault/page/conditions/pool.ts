import type { VideoRecord } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Order, Record, pipe } from "effect";

/** @hime5 extension.pool.most-suggestions */
const MOST_SUGGESTIONS = 300;

/** @hime5 extension.pool.owner */
type Owner = Readonly<{ ownerId: string; name: string }>;

/** @hime5 extension.pool.pool */
export type Pool = Readonly<{ tags: readonly string[]; owners: readonly Owner[] }>;

const mostUsed = <Item>(items: readonly Item[], keyOf: (item: Item) => string): readonly Item[] =>
  pipe(
    items,
    Arr.groupBy(keyOf),
    Record.values,
    Arr.sortWith(({ length }) => length, Order.flip(Order.Number)),
    Arr.take(MOST_SUGGESTIONS),
    Arr.map(Arr.headNonEmpty),
  );

export const poolOf: (videos: readonly (typeof VideoRecord.Type)[]) => Pool = Fn.memoize(
  (videos: readonly (typeof VideoRecord.Type)[]) => {
    const tags = pipe(
      videos,
      Arr.flatMap((video) => video.tags),
      Arr.map(({ name }) => name),
    );
    const owners = pipe(
      videos,
      Arr.flatMap(({ ownerId, ownerName }) =>
        pipe(
          Arr.fromNullishOr(ownerId),
          Arr.map((known) => ({ ownerId: known, name: ownerName ?? known })),
        ),
      ),
    );
    return {
      tags: mostUsed(tags, (tag) => tag),
      owners: mostUsed(owners, ({ ownerId }) => ownerId),
    };
  },
);
