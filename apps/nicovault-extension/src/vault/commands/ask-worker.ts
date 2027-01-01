import { ContentResponse } from "@nicovault/schema";
import { Effect, Schema } from "effect";

import { callChrome } from "#/chrome/index.ts";
import { PageMessage } from "#/vault/state/index.ts";

export const askWorker = Effect.fn(function* askWorker(message: unknown) {
  const answer = yield* callChrome((): Promise<unknown> => chrome.runtime.sendMessage(message));
  yield* Schema.decodeUnknownEffect(ContentResponse.cases.Ok)(answer);
  return PageMessage.DidWork();
});
