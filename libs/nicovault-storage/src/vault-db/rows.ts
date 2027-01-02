import { Array as Arr, Effect, Option, Schema, pipe } from "effect";

import type { DatabaseFailed } from "#/idb-request/index.ts";

import type { Database } from "./database.ts";
import type { Change, Table } from "./tables.ts";

export type Rows<Row> = Readonly<{
  row: (key: IDBValidKey) => Effect.Effect<Option.Option<Row>, DatabaseFailed>;
  rowLike: (row: Row) => Effect.Effect<Option.Option<Row>, DatabaseFailed>;
  every: Effect.Effect<readonly Row[], DatabaseFailed | Schema.SchemaError>;
  readable: Effect.Effect<readonly Row[], DatabaseFailed>;
  keys: Effect.Effect<readonly IDBValidKey[], DatabaseFailed>;
  keysBy: (
    index: string,
    key: IDBValidKey,
  ) => Effect.Effect<readonly IDBValidKey[], DatabaseFailed>;
  puts: (rows: readonly Row[]) => readonly Change[];
  deletes: (keys: readonly IDBValidKey[]) => readonly Change[];
}>;

const readableOf =
  <Row>(schema: Table<Row>["schema"]) =>
  (rows: readonly unknown[]): readonly Row[] => {
    const decode = Schema.decodeOption(schema);
    return pipe(
      rows,
      Schema.decodeOption(Schema.Array(schema)),
      Option.getOrElse(() =>
        pipe(
          rows,
          Arr.map((row) => decode(row)),
          Arr.getSomes,
        ),
      ),
    );
  };

export const rowsOf = <Row>(
  database: Database,
  { keyOf, schema, store }: Table<Row>,
): Rows<Row> => {
  const decode = Schema.decodeOption(schema);
  const row: Rows<Row>["row"] = (key) =>
    database.row(store, key).pipe(Effect.map(Option.flatMap(decode)));
  const stored = database.rows(store);
  return {
    row,
    rowLike: (wanted) => row(keyOf(wanted)),
    every: stored.pipe(Effect.flatMap((rows) => Schema.decodeEffect(Schema.Array(schema))(rows))),
    readable: stored.pipe(Effect.map(readableOf(schema))),
    keys: database.keys(store),
    keysBy: (name, key) => database.keysIn({ store, name, key }),
    puts: (rows) =>
      pipe(
        rows,
        Arr.map((value) => ({ _tag: "Put", store, key: keyOf(value), value }) as const),
      ),
    deletes: (keys) =>
      pipe(
        keys,
        Arr.map((key) => ({ _tag: "Delete", store, key }) as const),
      ),
  };
};
