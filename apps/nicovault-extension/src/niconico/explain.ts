import { Effect, Option, Record, Schema, pipe } from "effect";
import { HttpClientResponse } from "effect/http";
import type { HttpClientError } from "effect/http";

import { isHeld, isPassing } from "./niconico-client.ts";
import { NiconicoFailed } from "./niconico-failed.ts";

/** @hime5 extension.own-mylist.unauthorized */
const UNAUTHORIZED = 401;

/** @hime5 extension.own-mylist.refusal */
const Refusal = Schema.Struct({ meta: Schema.Struct({ errorCode: Schema.String }) });

/** @hime5 extension.explain.reasons */
const REASONS: Readonly<Record<string, NiconicoFailed["reason"]>> = {
  REACHED_LIMIT_BY_MYLIST: "mylistFull",
  REACHED_LIMIT_BY_USER: "itemsFull",
  CREATE_LIMIT_EXCEEDED: "mylistsFull",
};

const codeIn = Effect.fn(function* codeIn(response: HttpClientResponse.HttpClientResponse) {
  const unexplained = Effect.succeed(String(response.status));
  return yield* response.pipe(
    HttpClientResponse.schemaBodyJson(Refusal),
    Effect.map(({ meta }) => meta.errorCode),
    Effect.catchTags({ HttpClientError: () => unexplained, SchemaError: () => unexplained }),
  );
});

const codeOf = ({ reason }: HttpClientError.HttpClientError): Effect.Effect<string> => {
  if ("response" in reason) {
    return codeIn(reason.response);
  }
  return Effect.succeed(reason.message);
};

const isLoggedOut = ({ reason }: HttpClientError.HttpClientError): boolean =>
  "response" in reason && reason.response.status === UNAUTHORIZED;

const reasonOf = (code: string): NiconicoFailed["reason"] =>
  pipe(
    REASONS,
    Record.get(code),
    Option.getOrElse(() => "unknown" as const),
  );

const refused = Effect.fn(function* refused(failure: HttpClientError.HttpClientError) {
  const { message } = failure;
  const code = yield* codeOf(failure);
  if (isLoggedOut(failure)) {
    return NiconicoFailed.make({
      reason: "loggedOut",
      code,
      message,
      isPassing: true,
      isHeld: false,
    });
  }
  return NiconicoFailed.make({
    reason: reasonOf(code),
    code,
    message,
    isPassing: isPassing(failure),
    isHeld: isHeld(failure),
  });
});

const unreadable = ({ message }: Readonly<{ message: string }>): NiconicoFailed =>
  NiconicoFailed.make({
    reason: "unknown",
    code: message,
    message,
    isPassing: false,
    isHeld: false,
  });

/**
 * @hime5 extension.explain.explaining
 * @stability unstable
 */
export const explaining = {
  HttpClientError: (error: HttpClientError.HttpClientError): Effect.Effect<never, NiconicoFailed> =>
    refused(error).pipe(Effect.flatMap(Effect.fail)),
  SchemaError: (error: Schema.SchemaError): NiconicoFailed => unreadable(error),
};
