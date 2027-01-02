import { vaultLayer } from "@nicovault/storage";
import { freshOrigin } from "@nicovault/storage/samples";
import { Array as Arr, Context, Deferred, Effect, Layer, Ref, Schema, pipe } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";

import { PermissionGate } from "./permission-gate.ts";
import type { Provider } from "./provider.ts";

/** @hime5 extension.fake-judge.answering */
type Answering = Readonly<{ status: number; body: unknown; hangs: boolean }>;

/** @hime5 extension.fake-judge.replies-nothing */
const NOT_SET: Answering = { status: 500, body: {}, hangs: false };

export class FakeJudge extends Context.Service<
  FakeJudge,
  Readonly<{
    answering: Ref.Ref<Answering>;
    accepts: Ref.Ref<boolean>;
    granted: Ref.Ref<readonly Provider[]>;
    log: Ref.Ref<readonly string[]>;
    sent: Ref.Ref<readonly string[]>;
    arrived: Deferred.Deferred<boolean>;
  }>
>()("nicovault-extension/vault/judge/fake-judge.fixture/FakeJudge") {}

/** @hime5 extension.fake-judge.fake-judge-layer */
const fakeJudgeLayer = Layer.effect(
  FakeJudge,
  Effect.all(
    {
      answering: Ref.make(NOT_SET),
      accepts: Ref.make(true),
      granted: Ref.make<readonly Provider[]>([]),
      log: Ref.make<readonly string[]>([]),
      sent: Ref.make<readonly string[]>([]),
      arrived: Deferred.make<boolean>(),
    },
    { concurrency: 1 },
  ),
);

/** @hime5 extension.fake-judge.gate-layer */
const gateLayer = Layer.effect(
  PermissionGate,
  Effect.gen(function* gate() {
    const { accepts, granted, log } = yield* FakeJudge;
    return PermissionGate.of({
      granted: (provider) => Ref.get(granted).pipe(Effect.map((known) => known.includes(provider))),
      ask: Effect.fn(function* ask(providers) {
        const names = pipe(providers, Arr.join("+"));
        yield* Ref.update(log, Arr.append(`ask ${names}`));
        return yield* Ref.get(accepts);
      }),
      revoke: Ref.update(log, Arr.append("revoke")).pipe(Effect.as(true)),
    });
  }),
);

/** @hime5 extension.fake-judge.body-text */
const BodyText = Schema.fromJsonString(Schema.Unknown);

/** @hime5 extension.fake-judge.client-layer */
const clientLayer = Layer.effect(
  HttpClient.HttpClient,
  Effect.gen(function* client() {
    const { answering, arrived, log, sent } = yield* FakeJudge;
    return HttpClient.make(
      Effect.fn(function* reply(request) {
        yield* Ref.update(sent, Arr.append(request.url));
        const { body, hangs, status } = yield* Ref.get(answering);
        if (hangs) {
          yield* Deferred.succeed(arrived, true);
          return yield* Effect.never.pipe(
            Effect.onInterrupt(() => Ref.update(log, Arr.append("aborted"))),
          );
        }
        const text = yield* Schema.encodeEffect(BodyText)(body).pipe(Effect.orDie);
        return HttpClientResponse.fromWeb(request, new Response(text, { status }));
      }),
    );
  }),
);

/** @hime5 extension.fake-judge.fresh-vault */
const freshVault = vaultLayer.pipe(Layer.provideMerge(freshOrigin));

/**
 * @hime5 extension.fake-judge.ready-judge
 * @stability unstable
 */
export const fakeJudge = gateLayer.pipe(
  Layer.merge(clientLayer),
  Layer.provideMerge(fakeJudgeLayer),
  Layer.merge(freshVault),
);
