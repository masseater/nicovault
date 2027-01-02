import { LONGEST_NAME } from "@nicovault/schema";
import type { ViewDefinition } from "@nicovault/schema";
import { blankView } from "@nicovault/sorting";
import { Array as Arr, Clock, Effect, Option, String as Str, pipe } from "effect";

import { VIEWS, commit, everyRowOf, puts } from "#/vault-db/index.ts";

import { pinned, placedIn } from "./views.ts";
import { inWriteLock } from "./write-lock.ts";

type View = typeof ViewDefinition.Type;

/** @hime5 storage.fill-view.next-order */
const NEXT_ORDER = 1;

/** @hime5 storage.fill-view.no-order */
const NO_ORDER = 0;

/** @hime5 storage.fill-view.named */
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

export const fillView = Effect.fn(function* fillView(wanted: Named, videoIds: readonly string[]) {
  const updatedAt = yield* Clock.currentTimeMillis;
  const views = yield* everyRowOf(VIEWS);
  const known = viewFor(views, wanted);
  const made = pipe(
    Option.some({ ...madeAfter(views, wanted), updatedAt }),
    Option.filter(() => Option.isNone(known)),
  );
  const { viewId } = pipe(
    known,
    Option.getOrElse(() => wanted),
  );
  const keys = yield* placedIn(viewId);
  const decided = new Set(pipe(keys, Arr.flatMap(Arr.ensure<IDBValidKey>)));
  const placed = pipe(
    videoIds,
    Arr.filter((videoId) => !decided.has(videoId)),
  );
  yield* commit([...puts(VIEWS, Option.toArray(made)), ...pinned({ viewId, updatedAt }, placed)]);
}, inWriteLock);
