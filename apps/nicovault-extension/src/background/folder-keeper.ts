import { Vault } from "@nicovault/storage";
import { Context, Effect, Layer, Queue, Stream } from "effect";

import { SyncedFolder } from "#/synced-folder/index.ts";

/** @hime5 extension.folder-keeper.quiet-for */
const QUIET_FOR = "2 seconds";

export class FolderKeeper extends Context.Service<
  FolderKeeper,
  Readonly<{ syncSoon: Effect.Effect<boolean> }>
>()("nicovault-extension/background/folder-keeper/FolderKeeper") {}

/**
 * @hime5 extension.folder-keeper.folder-keeper-layer
 * @stability unstable
 */
export const folderKeeperLayer = Layer.effect(
  FolderKeeper,
  Effect.gen(function* keeping() {
    const { changes } = yield* Vault;
    const { sync } = yield* SyncedFolder;
    const asked = yield* Queue.unbounded<string>();
    yield* Stream.fromQueue(asked).pipe(
      Stream.merge(changes),
      Stream.debounce(QUIET_FOR),
      Stream.runForEach(() => sync.pipe(Effect.tapError(Effect.logWarning), Effect.ignore)),
      Effect.forkScoped,
    );
    return { syncSoon: Queue.offer(asked, "asked") };
  }),
);
