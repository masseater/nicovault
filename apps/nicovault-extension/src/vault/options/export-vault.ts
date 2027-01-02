import { Vault } from "@nicovault/storage";
import { Clock, Effect } from "effect";
import { Command } from "effect/ui";
import { HtmlFiles } from "effect/ui/html";

import { DAY_FORMAT } from "#/vault/shown-values.ts";

import { OptionsMessage } from "./options-message.ts";

/** @stability experimental */
export class ExportVault extends Command.Service<ExportVault>()("nicovault/ExportVault", {
  args: {},
  success: OptionsMessage,
}) {}

/**
 * @hime5 extension.export-vault.export-vault-layer
 * @stability experimental
 */
export const exportVaultLayer = ExportVault.toLayer(
  Vault.pipe(
    Effect.map(({ backup }) =>
      Effect.fn(
        function* exported() {
          const text = yield* backup.write;
          const exportedAt = yield* Clock.currentTimeMillis;
          const file = new File([text], `nicovault-${DAY_FORMAT.format(exportedAt)}.json`, {
            type: "application/json",
          });
          yield* HtmlFiles.download(file);
          return OptionsMessage.DidWork();
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() => OptionsMessage.Failed({ text: "書き出せませんでした" })),
      ),
    ),
  ),
);
