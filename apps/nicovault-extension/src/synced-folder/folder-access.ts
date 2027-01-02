import { keepFolder, readFolder } from "@nicovault/storage/kept-folder";
import { Effect, Option, Predicate } from "effect";

import { folderFailed } from "./folder-failed.ts";
import { storedState } from "./folder-state.ts";
import { syncFolder } from "./sync-folder.ts";

/** @hime5 extension.folder-access.mode */
const EDITING = { mode: "readwrite" } as const;

declare global {
  function showDirectoryPicker(
    options: Readonly<{ id: string; mode: "readwrite"; startIn: "documents" }>,
  ): Promise<FileSystemDirectoryHandle>;
  interface FileSystemHandle {
    requestPermission: (descriptor: typeof EDITING) => Promise<PermissionState>;
  }
}

/** @hime5 extension.folder-access.where */
const WHERE = { ...EDITING, id: "nicovault", startIn: "documents" } as const;

const isCancelled = (cause: unknown): boolean =>
  Predicate.isError(cause) && cause.name === "AbortError";

const picked = Effect.fn(
  function* picked() {
    if (!("showDirectoryPicker" in globalThis)) {
      return yield* folderFailed("the browser cannot choose a folder");
    }
    const folder = yield* Effect.tryPromise({
      try: () => globalThis.showDirectoryPicker(WHERE),
      catch: folderFailed,
    });
    return Option.some(folder);
  },
  Effect.catchIf(
    ({ cause }) => isCancelled(cause),
    () => Effect.succeedNone,
  ),
);

export const chooseFolder = Effect.fn(function* chooseFolder() {
  const folder = yield* picked();
  if (Option.isNone(folder)) {
    return Option.none<number>();
  }
  yield* keepFolder(folder.value);
  yield* storedState.remove;
  return yield* syncFolder();
});

export const allowFolder = Effect.fn(function* allowFolder() {
  const folder = yield* readFolder;
  if (Option.isSome(folder)) {
    yield* Effect.tryPromise({
      try: () => folder.value.requestPermission(EDITING),
      catch: folderFailed,
    });
  }
  return yield* syncFolder();
});
