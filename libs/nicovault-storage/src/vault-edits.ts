import { LONGEST_NAME, ViewDefinition } from "@nicovault/schema";
import type { OverrideRecord, VideoRecord } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Option, Schema, String as Str, pipe } from "effect";

import { exclusively } from "./exclusively.ts";
import { keyOf, OVERRIDES, VERDICTS, VIDEOS, VIEWS, VaultDb } from "./vault-db.ts";
import type { Change } from "./vault-db.ts";
import { WRITE_LOCK, commit, deletes, project, puts } from "./write-coordinator.ts";

/** @hime5 storage.vault-edits.reads-at-once */
const READS_AT_ONCE = { concurrency: 32 };

const locked = exclusively(WRITE_LOCK);

const inverseOf = Effect.fn(function* inverseOf(change: Change) {
  const database = yield* VaultDb;
  const { store } = change;
  const key = keyOf(change);
  const stored = yield* database.row(store, key);
  return pipe(
    stored,
    Option.match({
      onNone: () => ({ _tag: "Delete", store, key }) as const,
      onSome: (value) => ({ _tag: "Put", store, value }) as const,
    }),
  );
});

const edited = Effect.fn(function* edited(changes: readonly Change[]) {
  const undo: readonly Change[] = yield* Effect.forEach(changes, inverseOf, READS_AT_ONCE);
  yield* commit(changes);
  return undo;
});

/** @hime5 storage.vault-edits.placing */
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
    return yield* edited(deletes(OVERRIDES, keys));
  }
  const placed = pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision, updatedAt })),
  );
  return yield* edited(puts(OVERRIDES, placed));
}, locked);

export const addView = Effect.fn(function* addView(
  view: typeof ViewDefinition.Type,
  videoIds: readonly (typeof VideoRecord.Type)["videoId"][],
) {
  const { updatedAt, viewId } = view;
  const placed = pipe(
    videoIds,
    Arr.map((videoId) => ({ viewId, videoId, decision: "pin", updatedAt })),
  );
  return yield* edited([...puts(VIEWS, [view]), ...puts(OVERRIDES, placed)]);
}, locked);

export const removeView = Effect.fn(function* removeView(viewId: string) {
  const database = yield* VaultDb;
  const overrides = yield* database.keysIn({ store: OVERRIDES, name: "by_viewId", key: viewId });
  return yield* edited([...deletes(VIEWS, [viewId]), ...deletes(OVERRIDES, overrides)]);
}, locked);

const isOfVideos =
  (videoIds: ReadonlySet<IDBValidKey>) =>
  (key: IDBValidKey): boolean =>
    Arr.isArray(key) &&
    pipe(
      key,
      Arr.some((part) => videoIds.has(part)),
    );

export const purgeVideos = Effect.fn(function* purgeVideos(videoIds: readonly string[]) {
  const database = yield* VaultDb;
  const purged: ReadonlySet<IDBValidKey> = new Set(videoIds);
  const verdicts = yield* database.keys(VERDICTS);
  const overrides = yield* database.keys(OVERRIDES);
  const ofVideos = (keys: readonly IDBValidKey[]): readonly IDBValidKey[] =>
    pipe(keys, Arr.filter(isOfVideos(purged)));
  const undo = yield* edited([
    ...deletes(VIDEOS, videoIds),
    ...deletes(VERDICTS, ofVideos(verdicts)),
    ...deletes(OVERRIDES, ofVideos(overrides)),
  ]);
  yield* project();
  return undo;
}, locked);

/** @hime5 storage.vault-edits.takes-back */
export const undoEdit = Effect.fn(function* undoEdit(undo: readonly Change[]) {
  yield* commit(undo);
  yield* project();
  return pipe(
    undo,
    Arr.filter(({ _tag, store }) => store === VIDEOS && _tag === "Put"),
    Arr.map(keyOf),
    Arr.filter(Str.isString),
  );
}, locked);

/** @hime5 storage.vault-edits.next-order */
const NEXT_ORDER = 1;

/** @hime5 storage.vault-edits.no-order */
const NO_ORDER = 0;

const decodeViews = Schema.decodeUnknownEffect(Schema.Array(ViewDefinition));

/** @hime5 storage.vault-edits.named */
type Named = Readonly<{ viewId: string; name: string }>;

const blank = (
  { name, viewId }: Named,
  views: readonly (typeof ViewDefinition.Type)[],
): typeof ViewDefinition.Type => {
  const orders = pipe(
    views,
    Arr.map(({ order }) => order),
  );
  return {
    viewId,
    name: pipe(name, Str.takeLeft(LONGEST_NAME)),
    order: Math.max(NO_ORDER, ...orders) + NEXT_ORDER,
    deterministic: { _tag: "All", items: [] },
    semantic: [],
    sortKey: "savedAtDesc",
    updatedAt: NO_ORDER,
  };
};

const viewFor = (
  views: readonly (typeof ViewDefinition.Type)[],
  { name, viewId }: Named,
): Option.Option<typeof ViewDefinition.Type> =>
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

const decidedIn = Effect.fn(function* decidedIn(viewId: string) {
  const database = yield* VaultDb;
  const keys = yield* database.keysIn({ store: OVERRIDES, name: "by_viewId", key: viewId });
  return new Set(
    pipe(
      keys,
      Arr.flatMap((key) => Arr.ensure<IDBValidKey>(key)),
    ),
  );
});

export const fillView = Effect.fn(function* fillView(wanted: Named, videoIds: readonly string[]) {
  const database = yield* VaultDb;
  const updatedAt = yield* Clock.currentTimeMillis;
  const views = yield* database.rows(VIEWS).pipe(Effect.flatMap((rows) => decodeViews(rows)));
  const known = viewFor(views, wanted);
  const made = pipe(
    Option.some({ ...blank(wanted, views), updatedAt }),
    Option.filter(() => Option.isNone(known)),
  );
  const { viewId } = pipe(
    known,
    Option.getOrElse(() => wanted),
  );
  const decided = yield* decidedIn(viewId);
  const placed = pipe(
    videoIds,
    Arr.filter((videoId) => !decided.has(videoId)),
    Arr.map((videoId) => ({ viewId, videoId, decision: "pin", updatedAt })),
  );
  yield* commit([...puts(VIEWS, Option.toArray(made)), ...puts(OVERRIDES, placed)]);
}, locked);
