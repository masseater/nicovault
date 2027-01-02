import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Stream } from "effect";
import type { Option } from "effect";

import { storedJob } from "#/importing/index.ts";
import type { Job } from "#/importing/index.ts";
import { WatchImport } from "#/vault/session/index.ts";

/**
 * @hime5 extension.watch-import.watch-import-layer
 * @stability experimental
 */
export const watchImportLayer = WatchImport.toLayer(
  Effect.context<ExtensionArea>().pipe(
    Effect.map(
      (context) => (): Stream.Stream<Option.Option<Job>> =>
        storedJob.values.pipe(Stream.provideContext(context), Stream.orDie),
    ),
  ),
);
