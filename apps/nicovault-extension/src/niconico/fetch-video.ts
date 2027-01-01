import { recordFromWatch } from "@nicovault/core";
import { Series, WatchPayload } from "@nicovault/schema";
import { Clock, Effect, Schema } from "effect";
import { FetchHttpClient, HttpBody, HttpClientResponse } from "effect/http";

import { API, SITE, actionTrackId, apiClient, siteClient } from "./niconico-client.ts";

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
    return yield* Effect.fromNullishOr(data.series);
  },
  Effect.provideService(FetchHttpClient.RequestInit, { credentials: "omit" }),
  Effect.option,
);

/** @stability unstable */
export const fetchVideo = Effect.fn(function* fetchVideo(videoId: string) {
  const [watch, series] = yield* Effect.all(
    [
      watchAs("v3", videoId).pipe(Effect.catch(() => watchAs("v3_guest", videoId))),
      seriesOf(videoId),
    ],
    { concurrency: "unbounded" },
  );
  const at = yield* Clock.currentTimeMillis;
  return recordFromWatch({ watch: watch.data, series, at });
});
