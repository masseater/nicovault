import { Effect } from "effect";
import type { Option } from "effect";

import { folderFailed } from "./folder-failed.ts";
import type { FolderFailed } from "./folder-failed.ts";
import { Trouble } from "./folder-state.ts";

/** @hime5 extension.synced-file.name */
const NAME = "nicovault.json";

const called = <Value>(call: () => Promise<Value>): Effect.Effect<Value, FolderFailed> =>
  Effect.tryPromise({ try: call, catch: folderFailed });

const handleIn = (
  folder: FileSystemDirectoryHandle,
  create: boolean,
): Effect.Effect<FileSystemFileHandle, FolderFailed> =>
  called(() => folder.getFileHandle(NAME, { create }));

export const fileIn = (
  folder: FileSystemDirectoryHandle,
): Effect.Effect<Option.Option<File>, FolderFailed> =>
  handleIn(folder, false).pipe(
    Effect.flatMap((handle) => called(() => handle.getFile())),
    Effect.asSome,
    Effect.catchIf(
      ({ reason }) => reason === Trouble.enums.missing,
      () => Effect.succeedNone,
    ),
  );

export const textOf = (file: File): Effect.Effect<string, FolderFailed> =>
  called(() => file.text());

export const writeTo = Effect.fn(function* writeTo(
  folder: FileSystemDirectoryHandle,
  text: string,
) {
  const handle = yield* handleIn(folder, true);
  const writing = yield* called(() => handle.createWritable());
  yield* called(() => writing.write(text)).pipe(
    Effect.tapError(() => called(() => writing.abort())),
  );
  yield* called(() => writing.close());
  const { lastModified } = yield* called(() => handle.getFile());
  return lastModified;
});
