import {
  Array as Arr,
  Context,
  Effect,
  Layer,
  Match,
  Option,
  Predicate,
  Record,
  Result,
  Schema,
  String as Str,
  SynchronizedRef,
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

const partOf =
  (value: unknown) =>
  (path: string): string =>
    pipe(
      Option.some(value),
      Option.filter(Predicate.hasProperty(path)),
      Option.map((row) => row[path]),
      Option.filter(Str.isString),
      Option.getOrElse(() => ""),
    );

export const keyOf = (change: Change): IDBValidKey => {
  if (!("value" in change)) {
    return change.key;
  }
  const { keyPath } = LAYOUT[change.store];
  const part = partOf(change.value);
  if (Str.isString(keyPath)) {
    return part(keyPath);
  }
  return pipe(keyPath, Arr.map(part));
};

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
    const started = Result.try({
      try: () => database.transaction(stores, "readwrite"),
      catch: failed,
    });
    Result.match(started, {
      onFailure: (failure) => {
        resume(Effect.fail(failure));
      },
      onSuccess: (transaction) => {
        transaction.addEventListener("complete", () => {
          resume(Effect.void);
        });
        transaction.addEventListener("abort", () => {
          resume(Effect.fail(failed(transaction.error)));
        });
        pipe(
          changes,
          Arr.map((change) => applied(transaction.objectStore(change.store), change)),
        );
      },
    });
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

const over = (
  connected: Effect.Effect<IDBDatabase, DatabaseFailed>,
): Context.Service.Shape<typeof VaultDb> => {
  const asked = <Value>(
    store: typeof StoreName.Type,
    ask: (rows: IDBObjectStore) => IDBRequest<Value>,
  ): Effect.Effect<Value, DatabaseFailed> =>
    connected.pipe(
      Effect.flatMap((database) =>
        settled(() => ask(database.transaction(store, "readonly").objectStore(store))),
      ),
    );
  return {
    rows: (store) => asked(store, (rows) => rows.getAll()),
    row: (store, key) =>
      asked(store, (rows) => rows.get(key)).pipe(Effect.map(Option.fromUndefinedOr)),
    keys: (store) => asked(store, (rows) => rows.getAllKeys()),
    keysIn: ({ key, name, store }) => asked(store, (rows) => rows.index(name).getAllKeys(key)),
    commit: (changes) =>
      Arr.match(changes, {
        onEmpty: () => Effect.void,
        onNonEmpty: (some) =>
          connected.pipe(Effect.flatMap((database) => committed(database, some))),
      }),
  };
};

/** @hime5 storage.vault-db.held */
type Held = Option.Option<IDBDatabase>;

const shut = (held: Held): Effect.Effect<Held> =>
  Effect.fromOption(held).pipe(
    Effect.map((database) => {
      database.close();
      return database.name;
    }),
    Effect.ignore,
    Effect.as(Option.none()),
  );

const reopening = (
  held: SynchronizedRef.SynchronizedRef<Held>,
): Effect.Effect<IDBDatabase, DatabaseFailed> => {
  const dropped = SynchronizedRef.updateEffect(held, shut);
  const drop = (): void => {
    Effect.runFork(dropped);
  };
  const open = opened.pipe(
    Effect.map((database) => {
      database.addEventListener("close", drop);
      database.addEventListener("versionchange", drop);
      return database;
    }),
  );
  const keep = Effect.fn(function* keep(known: Held) {
    const database = yield* Option.match(known, { onNone: () => open, onSome: Effect.succeed });
    return [database, Option.some(database)] as const;
  });
  return SynchronizedRef.modifyEffect(held, keep);
};

/** @hime5 storage.vault-db.holder */
const holder = Effect.acquireRelease(SynchronizedRef.make<Held>(Option.none()), (held) =>
  SynchronizedRef.updateEffect(held, shut),
);

/** @hime5 storage.vault-db.vault-db-layer */
export const vaultDbLayer = Layer.effect(
  VaultDb,
  holder.pipe(Effect.map(reopening), Effect.map(over)),
);
