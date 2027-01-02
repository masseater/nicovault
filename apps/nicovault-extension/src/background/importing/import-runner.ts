import type { Vault } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Context, Effect, FiberHandle, Layer, Option, Schema, pipe } from "effect";

import { callChrome } from "#/chrome/index.ts";
import { storedJob } from "#/importing/index.ts";
import type { ImportJob, ImportRequest } from "#/importing/index.ts";
import type { Niconico } from "#/niconico/index.ts";

import { changeJob, followRequest } from "./change-job.ts";
import { ImportHeld } from "./import-held.ts";
import { runImport } from "./run-import.ts";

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

type Job = typeof ImportJob.Type;

const isGoingOn = ({ status }: Job): boolean => status === "running" || status === "waiting";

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
    const left = yield* storedJob.read;
    if (!pipe(left, Option.exists(isGoingOn))) {
      yield* rest;
    }
    return true;
  },
  Effect.tapError(Effect.logWarning),
  Effect.orElseSucceed(() => false),
);

/** @hime5 nicovault-extension.background.import-runner.needs */
type Needs = Vault | ExtensionArea | Niconico;

const goOnIn = Effect.fn(function* goOnIn(handle: FiberHandle.FiberHandle<boolean, never>) {
  const job = yield* storedJob.read;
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
  yield* followRequest(request);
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
>()("nicovault-extension/background/importing/import-runner/ImportRunner") {}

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
