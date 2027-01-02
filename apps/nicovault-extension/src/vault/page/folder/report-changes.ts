import { Vault } from "@nicovault/storage";
import { Effect, Layer, Stream } from "effect";

import { tellWorker } from "#/worker-protocol/index.ts";

/** @hime5 extension.report-changes.quiet-for */
const QUIET_FOR = "500 millis";

/** @hime5 extension.report-changes.reporting */
const reporting = Vault.pipe(
  Effect.flatMap(({ changes }) =>
    Stream.make("opened").pipe(
      Stream.merge(changes),
      Stream.debounce(QUIET_FOR),
      Stream.runForEach(() =>
        tellWorker({ _tag: "SyncFolder" }).pipe(Effect.tapError(Effect.logWarning), Effect.ignore),
      ),
      Effect.forkScoped,
    ),
  ),
);

/**
 * @hime5 extension.report-changes.report-changes-layer
 * @stability experimental
 */
export const reportChangesLayer = Layer.effectDiscard(reporting);
