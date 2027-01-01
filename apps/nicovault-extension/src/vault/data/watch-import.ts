import { ExtensionArea } from "@nicovault/storage";
import { Effect, Schema, Stream } from "effect";
import { Query } from "effect/ui";

import { ImportJob, jobsOf } from "#/importing/index.ts";

/** @hime5 extension.watch-import.found */
const Found = Schema.Option(ImportJob);

/** @stability experimental */
export class WatchImport extends Query.StreamService<WatchImport>()("nicovault/WatchImport", {
  success: Found,
}) {}

/**
 * @hime5 extension.watch-import.watch-import-layer
 * @stability experimental
 */
export const watchImportLayer = WatchImport.toLayer(
  ExtensionArea.pipe(
    Effect.map((area) => (): Stream.Stream<typeof Found.Type> => jobsOf(area).pipe(Stream.orDie)),
  ),
);
