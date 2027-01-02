import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { ImportRequest } from "#/importing/index.ts";
import { tellWorker } from "#/worker-protocol/index.ts";

/** @hime5 extension.control-import.refused */
const Refused = Schema.Literal("取り込みを操作できませんでした");

/** @stability experimental */
export class ControlImport extends Command.Service<ControlImport>()("nicovault/ControlImport", {
  args: { request: ImportRequest },
  success: Schema.Void,
  error: Refused,
  mode: "queue",
}) {}

const controlled = ({
  request,
}: Readonly<{ request: typeof ImportRequest.Type }>): Effect.Effect<void, typeof Refused.Type> =>
  tellWorker({ _tag: "ControlImport", request }).pipe(
    Effect.asVoid,
    Effect.tapError(Effect.logWarning),
    Effect.mapError(() => Refused.literal),
  );

/**
 * @hime5 extension.control-import.control-import-layer
 * @stability experimental
 */
export const controlImportLayer = ControlImport.toLayer(Effect.succeed(controlled));
