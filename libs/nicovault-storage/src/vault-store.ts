import type {
  OverrideRecord,
  PredicateSpec,
  VerdictRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { VaultBackup, VaultSnapshot } from "@nicovault/schema";
import { Array as Arr, Clock, Effect, Order, Record, Schema, Stream, Struct, pipe } from "effect";

import { mutations } from "./sync-channel.ts";
import { OVERRIDES, PREDICATES, StoreName, VERDICTS, VIEWS, VaultDb } from "./vault-db.ts";
import { commit, deletes, puts } from "./write-coordinator.ts";

/** @hime5 storage.vault-store.backup-format */
const BACKUP_FORMAT = 1;

/** @hime5 storage.vault-store.partial-snapshot */
const PartialSnapshot = VaultSnapshot.mapFields(Struct.map(Schema.optionalKey));

/** @hime5 storage.vault-store.empty */
const EMPTY: typeof VaultSnapshot.Type = {
  videos: [],
  predicates: [],
  views: [],
  verdicts: [],
  overrides: [],
};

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

export const removeView = Effect.fn(function* removeView(viewId: string) {
  const database = yield* VaultDb;
  const overrides = yield* database.keysIn({ store: OVERRIDES, name: "by_viewId", key: viewId });
  yield* commit([...deletes(VIEWS, [viewId]), ...deletes(OVERRIDES, overrides)]);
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
  return yield* pipe(found, Record.fromEntries, Schema.decodeEffect(PartialSnapshot));
});

export const viewChoicesFor = Effect.fn(function* viewChoicesFor(videoId: string) {
  const { overrides = [], views = [] } = yield* rowsIn([VIEWS, OVERRIDES]);
  const inside = new Set(
    pipe(
      overrides,
      Arr.filter((known) => known.videoId === videoId && known.decision === "pin"),
      Arr.map(({ viewId }) => viewId),
    ),
  );
  return pipe(
    views,
    Arr.sortBy(inOrder),
    Arr.map(({ name, viewId }) => ({ viewId, name, isInside: inside.has(viewId) })),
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
