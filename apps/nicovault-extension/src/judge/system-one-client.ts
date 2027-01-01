import type { BundledDecisionTask } from "@nicovault/schema";
import type { StoredAiConfig } from "@nicovault/schema/ai-config";
import { Clock, Effect, Option, Predicate, Record, Schedule, Schema, pipe } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http";
import type { HttpClientError } from "effect/http";

import { JudgeFailed } from "./judge-failed.ts";
import { providerOf } from "./provider.ts";
import { RawAnswer, readAnswer } from "./read-answer.ts";

type Task = typeof BundledDecisionTask.Type;

type Config = typeof StoredAiConfig.Type;

/** @hime5 extension.system-one-client.patience */
const PATIENCE = "30 seconds";

/** @hime5 extension.system-one-client.retries */
const RETRIES = { schedule: Schedule.exponential("1 second"), times: 2 };

/** @hime5 extension.system-one-client.reasons */
const REASONS: Readonly<Record<string, JudgeFailed["reason"]>> = {
  "401": "unauthorized",
  "403": "unauthorized",
  "429": "busy",
  "502": "busy",
  "503": "busy",
};

/** @hime5 extension.system-one-client.answers */
const Answers = Schema.Record(Schema.String, RawAnswer);

/** @hime5 extension.system-one-client.answered */
const Answered = Schema.Union([
  Schema.Struct({ result: Schema.Struct({ answers: Answers }) }),
  Schema.Struct({ answers: Answers }),
]);

const failed = (reason: JudgeFailed["reason"]): JudgeFailed => JudgeFailed.make({ reason });

const reasonOf = (status: number): JudgeFailed["reason"] =>
  pipe(
    REASONS,
    Record.get(String(status)),
    Option.getOrElse(() => "rejected" as const),
  );

const requestOf = (
  { modelId }: Task,
  { cloudflare, typesafe }: Config,
): Option.Option<HttpClientRequest.HttpClientRequest> => {
  if (providerOf(modelId) === "typesafe") {
    return pipe(
      Option.fromNullishOr(typesafe),
      Option.map(({ apiKey }) =>
        HttpClientRequest.post("https://api.typesafe.ai/v1/systemone").pipe(
          HttpClientRequest.bearerToken(apiKey),
        ),
      ),
    );
  }
  return pipe(
    Option.fromNullishOr(cloudflare),
    Option.map(({ accountId, apiToken }) =>
      HttpClientRequest.post(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/cloudflare/${modelId}`,
      ).pipe(HttpClientRequest.bearerToken(apiToken)),
    ),
  );
};

const explained = ({ reason }: HttpClientError.HttpClientError): JudgeFailed => {
  if (Predicate.isTagged(reason, "StatusCodeError")) {
    return failed(reasonOf(reason.response.status));
  }
  return failed("unreachable");
};

const answersOf = (body: typeof Answered.Type): typeof Answers.Type => {
  if ("result" in body) {
    return body.result.answers;
  }
  return body.answers;
};

const sent = Effect.fn(
  function* sent(request: HttpClientRequest.HttpClientRequest) {
    const client = yield* HttpClient.HttpClient;
    const response = yield* client.execute(request);
    const accepted = yield* HttpClientResponse.filterStatusOk(response);
    return yield* accepted.pipe(HttpClientResponse.schemaBodyJson(Answered));
  },
  Effect.catchTags({
    HttpClientError: (error) => explained(error),
    SchemaError: () => failed("unreadable"),
  }),
  Effect.timeoutOrElse({ duration: PATIENCE, orElse: () => failed("busy") }),
  Effect.retry({ ...RETRIES, while: ({ reason }) => reason === "busy" }),
  Effect.provideService(FetchHttpClient.RequestInit, { credentials: "omit" }),
);

const verdictOf = Effect.fn(
  function* verdictOf(
    { hashes, modelId, questions, videoId }: Task,
    answers: typeof Answers.Type,
    name: string,
  ) {
    const question = yield* pipe(questions, Record.get(name), Effect.fromOption);
    const predicateHash = yield* pipe(hashes, Record.get(name), Effect.fromOption);
    const raw = yield* pipe(answers, Record.get(name), Effect.fromOption);
    const answer = yield* readAnswer(question, raw);
    const evaluatedAt = yield* Clock.currentTimeMillis;
    return { videoId, predicateHash, modelId, evaluatedAt, answer };
  },
  Effect.mapError(() => failed("unreadable")),
);

/** @stability unstable */
export const askSystemOne = Effect.fn(function* askSystemOne(task: Task, config: Config) {
  const { modelId, questions, state } = task;
  const request = yield* requestOf(task, config).pipe(
    Effect.fromOption,
    Effect.mapError(() => failed("unset")),
  );
  const body = yield* request.pipe(
    HttpClientRequest.bodyJson({ model: modelId, state, questions }),
    Effect.mapError(() => failed("rejected")),
  );
  const answers = yield* sent(body).pipe(Effect.map(answersOf));
  return yield* Effect.forEach(Record.keys(questions), (name) => verdictOf(task, answers, name), {
    concurrency: 1,
  });
});
