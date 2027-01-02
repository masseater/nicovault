import { Array as Arr, Effect, Option, Order, Schema, Stream, pipe } from "effect";

import { storedValue } from "#/extension-area/index.ts";
import type { ExtensionArea } from "#/extension-area/index.ts";

/** @hime5 storage.saved-ids.stored */
const stored = storedValue("savedIds", Schema.Array(Schema.String));

export const writeSavedIds = Effect.fn(function* writeSavedIds(ids: readonly string[]) {
  yield* stored.write(
    pipe(
      ids,
      Arr.sortWith((videoId) => videoId, Order.String),
    ),
  );
});

/** @hime5 storage.saved-ids.saved-ids */
const savedIds = stored.values.pipe(
  Stream.map(
    Option.match({
      onNone: (): ReadonlySet<string> => new Set(),
      onSome: (ids) => new Set(ids),
    }),
  ),
);

/** @hime5 storage.saved-ids.watch-saved-ids */
export const watchSavedIds = Effect.context<ExtensionArea>().pipe(
  Effect.map((context) => savedIds.pipe(Stream.provideContext(context))),
);
