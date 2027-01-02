import { Effect, Option, pipe } from "effect";
import { Command } from "effect/ui";

import { SyncedFolder } from "#/synced-folder/index.ts";
import { FolderAct, PageMessage } from "#/vault/page/session/index.ts";

/** @stability experimental */
export class TendFolder extends Command.Service<TendFolder>()("nicovault/TendFolder", {
  args: { act: FolderAct },
  success: PageMessage,
  mode: "switch",
}) {}

/** @hime5 extension.tend-folder.nothing */
const NOTHING = 0;

const told = (restored: Option.Option<number>): typeof PageMessage.Type =>
  pipe(
    restored,
    Option.match({
      onNone: () => PageMessage.DidWork(),
      onSome: (count) => {
        if (count > NOTHING) {
          return PageMessage.RestoredBackup({ count });
        }
        return PageMessage.Told({ text: "フォルダと同期しました" });
      },
    }),
  );

/**
 * @hime5 extension.tend-folder.tend-folder-layer
 * @stability experimental
 */
export const tendFolderLayer = TendFolder.toLayer(
  SyncedFolder.pipe(
    Effect.map(({ allow, choose, leave }) => {
      const acts = {
        choose: choose.pipe(Effect.map(told)),
        allow: allow.pipe(Effect.map(told)),
        leave: leave.pipe(Effect.as(PageMessage.DidWork())),
      };
      return ({
        act,
      }: Readonly<{ act: typeof FolderAct.Type }>): Effect.Effect<typeof PageMessage.Type> =>
        acts[act].pipe(
          Effect.tapError(Effect.logWarning),
          Effect.orElseSucceed(() =>
            PageMessage.FailedWork({ text: "フォルダと同期できませんでした" }),
          ),
        );
    }),
  ),
);
