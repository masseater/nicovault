import { Schema } from "effect";
import { Query } from "effect/ui";

import { FolderState } from "#/synced-folder/index.ts";

/** @stability experimental */
export class WatchFolder extends Query.StreamService<WatchFolder>()("nicovault/WatchFolder", {
  success: Schema.Option(FolderState),
}) {}
