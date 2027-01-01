import { Array as Arr, Effect, Option, Order, Schema, Stream, flow, pipe } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import { ExtensionArea } from "./extension-area.ts";

/** @hime5 storage.saved-ids.key */
const SAVED_IDS_KEY = "savedIds";

/** @hime5 storage.saved-ids.schema */
const SavedIds = Schema.Array(Schema.String);

const decoded: (stored: unknown) => ReadonlySet<string> = flow(
  Schema.decodeUnknownOption(SavedIds),
  Option.match({ onNone: () => new Set<string>(), onSome: (ids) => new Set(ids) }),
);

export const writeSavedIds = Effect.fn(function* writeSavedIds(ids: readonly string[]) {
  const area = yield* ExtensionArea;
  const sorted = pipe(
    ids,
    Arr.sortWith((videoId) => videoId, Order.String),
  );
  yield* area.write(SAVED_IDS_KEY, sorted);
});

export const savedIdsOf = (
  area: ExtensionArea["Service"],
): Stream.Stream<ReadonlySet<string>, AreaFailed> =>
  pipe(
    area.changes(SAVED_IDS_KEY),
    Stream.merge(Stream.make(SAVED_IDS_KEY)),
    Stream.mapEffect((key) => area.read(key), { concurrency: 1 }),
    Stream.map(decoded),
  );
