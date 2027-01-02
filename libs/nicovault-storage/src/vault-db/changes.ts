import { Array as Arr, Effect, Option, pipe } from "effect";

import { announce } from "./sync-channel.ts";
import type { Table } from "./tables.ts";
import { VaultDb } from "./vault-db.ts";
import type { Change } from "./vault-db.ts";

export const puts = <Row>({ keyOf, store }: Table<Row>, rows: readonly Row[]): readonly Change[] =>
  pipe(
    rows,
    Arr.map((value) => ({ _tag: "Put", store, key: keyOf(value), value }) as const),
  );

export const deletes = <Row>(
  { store }: Table<Row>,
  keys: readonly IDBValidKey[],
): readonly Change[] =>
  pipe(
    keys,
    Arr.map((key) => ({ _tag: "Delete", store, key }) as const),
  );

export const commit = Effect.fn(function* commit(changes: readonly Change[]) {
  const database = yield* VaultDb;
  yield* database.commit(changes);
  yield* pipe(
    changes,
    Arr.map(({ store }) => store),
    Arr.dedupe,
    announce,
  );
});

/** @hime5 storage.changes.reads-at-once */
const READS_AT_ONCE = { concurrency: 32 };

const inverseOf = Effect.fn(function* inverseOf({ key, store }: Change) {
  const database = yield* VaultDb;
  const stored = yield* database.row(store, key);
  return pipe(
    stored,
    Option.match({
      onNone: () => ({ _tag: "Delete", store, key }) as const,
      onSome: (value) => ({ _tag: "Put", store, key, value }) as const,
    }),
  );
});

export const commitUndoably = Effect.fn(function* commitUndoably(changes: readonly Change[]) {
  const undo: readonly Change[] = yield* Effect.forEach(changes, inverseOf, READS_AT_ONCE);
  yield* commit(changes);
  return undo;
});
