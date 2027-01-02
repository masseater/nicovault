import { Array as Arr, Effect, Option, Schema, pipe } from "effect";

import type { DatabaseFailed } from "./database-failed.ts";
import type { Table } from "./tables.ts";
import { VaultDb } from "./vault-db.ts";

export const rowOf = <Row>(
  { schema, store }: Table<Row>,
  key: IDBValidKey,
): Effect.Effect<Option.Option<Row>, DatabaseFailed, VaultDb> => {
  const decode = Schema.decodeOption(schema);
  return VaultDb.pipe(
    Effect.flatMap((database) => database.row(store, key)),
    Effect.map(Option.flatMap(decode)),
  );
};

const storedIn = <Row>({
  store,
}: Table<Row>): Effect.Effect<readonly unknown[], DatabaseFailed, VaultDb> =>
  VaultDb.pipe(Effect.flatMap((database) => database.rows(store)));

export const everyRowOf = <Row>(
  table: Table<Row>,
): Effect.Effect<readonly Row[], DatabaseFailed | Schema.SchemaError, VaultDb> =>
  storedIn(table).pipe(
    Effect.flatMap((rows) => Schema.decodeEffect(Schema.Array(table.schema))(rows)),
  );

export const readableRowsOf = <Row>(
  table: Table<Row>,
): Effect.Effect<readonly Row[], DatabaseFailed, VaultDb> => {
  const decodeAll = Schema.decodeOption(Schema.Array(table.schema));
  const decode = Schema.decodeOption(table.schema);
  return storedIn(table).pipe(
    Effect.map((rows) =>
      pipe(
        decodeAll(rows),
        Option.getOrElse(() =>
          pipe(
            rows,
            Arr.map((row) => decode(row)),
            Arr.getSomes,
          ),
        ),
      ),
    ),
  );
};
