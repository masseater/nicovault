import { Effect, Schema } from "effect";
import type { HttpClient } from "effect/http";
import { Query } from "effect/ui";

import { SourceList, fetchMylists } from "#/niconico/index.ts";

/** @hime5 extension.read-mylists.unavailable */
const Unavailable = Schema.Literal("unavailable");

/** @stability experimental */
export class ReadMylists extends Query.Service<ReadMylists>()("nicovault/ReadMylists", {
  success: Schema.Array(SourceList.cases.Mylist),
  error: Unavailable,
  staleTime: "1 minute",
}) {}

/**
 * @hime5 extension.read-mylists.read-mylists-layer
 * @stability experimental
 */
export const readMylistsLayer = ReadMylists.toLayer(
  Effect.context<HttpClient.HttpClient>().pipe(
    Effect.map(
      (context) =>
        (): Effect.Effect<
          readonly (typeof SourceList.cases.Mylist.Type)[],
          typeof Unavailable.Type
        > =>
          fetchMylists().pipe(
            Effect.mapError(() => Unavailable.literal),
            Effect.provideContext(context),
          ),
    ),
  ),
);
