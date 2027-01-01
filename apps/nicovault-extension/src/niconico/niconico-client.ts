import { Clock, Effect, Layer, Option, Predicate, Random, Schedule, pipe } from "effect";
import { FetchHttpClient, HttpClient, HttpClientError, HttpClientRequest } from "effect/http";

/** @hime5 extension.niconico-client.site */
export const SITE = "https://www.nicovideo.jp";

/** @hime5 extension.niconico-client.api */
export const API = "https://nvapi.nicovideo.jp";

/** @hime5 extension.niconico-client.frontend-headers */
const FRONTEND_HEADERS = {
  "X-Frontend-Id": "6",
  "X-Frontend-Version": "0",
};

/** @hime5 extension.niconico-client.api-headers */
const API_HEADERS = { ...FRONTEND_HEADERS, "X-Request-With": SITE };

/** @hime5 extension.niconico-client.track-range */
const TRACK_RANGE = { least: 1_000_000_000, most: 9_999_999_999 };

/**
 * @hime5 extension.niconico-client.niconico-layer
 * @stability unstable
 */
export const niconicoLayer = FetchHttpClient.layer.pipe(
  Layer.merge(Layer.succeed(FetchHttpClient.RequestInit, { credentials: "include" })),
  Layer.merge(Layer.succeed(HttpClient.TracerPropagationEnabled, false)),
);

const clientWith = (
  headers: Readonly<Record<string, string>>,
): Effect.Effect<
  HttpClient.HttpClient.With<HttpClientError.HttpClientError>,
  never,
  HttpClient.HttpClient
> => {
  const withHeaders = HttpClientRequest.setHeaders(headers);
  return HttpClient.HttpClient.pipe(
    Effect.map(HttpClient.filterStatusOk),
    Effect.map(HttpClient.mapRequest(withHeaders)),
  );
};

/**
 * @hime5 extension.niconico-client.site-client
 * @stability unstable
 */
export const siteClient = clientWith(FRONTEND_HEADERS);

/**
 * @hime5 extension.niconico-client.api-client
 * @stability unstable
 */
export const apiClient = clientWith(API_HEADERS);

/** @hime5 extension.niconico-client.timed-out */
const TIMED_OUT = 408;

/** @hime5 extension.niconico-client.too-many */
const TOO_MANY = 429;

/** @hime5 extension.niconico-client.server-failed */
const SERVER_FAILED = 500;

/** @hime5 extension.niconico-client.retries */
const RETRIES = 3;

export const statusOf = (error: unknown): Option.Option<number> => {
  if (HttpClientError.isHttpClientError(error) && "response" in error.reason) {
    return Option.some(error.reason.response.status);
  }
  return Option.none();
};

export const isPassing = (error: unknown): boolean =>
  HttpClientError.isHttpClientError(error) &&
  pipe(
    statusOf(error),
    Option.match({
      onNone: () => Predicate.isTagged(error.reason, "TransportError"),
      onSome: (status) => status === TIMED_OUT || status === TOO_MANY || status >= SERVER_FAILED,
    }),
  );

export const isHeld = (error: unknown): boolean =>
  isPassing(error) &&
  pipe(
    statusOf(error),
    Option.match({ onNone: () => true, onSome: (status) => status < SERVER_FAILED }),
  );

export const patiently = <Value, Failure, Needs>(
  ask: Effect.Effect<Value, Failure, Needs>,
): Effect.Effect<Value, Failure, Needs> =>
  ask.pipe(
    Effect.retry({ times: RETRIES, schedule: Schedule.exponential("1 second"), while: isPassing }),
  );

/** @hime5 extension.niconico-client.action-track-id */
export const actionTrackId = Effect.gen(function* actionTrackId() {
  const now = yield* Clock.currentTimeMillis;
  const digits = yield* Random.nextIntBetween(TRACK_RANGE.least, TRACK_RANGE.most);
  return `${String(digits)}_${String(now)}`;
});
