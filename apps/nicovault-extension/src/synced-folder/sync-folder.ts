import { exclusively } from "@nicovault/storage/exclusively";
import { forgetFolder, readFolder } from "@nicovault/storage/kept-folder";
import { Effect, Option, pipe } from "effect";

import { restoreBackup, writeBackup } from "#/backup/index.ts";
import { callChrome } from "#/chrome/index.ts";

import { foreignFile } from "./folder-failed.ts";
import { storedState } from "./folder-state.ts";
import type { FolderState } from "./folder-state.ts";
import { fileIn, textOf, writeTo } from "./synced-file.ts";

/** @hime5 extension.sync-folder.never */
const NEVER = 0;

/** @hime5 extension.sync-folder.nothing */
const NOTHING = 0;

const note = Effect.fn(function* note(state: typeof FolderState.Type) {
  yield* storedState.write(state);
  const text = pipe(state.trouble, Option.match({ onNone: () => "", onSome: () => "!" }));
  yield* callChrome(() => chrome.action.setBadgeText({ text })).pipe(Effect.ignore);
});

const taken = Effect.fn(function* taken(folder: FileSystemDirectoryHandle, syncedAt: number) {
  const file = yield* fileIn(folder);
  if (Option.isNone(file) || file.value.lastModified === syncedAt) {
    return NOTHING;
  }
  const text = yield* textOf(file.value);
  return yield* restoreBackup(text).pipe(Effect.mapError(foreignFile));
});

const synced = Effect.fn(function* synced(folder: FileSystemDirectoryHandle) {
  const { name } = folder;
  const known = yield* storedState.read;
  const syncedAt = pipe(
    known,
    Option.match({ onNone: () => NEVER, onSome: (state) => state.syncedAt }),
  );
  return yield* Effect.gen(function* exchanged() {
    const count = yield* taken(folder, syncedAt);
    const text = yield* writeBackup();
    const writtenAt = yield* writeTo(folder, text);
    yield* note({ name, syncedAt: writtenAt, trouble: Option.none() });
    return Option.some(count);
  }).pipe(
    Effect.catchTag("FolderFailed", (failure) =>
      note({ name, syncedAt, trouble: Option.some(failure.reason) }).pipe(
        Effect.andThen(Effect.logWarning(failure)),
        Effect.as(Option.none()),
      ),
    ),
  );
});

export const syncFolder = Effect.fn(function* syncFolder() {
  const folder = yield* readFolder;
  return yield* Option.match(folder, {
    onNone: () => Effect.succeedNone,
    onSome: synced,
  });
}, exclusively("nicovault-folder"));

export const leaveFolder = Effect.fn(function* leaveFolder() {
  yield* forgetFolder;
  yield* storedState.remove;
  yield* callChrome(() => chrome.action.setBadgeText({ text: "" })).pipe(Effect.ignore);
}, exclusively("nicovault-folder"));
