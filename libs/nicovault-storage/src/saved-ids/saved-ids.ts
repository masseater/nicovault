import { Effect, Option, Stream } from "effect";

import type { ExtensionArea } from "#/extension-area/index.ts";
import { storedIds } from "#/stored-ids.ts";

/** @hime5 storage.saved-ids.saved-ids */
const savedIds = storedIds.values.pipe(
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
