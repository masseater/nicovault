import { lacksDetails } from "@nicovault/core";
import {
  OverrideRecord,
  PredicateSpec,
  VaultBackup,
  VaultSnapshot,
  VerdictRecord,
  VideoRecord,
  ViewDefinition,
} from "@nicovault/schema";
import {
  Array as Arr,
  Clock,
  Effect,
  Option,
  Order,
  Record,
  Schema,
  Stream,
  Struct,
  pipe,
} from "effect";

import { mutations } from "./sync-channel.ts";
import { OVERRIDES, PREDICATES, StoreName, VERDICTS, VIDEOS, VIEWS, VaultDb } from "./vault-db.ts";
import { commit, deletes, puts } from "./write-coordinator.ts";

/** @hime5 storage.vault-store.backup-format */
const BACKUP_FORMAT = 1;

/** @hime5 storage.vault-store.partial-snapshot */
const PartialSnapshot = VaultSnapshot.mapFields(Struct.map(Schema.optionalKey));

const decodeSnapshot = Schema.decodeUnknownEffect(PartialSnapshot);

/** @hime5 storage.vault-store.is-readable */
const IS_READABLE: Readonly<Record<typeof StoreName.Type, (row: unknown) => boolean>> = {
  videos: Schema.is(VideoRecord),
  predicates: Schema.is(PredicateSpec),
  views: Schema.is(ViewDefinition),
  verdicts: Schema.is(VerdictRecord),
  overrides: Schema.is(OverrideRecord),
};

/** @hime5 storage.vault-store.empty */
const EMPTY: typeof VaultSnapshot.Type = {
  videos: [],
  predicates: [],
  views: [],
  verdicts: [],
  overrides: [],
};

const decodeVideo = Schema.decodeUnknownOption(VideoRecord);

export const titleOf = Effect.fn(function* titleOf(videoId: string) {
  const database = yield* VaultDb;
  const stored = yield* database.row(VIDEOS, videoId);
  return pipe(
    stored,
    Option.flatMap((row) => decodeVideo(row)),
    Option.match({ onNone: () => "", onSome: ({ title }) => title }),
  );
});

export const savePredicate = Effect.fn(function* savePredicate(
  predicate: typeof PredicateSpec.Type,
) {
  yield* commit(puts(PREDICATES, [predicate]));
});

export const removePredicate = Effect.fn(function* removePredicate(predicateHash: string) {
  const database = yield* VaultDb;
  const verdicts = yield* database.keysIn({
    store: VERDICTS,
    name: "by_predicateHash",
    key: predicateHash,
  });
  yield* commit([...deletes(PREDICATES, [predicateHash]), ...deletes(VERDICTS, verdicts)]);
});

export const saveViews = Effect.fn(function* saveViews(
  views: readonly (typeof ViewDefinition.Type)[],
) {
  yield* commit(puts(VIEWS, views));
});

export const saveVerdicts = Effect.fn(function* saveVerdicts(
  verdicts: readonly (typeof VerdictRecord.Type)[],
) {
  yield* commit(puts(VERDICTS, verdicts));
});

export const saveOverride = Effect.fn(function* saveOverride(override: typeof OverrideRecord.Type) {
  yield* commit(puts(OVERRIDES, [override]));
});

export const removeOverride = Effect.fn(function* removeOverride({
  videoId,
  viewId,
}: Pick<typeof OverrideRecord.Type, "viewId" | "videoId">) {
  yield* commit(deletes(OVERRIDES, [[viewId, videoId]]));
});

/** @hime5 storage.vault-store.newest-last */
const inOrder = Order.mapInput(
  Order.Number,
  ({ order }: Pick<typeof ViewDefinition.Type, "order">) => order,
);

const rowsIn = Effect.fn(function* rowsIn(stores: readonly (typeof StoreName.Type)[]) {
  const database = yield* VaultDb;
  const found = yield* Effect.forEach(
    stores,
    (store) => database.rows(store).pipe(Effect.map((rows) => [store, rows] as const)),
    { concurrency: "unbounded" },
  );
  const readable = pipe(
    found,
    Arr.map(([store, rows]) => [store, pipe(rows, Arr.filter(IS_READABLE[store]))] as const),
    Record.fromEntries,
  );
  return yield* pipe(
    Record.fromEntries(found),
    decodeSnapshot,
    Effect.catch(() => decodeSnapshot(readable)),
  );
});

/** @hime5 storage.vault-store.never */
const NEVER = 0;

export const viewChoicesFor = Effect.fn(function* viewChoicesFor(videoId: string) {
  const { overrides = [], views = [] } = yield* rowsIn([VIEWS, OVERRIDES]);
  const inside = new Set(
    pipe(
      overrides,
      Arr.filter((known) => known.videoId === videoId && known.decision === "pin"),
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
    ({ viewId }: Pick<typeof ViewDefinition.Type, "viewId">) => usedAt.get(viewId) ?? NEVER,
  );
  return pipe(
    views,
    Arr.sortBy(lastUsed, inOrder),
    Arr.map(({ name, viewId }) => ({ viewId, name, isInside: inside.has(viewId) })),
  );
});

export const videosLackingDetails = Effect.fn(function* videosLackingDetails() {
  const { videos = [] } = yield* rowsIn([VIDEOS]);
  return pipe(
    videos,
    Arr.filter(lacksDetails),
    Arr.map(({ videoId }) => videoId),
  );
});

export const snapshotsOf = (
  database: VaultDb["Service"],
): Stream.Stream<typeof VaultSnapshot.Type, Effect.Error<ReturnType<typeof rowsIn>>> =>
  pipe(
    mutations,
    Stream.chunks,
    Stream.mapAccumEffect(
      () => EMPTY,
      Effect.fn(function* reload(known, scopes) {
        const found = yield* pipe(scopes, Arr.flatten, Arr.dedupe, rowsIn);
        const next: typeof VaultSnapshot.Type = { ...known, ...found };
        return [next, [next]] as const;
      }),
    ),
    Stream.provideService(VaultDb, database),
  );

export const exportBackup = Effect.fn(function* exportBackup() {
  const exportedAt = yield* Clock.currentTimeMillis;
  const rows = yield* rowsIn(StoreName.literals);
  return yield* pipe(
    { ...EMPTY, ...rows, formatVersion: BACKUP_FORMAT, exportedAt } as const,
    Schema.encodeEffect(Schema.fromJsonString(VaultBackup)),
  );
});
