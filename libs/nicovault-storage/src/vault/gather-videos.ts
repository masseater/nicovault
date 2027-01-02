import { LONGEST_NAME } from "@nicovault/schema";
import type { ViewDefinition } from "@nicovault/schema";
import { blankView } from "@nicovault/sorting";
import { Array as Arr, Clock, Effect, Option, String as Str, pipe } from "effect";

import { VaultDb } from "#/vault-db/index.ts";

import { newViewId, pinned } from "./views.ts";
import { inWriteLock } from "./write-lock.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 storage.gather-videos.next-order */
const NEXT_ORDER = 1;

/** @hime5 storage.gather-videos.no-order */
const NO_ORDER = 0;

/** @hime5 storage.gather-videos.named */
type Named = Readonly<{ viewId: string; name: string }>;

const madeAfter = (views: readonly View[], { name, viewId }: Named): View => {
  const orders = pipe(
    views,
    Arr.map(({ order }) => order),
  );
  return blankView({
    viewId,
    name: pipe(name, Str.takeLeft(LONGEST_NAME)),
    order: Math.max(NO_ORDER, ...orders) + NEXT_ORDER,
  });
};

const viewFor = (views: readonly View[], { name, viewId }: Named): Option.Option<View> =>
  pipe(
    views,
    Arr.findFirst((view) => view.viewId === viewId),
    Option.orElse(() =>
      pipe(
        views,
        Arr.findFirst((view) => view.name === name),
      ),
    ),
  );

/** @hime5 storage.gather-videos.wanted */
export type Wanted = Readonly<{ name: string; viewId?: string | undefined }>;

const viewAmong = (
  views: readonly View[],
  wanted: Named,
  updatedAt: number,
): Readonly<{ viewId: string; made: readonly View[] }> =>
  pipe(
    viewFor(views, wanted),
    Option.match({
      onNone: () => ({
        viewId: wanted.viewId,
        made: [{ ...madeAfter(views, wanted), updatedAt }],
      }),
      onSome: ({ viewId }) => ({ viewId, made: [] }),
    }),
  );

export const gatherVideos = Effect.fn(function* gatherVideos(
  { name, viewId: wantedId }: Wanted,
  videoIds: readonly string[],
) {
  const { commit, overrides, views } = yield* VaultDb;
  const newId = yield* newViewId;
  const updatedAt = yield* Clock.currentTimeMillis;
  const known = yield* views.every;
  const { made, viewId } = viewAmong(known, { name, viewId: wantedId ?? newId }, updatedAt);
  const keys = yield* overrides.keysBy("by_viewId", viewId);
  const decided = new Set(pipe(keys, Arr.flatMap(Arr.ensure<IDBValidKey>)));
  const placed = pipe(
    videoIds,
    Arr.filter((videoId) => !decided.has(videoId)),
  );
  yield* commit([...views.puts(made), ...overrides.puts(pinned({ viewId, updatedAt }, placed))]);
}, inWriteLock);
