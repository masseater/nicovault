import type {
  OverrideRecord,
  PredicateSpec,
  VerdictRecord,
  VideoRecord,
  ViewDefinition,
} from "@nicovault/schema";
import { Array as Arr, Context, Effect, Layer, Option, pipe } from "effect";
import type { Stream } from "effect";

import type { DatabaseFailed } from "#/idb-request/index.ts";

import { openedDatabase } from "./database.ts";
import type { Database } from "./database.ts";
import { rowsOf } from "./rows.ts";
import type { Rows } from "./rows.ts";
import { announce, mutations } from "./sync-channel.ts";
import { OVERRIDES, PREDICATES, VERDICTS, VIDEOS, VIEWS } from "./tables.ts";
import type { Change, StoreName } from "./tables.ts";

export class VaultDb extends Context.Service<
  VaultDb,
  Readonly<{
    videos: Rows<typeof VideoRecord.Type>;
    predicates: Rows<typeof PredicateSpec.Type>;
    views: Rows<typeof ViewDefinition.Type>;
    verdicts: Rows<typeof VerdictRecord.Type>;
    overrides: Rows<typeof OverrideRecord.Type>;
    commit: (changes: readonly Change[]) => Effect.Effect<void, DatabaseFailed>;
    commitUndoably: (
      changes: readonly Change[],
    ) => Effect.Effect<readonly Change[], DatabaseFailed>;
    mutations: Stream.Stream<readonly (typeof StoreName.Type)[]>;
  }>
>()("@nicovault/storage/vault/vault-db/vault-db/VaultDb") {}

/** @hime5 storage.vault-db.reads-at-once */
const READS_AT_ONCE = { concurrency: 32 };

const inverseIn =
  (database: Database) =>
  ({ key, store }: Change): Effect.Effect<Change, DatabaseFailed> =>
    database.row(store, key).pipe(
      Effect.map(
        Option.match({
          onNone: () => ({ _tag: "Delete", store, key }) as const,
          onSome: (value) => ({ _tag: "Put", store, key, value }) as const,
        }),
      ),
    );

const over = (database: Database): Context.Service.Shape<typeof VaultDb> => {
  const commit = Effect.fn(function* commit(changes: readonly Change[]) {
    yield* database.commit(changes);
    yield* pipe(
      changes,
      Arr.map(({ store }) => store),
      Arr.dedupe,
      announce,
    );
  });
  return {
    videos: rowsOf(database, VIDEOS),
    predicates: rowsOf(database, PREDICATES),
    views: rowsOf(database, VIEWS),
    verdicts: rowsOf(database, VERDICTS),
    overrides: rowsOf(database, OVERRIDES),
    commit,
    commitUndoably: Effect.fn(function* commitUndoably(changes) {
      const undo = yield* Effect.forEach(changes, inverseIn(database), READS_AT_ONCE);
      yield* commit(changes);
      return undo;
    }),
    mutations,
  };
};

/** @hime5 storage.vault-db.vault-db-layer */
export const vaultDbLayer = Layer.effect(VaultDb, openedDatabase.pipe(Effect.map(over)));
