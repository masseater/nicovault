import { Effect, Stream } from "effect";
import type { Option } from "effect";

import { SyncedFolder } from "#/synced-folder/index.ts";
import type { FolderState } from "#/synced-folder/index.ts";
import { WatchFolder } from "#/vault/page/session/index.ts";

/**
 * @hime5 extension.watch-folder.watch-folder-layer
 * @stability experimental
 */
export const watchFolderLayer = WatchFolder.toLayer(
  SyncedFolder.pipe(
    Effect.map(
      ({ states }) =>
        (): Stream.Stream<Option.Option<typeof FolderState.Type>> =>
          states.pipe(Stream.orDie),
    ),
  ),
);
