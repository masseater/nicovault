import type { Vault } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Context, Effect, Layer, Stream } from "effect";
import type { Option } from "effect";

import type { MylistFollowing } from "#/mylist-following/index.ts";

import { allowFolder, chooseFolder } from "./folder-access.ts";
import { storedState } from "./folder-state.ts";
import type { FolderState } from "./folder-state.ts";
import { SyncFailed } from "./sync-failed.ts";
import { leaveFolder, syncFolder } from "./sync-folder.ts";

type Done<Value = void> = Effect.Effect<Value, SyncFailed>;

export class SyncedFolder extends Context.Service<
  SyncedFolder,
  Readonly<{
    states: Stream.Stream<Option.Option<typeof FolderState.Type>, SyncFailed>;
    choose: Done<Option.Option<number>>;
    allow: Done<Option.Option<number>>;
    leave: Done;
    sync: Done<Option.Option<number>>;
  }>
>()("nicovault-extension/synced-folder/synced-folder/SyncedFolder") {}

/** @hime5 nicovault-extension.synced-folder.synced-folder.needs */
type Needs = Vault | ExtensionArea | MylistFollowing;

const failed = (cause: unknown): SyncFailed => SyncFailed.make({ cause });

/** @hime5 extension.synced-folder.synced-folder-layer */
export const syncedFolderLayer = Layer.effect(
  SyncedFolder,
  Effect.context<Needs>().pipe(
    Effect.map((context) => {
      const bound = <Value, Failure>(ask: Effect.Effect<Value, Failure, Needs>): Done<Value> =>
        ask.pipe(Effect.mapError(failed), Effect.provideContext(context));
      return {
        states: storedState.values.pipe(Stream.mapError(failed), Stream.provideContext(context)),
        choose: bound(chooseFolder()),
        allow: bound(allowFolder()),
        leave: bound(leaveFolder()),
        sync: bound(syncFolder()),
      };
    }),
  ),
);
