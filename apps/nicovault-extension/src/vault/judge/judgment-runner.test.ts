import { layer } from "@effect/vitest";
import { ALL_PENDING } from "@nicovault/schema";
import type { BundledDecisionTask } from "@nicovault/schema";
import { mintApprovalTicket } from "@nicovault/sorting";
import { hashOf } from "@nicovault/sorting/samples";
import { Vault } from "@nicovault/storage";
import { Option, Array as Arr, Deferred, Effect, Fiber, Redacted, Ref, Stream, pipe } from "effect";
import { expect } from "vite-plus/test";

import { FakeJudge, fakeJudge } from "./fake-judge.fixture.ts";
import { runApprovedBatch } from "./judgment-runner.ts";
import { storedConfig } from "./stored-ai-config.ts";

/** @hime5 nicovault-extension.judge.judgment-runner-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 extension.judgment-runner-test.secret */
const SECRET = "secret-token";

/** @hime5 extension.judgment-runner-test.task */
const TASK: typeof BundledDecisionTask.Type = {
  videoId: "sm9",
  modelId: "clef-flash",
  state: { title: "動画", tags: [], owner: NOTHING, series: NOTHING, description: "" },
  questions: { q0: { type: "noul", instructions: "Is it calm?" } },
  hashes: { q0: hashOf("a") },
  estimatedInputTokens: 10,
};

/** @hime5 extension.judgment-runner-test.jev-task */
const JEV_TASK: typeof BundledDecisionTask.Type = {
  ...TASK,
  modelId: "jev-1.14.0",
  hashes: { q0: hashOf("b") },
};

/** @hime5 extension.judgment-runner-test.keys-stored */
const keysStored = storedConfig.write({
  cloudflare: { accountId: "0123456789abcdef0123456789abcdef", apiToken: Redacted.make(SECRET) },
  typesafe: { apiKey: Redacted.make(SECRET) },
  concurrency: 1,
});

const run = Effect.fn(function* run(tasks: readonly (typeof BundledDecisionTask.Type)[]) {
  yield* runApprovedBatch(
    mintApprovalTicket({ plan: { viewId: "view", tasks }, mode: ALL_PENDING, approvedAt: 0 }),
  );
});

/** @hime5 extension.judgment-runner-test.stored-answers */
const storedAnswers = Vault.pipe(
  Effect.map(({ snapshots }) => snapshots),
  Stream.unwrap,
  Stream.runHead,
  Effect.flatMap(Effect.fromOption),
  Effect.map(({ verdicts }) =>
    pipe(
      verdicts,
      Arr.map(({ answer, modelId }) => [modelId, answer]),
    ),
  ),
);

layer(fakeJudge, { buildPerTest: true })("runApprovedBatch", (it) => {
  it.effect(
    "asks once for every missing origin and sends nothing when refused",
    Effect.fn(function* refused() {
      const { accepts, log, sent } = yield* FakeJudge;
      yield* keysStored;
      yield* Ref.set(accepts, false);
      const failure = yield* run([TASK, JEV_TASK]).pipe(Effect.flip);
      const asked = yield* Ref.get(log);
      const requests = yield* Ref.get(sent);

      expect(failure).toMatchObject({ reason: "denied" });
      expect(asked).toStrictEqual(["ask cloudflare+typesafe"]);
      expect(requests).toStrictEqual([]);
    }),
  );

  it.effect(
    "stores the answers of both providers",
    Effect.fn(function* answered() {
      const { answering, sent } = yield* FakeJudge;
      yield* keysStored;
      yield* Ref.set(answering, {
        status: 200,
        body: { result: { answers: { q0: { noul: 0.9 } } } },
        hangs: false,
      });
      yield* run([TASK]);
      yield* Ref.set(answering, { status: 200, body: { answers: { q0: 0.2 } }, hangs: false });
      yield* run([JEV_TASK]);
      const answers = yield* storedAnswers;
      const urls = yield* Ref.get(sent);

      expect(answers).toStrictEqual(
        expect.arrayContaining([
          ["clef-flash", { type: "noul", noul: 0.9 }],
          ["jev-1.14.0", { type: "noul", noul: 0.2 }],
        ]),
      );
      expect(urls).toStrictEqual([
        "https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/run/@cf/cloudflare/clef-flash",
        "https://api.typesafe.ai/v1/systemone",
      ]);
    }),
  );
});

layer(fakeJudge, { buildPerTest: true })("runApprovedBatch stopping", (it) => {
  it.effect(
    "aborts the request in flight when the run is interrupted",
    Effect.fn(function* aborted() {
      const { answering, arrived, log } = yield* FakeJudge;
      yield* keysStored;
      yield* Ref.set(answering, { status: 200, body: {}, hangs: true });
      const fiber = yield* run([TASK]).pipe(Effect.forkChild);
      yield* Deferred.await(arrived);
      yield* Fiber.interrupt(fiber);
      const events = yield* Ref.get(log);

      expect(events).toStrictEqual(["ask cloudflare", "aborted"]);
    }),
  );

  it.effect(
    "reports a refused key without showing it",
    Effect.fn(function* unauthorized() {
      const { answering } = yield* FakeJudge;
      yield* keysStored;
      yield* Ref.set(answering, { status: 401, body: {}, hangs: false });
      const failure = yield* run([TASK]).pipe(Effect.flip);

      expect(failure).toMatchObject({ reason: "unauthorized" });
      expect(String(failure)).not.toContain(SECRET);
    }),
  );
});
