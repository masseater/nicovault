import { Effect, Schema } from "effect";

import { WorkerRequest } from "./worker-request.ts";
import { WorkerResponse } from "./worker-response.ts";

const { Failed } = WorkerResponse.cases;

type Answerer<Failure, Needs> = (
  request: typeof WorkerRequest.Type,
) => Effect.Effect<typeof WorkerResponse.Type, Failure, Needs>;

export const answerWith =
  <Failure extends Readonly<{ message: string }>, Needs>(answer: Answerer<Failure, Needs>) =>
  (message: unknown): Effect.Effect<typeof WorkerResponse.Encoded, never, Needs> =>
    Schema.decodeUnknownEffect(WorkerRequest)(message).pipe(
      Effect.flatMap(answer),
      Effect.match({
        onSuccess: (response) => response,
        onFailure: (error) => Failed.make({ reason: error.message }),
      }),
      Effect.flatMap((response) => Schema.encodeEffect(WorkerResponse)(response)),
      Effect.orDie,
    );
