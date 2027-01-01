import {
  Array as Arr,
  Context,
  Effect,
  Layer,
  Match,
  Option,
  Record,
  Result,
  Schema,
  pipe,
} from "effect";

import { DatabaseFailed } from "./database-failed.ts";

/** @hime5 storage.vault-db.name */
const DATABASE = "nicovault";

/** @hime5 storage.vault-db.version */
const VERSION = 1;

/** @hime5 storage.vault-db.store */
export const StoreName = Schema.Literals([
  "videos",
  "predicates",
  "views",
  "verdicts",
  "overrides",
]);

export const [VIDEOS, PREDICATES, VIEWS, VERDICTS, OVERRIDES] = StoreName.literals;

/** @hime5 storage.vault-db.index */
type Index = Readonly<{ name: string; path: string; multiEntry: boolean }>;

/** @hime5 storage.vault-db.layout */
const LAYOUT: Readonly<
  Record<typeof StoreName.Type, Readonly<{ keyPath: string | string[]; indexes: readonly Index[] }>>
> = {
  videos: {
    keyPath: "videoId",
    indexes: [
      { name: "by_savedAt", path: "savedAt", multiEntry: false },
      { name: "by_registeredAt", path: "registeredAt", multiEntry: false },
      { name: "by_durationSec", path: "durationSec", multiEntry: false },
      { name: "by_ownerId", path: "ownerId", multiEntry: false },
      { name: "by_tagNames", path: "tagNames", multiEntry: true },
    ],
  },
  predicates: { keyPath: "predicateHash", indexes: [] },
  views: { keyPath: "viewId", indexes: [{ name: "by_order", path: "order", multiEntry: false }] },
  verdicts: {
    keyPath: ["videoId", "predicateHash"],
    indexes: [
      { name: "by_videoId", path: "videoId", multiEntry: false },
      { name: "by_predicateHash", path: "predicateHash", multiEntry: false },
    ],
  },
  overrides: {
    keyPath: ["viewId", "videoId"],
    indexes: [{ name: "by_viewId", path: "viewId", multiEntry: false }],
  },
};

/** @hime5 storage.vault-db.change */
export type Change =
  | Readonly<{ _tag: "Put"; store: typeof StoreName.Type; value: unknown }>
  | Readonly<{ _tag: "Delete"; store: typeof StoreName.Type; key: IDBValidKey }>;

const failed = (cause: unknown): DatabaseFailed => DatabaseFailed.make({ cause });

const settled = <Value>(open: () => IDBRequest<Value>): Effect.Effect<Value, DatabaseFailed> =>
  Effect.callback((resume) => {
    const asked = Result.try({ try: open, catch: failed });
    Result.match(asked, {
      onFailure: (failure) => {
        resume(Effect.fail(failure));
      },
      onSuccess: (request) => {
        request.addEventListener("success", () => {
          resume(Effect.succeed(request.result));
        });
        request.addEventListener("error", () => {
          resume(Effect.fail(failed(request.error)));
        });
      },
    });
  });

const lay = (database: IDBDatabase): readonly IDBIndex[] =>
  pipe(
    Record.toEntries(LAYOUT),
    Arr.flatMap(([name, { indexes, keyPath }]) => {
      const store = database.createObjectStore(name, { keyPath });
      return pipe(
        indexes,
        Arr.map(({ multiEntry, name: index, path }) =>
          store.createIndex(index, path, { multiEntry }),
        ),
      );
    }),
  );

/** @hime5 storage.vault-db.opened */
const opened = settled(() => {
  const request = globalThis.indexedDB.open(DATABASE, VERSION);
  request.addEventListener("upgradeneeded", () => {
    lay(request.result);
  });
  return request;
});

const applied = (store: IDBObjectStore, change: Change): IDBRequest =>
  Match.value(change).pipe(
    Match.withReturnType<IDBRequest>(),
    Match.tagsExhaustive({
      Put: ({ value }) => store.put(value),
      Delete: ({ key }) => store.delete(key),
    }),
  );

const committed = (
  database: IDBDatabase,
  changes: readonly Change[],
): Effect.Effect<void, DatabaseFailed> =>
  Effect.callback((resume) => {
    const stores = pipe(
      changes,
      Arr.map(({ store }) => store),
      Arr.dedupe,
    );
    const transaction = database.transaction(stores, "readwrite");
    transaction.addEventListener("complete", () => {
      resume(Effect.void);
    });
    transaction.addEventListener("abort", () => {
      resume(Effect.fail(failed(transaction.error)));
    });
    return pipe(
      changes,
      Arr.map((change) => applied(transaction.objectStore(change.store), change)),
      () => Effect.void,
    );
  });

export class VaultDb extends Context.Service<
  VaultDb,
  Readonly<{
    rows: (store: typeof StoreName.Type) => Effect.Effect<readonly unknown[], DatabaseFailed>;
    row: (
      store: typeof StoreName.Type,
      key: IDBValidKey,
    ) => Effect.Effect<Option.Option<unknown>, DatabaseFailed>;
    keys: (store: typeof StoreName.Type) => Effect.Effect<readonly IDBValidKey[], DatabaseFailed>;
    keysIn: (
      index: Readonly<{ store: typeof StoreName.Type; name: string; key: IDBValidKey }>,
    ) => Effect.Effect<readonly IDBValidKey[], DatabaseFailed>;
    commit: (changes: readonly Change[]) => Effect.Effect<void, DatabaseFailed>;
  }>
>()("@nicovault/storage/vault-db/VaultDb") {}

const over = (database: IDBDatabase): Context.Service.Shape<typeof VaultDb> => {
  const reading = (store: typeof StoreName.Type): IDBObjectStore =>
    database.transaction(store, "readonly").objectStore(store);
  return {
    rows: (store) => settled(() => reading(store).getAll()),
    row: (store, key) =>
      settled(() => reading(store).get(key)).pipe(Effect.map(Option.fromUndefinedOr)),
    keys: (store) => settled(() => reading(store).getAllKeys()),
    keysIn: ({ key, name, store }) => settled(() => reading(store).index(name).getAllKeys(key)),
    commit: (changes) =>
      Arr.match(changes, {
        onEmpty: () => Effect.void,
        onNonEmpty: (some) => committed(database, some),
      }),
  };
};

/** @hime5 storage.vault-db.vault-db-layer */
export const vaultDbLayer = Layer.effect(
  VaultDb,
  Effect.acquireRelease(opened, (database) =>
    Effect.sync(() => {
      database.close();
    }),
  ).pipe(Effect.map(over)),
);
