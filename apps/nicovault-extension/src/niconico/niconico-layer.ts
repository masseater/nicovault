import { Effect, Layer, Stream } from "effect";
import type { HttpClient } from "effect/http";

import { fetchLikedAt } from "./fetch-likes.ts";
import { videosIn } from "./fetch-lists.ts";
import { fetchVideo } from "./fetch-video.ts";
import { createMylist, fetchMylists, putInMylist, takeOutOfMylist } from "./mylists.ts";
import { clientLayer } from "./niconico-client.ts";
import type { NiconicoFailed } from "./niconico-failed.ts";
import { Niconico } from "./niconico.ts";
import type { Listed } from "./niconico.ts";

/** @hime5 extension.niconico-layer.niconico-layer */
export const niconicoLayer = Layer.effect(
  Niconico,
  Effect.context<HttpClient.HttpClient>().pipe(
    Effect.map((context) => {
      const bound =
        <Wants extends readonly unknown[], Value, Failure>(
          ask: (...wants: Wants) => Effect.Effect<Value, Failure, HttpClient.HttpClient>,
        ) =>
        (...wants: Wants): Effect.Effect<Value, Failure> =>
          ask(...wants).pipe(Effect.provideContext(context));
      return {
        video: bound(fetchVideo),
        likedAt: bound(fetchLikedAt),
        videosIn: (source): Stream.Stream<Listed, NiconicoFailed> =>
          videosIn(source).pipe(Stream.provideContext(context)),
        mylists: {
          all: bound(fetchMylists)(),
          create: bound(createMylist),
          put: bound(putInMylist),
          takeOut: bound(takeOutOfMylist),
        },
      };
    }),
  ),
).pipe(Layer.provide(clientLayer));
