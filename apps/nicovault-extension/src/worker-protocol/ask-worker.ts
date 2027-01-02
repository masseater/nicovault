import { Effect, Schema } from "effect";

import { callChrome } from "#/chrome/index.ts";

import { WorkerRequest } from "./worker-request.ts";
import { WorkerResponse } from "./worker-response.ts";

const asked = Effect.fn(function* asked(request: typeof WorkerRequest.Type) {
  const message = yield* Schema.encodeEffect(WorkerRequest)(request);
  return yield* callChrome((): Promise<unknown> => chrome.runtime.sendMessage(message));
});

const { Done, Place, Views } = WorkerResponse.cases;

export const tellWorker = Effect.fn(function* tellWorker(request: typeof WorkerRequest.Type) {
  const answer = yield* asked(request);
  yield* Schema.decodeUnknownEffect(Done)(answer);
});

export const askViews = Effect.fn(function* askViews(
  request: Extract<typeof WorkerRequest.Type, { _tag: "ListViews" | "CreateView" }>,
) {
  const answer = yield* asked(request);
  const { views } = yield* Schema.decodeUnknownEffect(Views)(answer);
  return views;
});

export const askPlace = Effect.fn(function* askPlace(videoId: string) {
  const answer = yield* asked({ _tag: "FindPlace", videoId });
  const { place } = yield* Schema.decodeUnknownEffect(Place)(answer);
  return place;
});
