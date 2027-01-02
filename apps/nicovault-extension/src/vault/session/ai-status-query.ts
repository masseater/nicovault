import { Query } from "effect/ui";

import { AiStatus } from "#/judge/index.ts";

/** @stability experimental */
export class WatchAiStatus extends Query.StreamService<WatchAiStatus>()("nicovault/WatchAiStatus", {
  success: AiStatus,
}) {}
