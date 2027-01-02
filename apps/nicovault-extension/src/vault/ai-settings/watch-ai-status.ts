import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Stream } from "effect";

import { aiStatuses } from "#/judge/index.ts";
import type { AiStatus, PermissionGate } from "#/judge/index.ts";
import { WatchAiStatus } from "#/vault/session/index.ts";

/**
 * @hime5 extension.watch-ai-status.watch-ai-status-layer
 * @stability experimental
 */
export const watchAiStatusLayer = WatchAiStatus.toLayer(
  Effect.context<ExtensionArea | PermissionGate>().pipe(
    Effect.map(
      (context) => (): Stream.Stream<typeof AiStatus.Type> =>
        aiStatuses.pipe(Stream.provideContext(context), Stream.orDie),
    ),
  ),
);
