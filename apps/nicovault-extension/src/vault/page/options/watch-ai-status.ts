import { Effect, Stream } from "effect";
import { Query } from "effect/ui";

import { AiStatus, Judge } from "#/vault/judge/index.ts";

/** @stability experimental */
export class WatchAiStatus extends Query.StreamService<WatchAiStatus>()("nicovault/WatchAiStatus", {
  success: AiStatus,
}) {}

/**
 * @hime5 extension.watch-ai-status.watch-ai-status-layer
 * @stability experimental
 */
export const watchAiStatusLayer = WatchAiStatus.toLayer(
  Judge.pipe(
    Effect.map(
      ({ statuses }) =>
        (): Stream.Stream<typeof AiStatus.Type> =>
          statuses.pipe(Stream.orDie),
    ),
  ),
);
