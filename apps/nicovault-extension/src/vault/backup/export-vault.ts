import { ViewDefinition } from "@nicovault/schema";
import { exportBackup, saveViews } from "@nicovault/storage";
import type { VaultDb } from "@nicovault/storage";
import { Clock, Effect, Schema } from "effect";
import { Command } from "effect/ui";
import { HtmlFiles } from "effect/ui/html";

import { PageMessage } from "#/vault/session/index.ts";
import { DAY_FORMAT } from "#/vault/shown-values.ts";

/** @stability experimental */
export class ExportVault extends Command.Service<ExportVault>()("nicovault/ExportVault", {
  args: { views: Schema.Array(ViewDefinition) },
  success: PageMessage,
}) {}

/**
 * @hime5 extension.export-vault.export-vault-layer
 * @stability experimental
 */
export const exportVaultLayer = ExportVault.toLayer(
  Effect.context<VaultDb>().pipe(
    Effect.map((context) =>
      Effect.fn(
        function* exported({
          views,
        }: Readonly<{ views: readonly (typeof ViewDefinition.Type)[] }>) {
          yield* saveViews(views);
          const text = yield* exportBackup();
          const exportedAt = yield* Clock.currentTimeMillis;
          const file = new File([text], `nicovault-${DAY_FORMAT.format(exportedAt)}.json`, {
            type: "application/json",
          });
          yield* HtmlFiles.download(file);
          return PageMessage.DidWork();
        },
        Effect.tapError(Effect.logWarning),
        Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "書き出せませんでした" })),
        Effect.provideContext(context),
      ),
    ),
  ),
);
