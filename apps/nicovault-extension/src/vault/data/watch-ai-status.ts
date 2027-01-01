import type { ExtensionArea } from "@nicovault/storage";
import { Effect, Stream } from "effect";
import { Query } from "effect/ui";

import { AiStatus, aiStatuses } from "#/judge/index.ts";
import type { PermissionGate } from "#/judge/index.ts";

/** @stability experimental */
export class WatchAiStatus extends Query.StreamService<WatchAiStatus>()("nicovault/WatchAiStatus", {
  success: AiStatus,
}) {}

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
