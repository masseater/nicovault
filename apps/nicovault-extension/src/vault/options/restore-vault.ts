import { Vault } from "@nicovault/storage";
import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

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
  Vault.pipe(
    Effect.map(({ backup }) =>
      Effect.fn(
        function* restored({ file }: Readonly<{ file: File }>) {
          const text = yield* Effect.tryPromise({
            try: () => file.text(),
            catch: () => "unreadable" as const,
          });
          const count = yield* backup.restore(text);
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
