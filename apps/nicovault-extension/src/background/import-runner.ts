import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Context, Effect, FiberHandle, Layer, Option, Schema, pipe } from "effect";
import type { HttpClient } from "effect/http";

import { callChrome } from "#/chrome/index.ts";
import {
  ImportHeld,
  ImportRequest,
  changeJob,
  isGoingOn,
  readJob,
  removeJob,
  runImport,
  startedFrom,
  writeJob,
} from "#/importing/index.ts";
import type { Job } from "#/importing/index.ts";

/** @hime5 extension.import-runner.alarm */
const ALARM = "import";

/** @hime5 extension.import-runner.every-minute */
const EVERY_MINUTE = { periodInMinutes: 1 };

/** @hime5 extension.import-runner.wake */
const wake = callChrome(() => chrome.alarms.create(ALARM, EVERY_MINUTE)).pipe(Effect.ignore);

/** @hime5 extension.import-runner.rest */
const rest = callChrome(() => chrome.alarms.clear(ALARM)).pipe(Effect.ignore);

/** @hime5 extension.import-runner.unsaved */
const UNSAVED = "ブラウザに保存できないため、取り込みを止めました";

const isHeld = Schema.is(ImportHeld);

const stoppedBy =
  (error: unknown) =>
  (job: Job): Job => {
    if (isHeld(error)) {
      return { ...job, status: "waiting" };
    }
    return { ...job, status: "paused", troubles: [...job.troubles, UNSAVED] };
  };

const work = Effect.fn(
  function* work(job: Job) {
    yield* runImport(job).pipe(Effect.catch((error) => pipe(error, stoppedBy, changeJob)));
    const left = yield* readJob;
    if (!pipe(left, Option.exists(isGoingOn))) {
      yield* rest;
    }
    return true;
  },
  Effect.orElseSucceed(() => false),
);

/** @hime5 nicovault-extension.background.import-runner.needs */
type Needs = VaultDb | ExtensionArea | HttpClient.HttpClient;

const goOnIn = Effect.fn(function* goOnIn(handle: FiberHandle.FiberHandle<boolean, never>) {
  const job = yield* readJob;
  if (Option.isSome(job) && isGoingOn(job.value)) {
    yield* wake;
    yield* FiberHandle.run(handle, work(job.value), { onlyIfMissing: true });
  }
});

const answerIn = Effect.fn(function* answerIn(
  handle: FiberHandle.FiberHandle<boolean, never>,
  request: typeof ImportRequest.Type,
) {
  yield* FiberHandle.clear(handle);
  const known = yield* readJob;
  yield* ImportRequest.match(request, {
    StartImport: (wanted) => writeJob(startedFrom(known, wanted)),
    PauseImport: () => changeJob((job) => ({ ...job, status: "paused" })),
    ResumeImport: () => changeJob((job) => ({ ...job, status: "running" })),
    DismissImport: () => removeJob,
  });
  yield* goOnIn(handle);
});

export class ImportRunner extends Context.Service<
  ImportRunner,
  Readonly<{
    goOn: Effect.Effect<void, Effect.Error<ReturnType<typeof goOnIn>>>;
    answer: (
      request: typeof ImportRequest.Type,
    ) => Effect.Effect<void, Effect.Error<ReturnType<typeof answerIn>>>;
  }>
>()("nicovault-extension/background/import-runner/ImportRunner") {}

/**
 * @hime5 extension.import-runner.import-runner-layer
 * @stability unstable
 */
export const importRunnerLayer = Layer.effect(
  ImportRunner,
  Effect.gen(function* running() {
    const handle = yield* FiberHandle.make<boolean, never>();
    const context = yield* Effect.context<Needs>();
    return {
      goOn: goOnIn(handle).pipe(Effect.provideContext(context)),
      answer: (request): ReturnType<ImportRunner["Service"]["answer"]> =>
        answerIn(handle, request).pipe(Effect.provideContext(context)),
    };
  }),
);

export const asImportRequest = Schema.decodeUnknownOption(ImportRequest);
