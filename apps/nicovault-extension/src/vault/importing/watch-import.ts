import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Schema, Stream } from "effect";
import type { Option } from "effect";
import { Query } from "effect/ui";

import { ImportJob, storedJob } from "#/importing/index.ts";

/** @stability experimental */
export class WatchImport extends Query.StreamService<WatchImport>()("nicovault/WatchImport", {
  success: Schema.Option(ImportJob),
}) {}

/**
 * @hime5 extension.watch-import.watch-import-layer
 * @stability experimental
 */
export const watchImportLayer = WatchImport.toLayer(
  Effect.context<ExtensionArea>().pipe(
    Effect.map(
      (context) => (): Stream.Stream<Option.Option<typeof ImportJob.Type>> =>
        storedJob.values.pipe(Stream.provideContext(context), Stream.orDie),
    ),
  ),
);
