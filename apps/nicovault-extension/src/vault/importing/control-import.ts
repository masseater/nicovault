import { Effect } from "effect";
import { Command } from "effect/ui";

import { ImportRequest } from "#/importing/index.ts";
import { PageMessage } from "#/vault/session/index.ts";
import { tellWorker } from "#/worker-protocol/index.ts";

/** @stability experimental */
export class ControlImport extends Command.Service<ControlImport>()("nicovault/ControlImport", {
  args: { request: ImportRequest },
  success: PageMessage,
  mode: "queue",
}) {}

const controlled = ({
  request,
}: Readonly<{ request: typeof ImportRequest.Type }>): Effect.Effect<typeof PageMessage.Type> =>
  tellWorker({ _tag: "ControlImport", request }).pipe(
    Effect.as(PageMessage.DidWork()),
    Effect.tapError(Effect.logWarning),
    Effect.orElseSucceed(() => PageMessage.FailedWork({ text: "取り込みを操作できませんでした" })),
  );

/**
 * @hime5 extension.control-import.control-import-layer
 * @stability experimental
 */
export const controlImportLayer = ControlImport.toLayer(Effect.succeed(controlled));
