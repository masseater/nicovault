import type { Vault } from "@nicovault/storage";
import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { restoreBackup } from "#/backup/index.ts";
import type { MylistFollowing } from "#/mylist-following/index.ts";

import { OptionsMessage } from "./options-message.ts";

/** @stability experimental */
export class RestoreVault extends Command.Service<RestoreVault>()("nicovault/RestoreVault", {
  args: { file: Schema.instanceOf(File) },
  success: OptionsMessage,
  mode: "queue",
}) {}

/**
 * @hime5 extension.restore-vault.restore-vault-layer
 * @stability experimental
 */
export const restoreVaultLayer = RestoreVault.toLayer(
  Effect.context<Vault | MylistFollowing>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* restored({ file }: Readonly<{ file: File }>) {
          const text = yield* Effect.tryPromise({
            try: () => file.text(),
            catch: () => "unreadable" as const,
          });
          const count = yield* restoreBackup(text).pipe(Effect.provideContext(context));
          return OptionsMessage.Restored({ count });
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() =>
          OptionsMessage.Failed({ text: "NicoVault のバックアップとして読めませんでした" }),
        ),
      ),
    ),
  ),
);
