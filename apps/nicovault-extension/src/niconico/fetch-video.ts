import { Series, WatchPayload } from "@nicovault/schema";
import { recordFromWatch } from "@nicovault/sorting";
import { Clock, Effect, Option, Schema, pipe } from "effect";
import { FetchHttpClient, HttpBody, HttpClientResponse } from "effect/http";
import type { HttpClientError } from "effect/http";

import {
  API,
  SITE,
  actionTrackId,
  apiClient,
  patiently,
  siteClient,
  statusOf,
} from "./niconico-client.ts";

/** @hime5 extension.fetch-video.watch-response */
const WatchResponse = Schema.Struct({ data: WatchPayload });

/** @hime5 extension.fetch-video.key-response */
const KeyResponse = Schema.Struct({
  data: Schema.Struct({ lazy: Schema.Struct({ authKey: Schema.String }) }),
});

/** @hime5 extension.fetch-video.series-response */
const SeriesResponse = Schema.Struct({
  data: Schema.Struct({ series: Schema.NullOr(Series) }),
});

const watchAs = Effect.fn(function* watchAs(version: string, videoId: string) {
  const client = yield* siteClient;
  const track = yield* actionTrackId;
  const response = yield* client.get(`${SITE}/api/watch/${version}/${videoId}`, {
    urlParams: { actionTrackId: track, noSideEffect: "true" },
  });
  return yield* response.pipe(HttpClientResponse.schemaBodyJson(WatchResponse));
});

const seriesOf = Effect.fn(
  function* seriesOf(videoId: string) {
    const client = yield* apiClient;
    const track = yield* actionTrackId;
    const opened = yield* client.post(`${API}/v4/watch/${videoId}`, {
      body: HttpBody.jsonUnsafe({ actionTrackId: track, asGuest: true }),
    });
    const key = yield* opened.pipe(HttpClientResponse.schemaBodyJson(KeyResponse));
    const lazy = yield* client.post(`${API}/v4/watch/lazy/${videoId}`, {
      body: HttpBody.jsonUnsafe({
        actionTrackId: track,
        keyToken: key.data.lazy.authKey,
        noSideEffect: true,
      }),
    });
    const { data } = yield* lazy.pipe(HttpClientResponse.schemaBodyJson(SeriesResponse));
    return Option.fromNullOr(data.series);
  },
  Effect.provideService(FetchHttpClient.RequestInit, { credentials: "omit" }),
  Effect.tapError(Effect.logDebug),
  Effect.orElseSucceed((): Option.Option<typeof Series.Type> => Option.none()),
);

const taggedError = Schema.TaggedError;

export class VideoGone extends taggedError<VideoGone, { readonly brand: unique symbol }>()(
  "VideoGone",
  { videoId: Schema.String },
) {}

/** @hime5 extension.fetch-video.not-found */
const NOT_FOUND = 404;

/** @hime5 extension.fetch-video.refusal */
const Refusal = Schema.Struct({ data: Schema.Struct({ reasonCode: Schema.String }) });

/** @hime5 extension.fetch-video.gone-reason */
const GONE_REASON = /DELETE|HIDDEN|PRIVATE/u;

const reasonIn = (error: HttpClientError.HttpClientError): Effect.Effect<string> => {
  const { reason } = error;
  if (!("response" in reason)) {
    return Effect.succeed("");
  }
  return reason.response.pipe(
    HttpClientResponse.schemaBodyJson(Refusal),
    Effect.map(({ data }) => data.reasonCode),
    Effect.catchTags({
      HttpClientError: () => Effect.succeed(""),
      SchemaError: () => Effect.succeed(""),
    }),
  );
};

const watchOf = Effect.fn(function* watchOf(videoId: string) {
  const asGuest = watchAs("v3_guest", videoId);
  return yield* watchAs("v3", videoId).pipe(
    Effect.catchTags({ HttpClientError: () => asGuest, SchemaError: () => asGuest }),
  );
}, patiently);

const readWatch = Effect.fn(function* readWatch(videoId: string) {
  return yield* watchOf(videoId).pipe(
    Effect.catchTag(
      "HttpClientError",
      Effect.fn(function* refused(error) {
        const reason = yield* reasonIn(error);
        const isMissing = pipe(statusOf(error), Option.contains(NOT_FOUND));
        if (isMissing || GONE_REASON.test(reason)) {
          return yield* VideoGone.make({ videoId });
        }
        return yield* error;
      }),
    ),
  );
});

/** @stability unstable */
export const fetchVideo = Effect.fn(function* fetchVideo(videoId: string) {
  const [watch, series] = yield* Effect.all([readWatch(videoId), seriesOf(videoId)], {
    concurrency: "unbounded",
  });
  const at = yield* Clock.currentTimeMillis;
  return recordFromWatch({ watch: watch.data, series, at });
});
