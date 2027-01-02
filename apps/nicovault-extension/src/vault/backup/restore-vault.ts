import { restoreBackup } from "@nicovault/storage";
import type { VaultDb } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { PageMessage } from "#/vault/session/index.ts";

/** @stability experimental */
export class RestoreVault extends Command.Service<RestoreVault>()("nicovault/RestoreVault", {
  args: { file: Schema.instanceOf(File) },
  success: PageMessage,
  mode: "queue",
}) {}

/**
 * @hime5 extension.restore-vault.restore-vault-layer
 * @stability experimental
 */
export const restoreVaultLayer = RestoreVault.toLayer(
  Effect.context<VaultDb | ExtensionArea>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* restored({ file }: Readonly<{ file: File }>) {
          const text = yield* Effect.tryPromise({
            try: () => file.text(),
            catch: () => "unreadable" as const,
          });
          const count = yield* restoreBackup(text);
          return PageMessage.RestoredBackup({ count });
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() =>
          PageMessage.FailedWork({ text: "NicoVault のバックアップとして読めませんでした" }),
        ),
        Effect.provideContext(context),
      ),
    ),
  ),
);
