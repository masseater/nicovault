import { ContentRequest, ContentResponse } from "@nicovault/schema";
import {
  extensionAreaLayer,
  fillView,
  notePlay,
  projectSavedIds,
  removeOverride,
  removeVideo,
  saveOverride,
  upsertVideos,
  vaultDbLayer,
  viewChoicesFor,
} from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Clock, Effect, Layer, ManagedRuntime, Option, Random, Schema, pipe } from "effect";

import { LIKES_VIEW } from "#/importing/index.ts";
import { niconicoLayer } from "#/niconico/index.ts";

import { ImportRunner, asImportRequest, importRunnerLayer } from "./import-runner.ts";
import { openImport, openVault } from "./open-vault.ts";
import { leftTab, placeOf, startPlaying, stopPlaying } from "./play-queue.ts";

/** @hime5 extension.service-worker.runtime */
const runtime = importRunnerLayer.pipe(
  Layer.provide(niconicoLayer),
  Layer.provideMerge([vaultDbLayer, extensionAreaLayer]),
  ManagedRuntime.make,
);

/** @hime5 extension.service-worker.import-again */
const importAgain = ImportRunner.pipe(
  Effect.flatMap(({ goOn }) => goOn),
  Effect.ignore,
);

/** @hime5 extension.service-worker.no-tab */
const NO_TAB = -1;

type Request = typeof ContentRequest.Type;

type PutInView = typeof ContentRequest.cases.PutInView.Type;

const putInView = Effect.fn(function* putInView({ isInside, videoId, viewId }: PutInView) {
  if (!isInside) {
    yield* removeOverride({ viewId, videoId });
    return;
  }
  const updatedAt = yield* Clock.currentTimeMillis;
  yield* saveOverride({ viewId, videoId, decision: "pin", updatedAt });
});

const ok = (saved: boolean): typeof ContentResponse.Type =>
  ContentResponse.cases.Ok.make({ saved });

const viewsFor = Effect.fn(function* viewsFor(videoId: string) {
  const views = yield* viewChoicesFor(videoId);
  return ContentResponse.cases.Views.make({ views });
});

const upserted = Effect.fn(function* upserted({
  isLiked,
  video,
}: typeof ContentRequest.cases.UpsertCapturedVideo.Type) {
  yield* upsertVideos([video]);
  if (isLiked) {
    yield* fillView(LIKES_VIEW, [video.videoId]);
  }
  return ok(true);
});

const createView = Effect.fn(function* createView({
  name,
  videoId,
}: typeof ContentRequest.cases.CreateView.Type) {
  const at = yield* Clock.currentTimeMillis;
  const random = yield* Random.nextInt;
  const viewId = `view-${String(at)}-${String(Math.abs(random))}`;
  yield* fillView({ viewId, name }, [videoId]);
  return yield* viewsFor(videoId);
});

const placeFor = Effect.fn(function* placeFor(tabId: number, videoId: string) {
  const place = yield* placeOf(tabId, videoId);
  return ContentResponse.cases.Place.make({ place });
});

const handled = Effect.fn(function* handled(request: Request, tabId: number) {
  return yield* ContentRequest.match(request, {
    UpsertCapturedVideo: upserted,
    RemoveSavedVideo: ({ videoId }) => removeVideo(videoId).pipe(Effect.as(ok(false))),
    OpenVaultTab: () => openVault().pipe(Effect.as(ok(false))),
    OpenImport: () => openImport().pipe(Effect.as(ok(false))),
    ListViews: ({ videoId }) => viewsFor(videoId),
    CreateView: createView,
    StartPlaying: (wanted) => startPlaying(wanted).pipe(Effect.as(ok(true))),
    FindPlace: ({ videoId }) => placeFor(tabId, videoId),
    StopPlaying: () => stopPlaying.pipe(Effect.as(ok(true))),
    NotePlay: ({ videoId }) => notePlay(videoId).pipe(Effect.as(ok(true))),
    PutInView: (put) => putInView(put).pipe(Effect.as(ok(true))),
  });
});

const done = Effect.fn(function* done(message: unknown, tabId: number) {
  const asked = asImportRequest(message);
  if (Option.isSome(asked)) {
    const { answer } = yield* ImportRunner;
    yield* answer(asked.value);
    return ok(true);
  }
  const request = yield* Schema.decodeUnknownEffect(ContentRequest)(message);
  return yield* handled(request, tabId);
});

const respond = (
  message: unknown,
  tabId: number,
): Effect.Effect<typeof ContentResponse.Encoded, never, VaultDb | ExtensionArea | ImportRunner> =>
  done(message, tabId).pipe(
    Effect.match({
      onSuccess: (response) => response,
      onFailure: (error) => ContentResponse.cases.Failed.make({ reason: error.message }),
    }),
    Effect.flatMap((response) => Schema.encodeEffect(ContentResponse)(response)),
    Effect.orDie,
  );

const tabOf = ({ tab }: chrome.runtime.MessageSender): number =>
  pipe(
    Option.fromUndefinedOr(tab),
    Option.flatMap(({ id }) => Option.fromUndefinedOr(id)),
    Option.getOrElse(() => NO_TAB),
  );

chrome.runtime.onMessage.addListener((message: unknown, sender, answer) => {
  respond(message, tabOf(sender)).pipe(
    Effect.map((response) => {
      answer(response);
      return response;
    }),
    runtime.runFork,
  );
  return true;
});

chrome.action.onClicked.addListener(() => {
  runtime.runFork(openVault());
});

chrome.runtime.onInstalled.addListener(() => {
  runtime.runFork(projectSavedIds());
});

chrome.tabs.onRemoved.addListener((tabId) => {
  runtime.runFork(leftTab(tabId).pipe(Effect.ignore));
});

chrome.runtime.onStartup.addListener(() => {
  runtime.runFork(stopPlaying.pipe(Effect.ignore));
  runtime.runFork(projectSavedIds());
});

chrome.alarms.onAlarm.addListener(() => {
  runtime.runFork(importAgain);
});

runtime.runFork(importAgain);
