import { Effect, Schema } from "effect";
import type { Option } from "effect";

import { settled } from "#/idb-request/index.ts";
import type { DatabaseFailed } from "#/idb-request/index.ts";

/** @hime5 storage.kept-folder.database */
const DATABASE = "nicovault-folder";

/** @hime5 storage.kept-folder.store */
const STORE = "folders";

/** @hime5 storage.kept-folder.key */
const KEY = "synced";

const asFolder = Schema.decodeUnknownOption(Schema.instanceOf(FileSystemDirectoryHandle));

/** @hime5 storage.kept-folder.database-opened */
const opened = Effect.acquireRelease(
  settled(() => {
    const request = globalThis.indexedDB.open(DATABASE);
    request.addEventListener("upgradeneeded", () => {
      request.result.createObjectStore(STORE);
    });
    return request;
  }),
  (database) =>
    Effect.sync(() => {
      database.close();
    }),
);

const asked = Effect.fn(function* asked<Value>(
  mode: IDBTransactionMode,
  ask: (folders: IDBObjectStore) => IDBRequest<Value>,
) {
  const database = yield* opened;
  return yield* settled(() => ask(database.transaction(STORE, mode).objectStore(STORE)));
}, Effect.scoped);

/**
 * @hime5 storage.kept-folder.read-folder
 * @stability unstable
 */
export const readFolder: Effect.Effect<
  Option.Option<FileSystemDirectoryHandle>,
  DatabaseFailed
> = asked("readonly", (folders): IDBRequest<unknown> => folders.get(KEY)).pipe(
  Effect.map(asFolder),
);

/** @stability unstable */
export const keepFolder = (
  folder: FileSystemDirectoryHandle,
): Effect.Effect<void, DatabaseFailed> =>
  asked("readwrite", (folders) => folders.put(folder, KEY)).pipe(Effect.asVoid);

/**
 * @hime5 storage.kept-folder.forget-folder
 * @stability unstable
 */
export const forgetFolder: Effect.Effect<void, DatabaseFailed> = asked("readwrite", (folders) =>
  folders.delete(KEY),
);
