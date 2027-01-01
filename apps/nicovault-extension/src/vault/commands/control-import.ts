import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { ImportRequest } from "#/importing/index.ts";
import { PageMessage } from "#/vault/state/index.ts";

import { askWorker } from "./ask-worker.ts";

/** @stability experimental */
export class ControlImport extends Command.Service<ControlImport>()("nicovault/ControlImport", {
  args: { request: ImportRequest },
  success: PageMessage,
  mode: "queue",
}) {}

const controlled = Effect.fn(
  function* controlled({ request }: Readonly<{ request: typeof ImportRequest.Type }>) {
    const message = yield* Schema.encodeEffect(ImportRequest)(request);
    return yield* askWorker(message);
  },
  Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "取り込みを操作できませんでした" })),
);

/**
 * @hime5 extension.control-import.control-import-layer
 * @stability experimental
 */
export const controlImportLayer = ControlImport.toLayer(Effect.succeed(controlled));
