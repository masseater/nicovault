import { Schema } from "effect";
import { Query } from "effect/ui";

import { ImportJob } from "#/importing/index.ts";

/** @stability experimental */
export class WatchImport extends Query.StreamService<WatchImport>()("nicovault/WatchImport", {
  success: Schema.Option(ImportJob),
}) {}
