import { ContentRequest, ContentResponse } from "@nicovault/schema";
import {
  extensionAreaLayer,
  projectSavedIds,
  removeOverride,
  removeVideo,
  saveOverride,
  upsertVideos,
  vaultDbLayer,
  viewChoicesFor,
} from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Clock, Effect, Layer, ManagedRuntime, Schema } from "effect";

import { openImport, openVault } from "./open-vault.ts";

/** @hime5 extension.service-worker.runtime */
const runtime = vaultDbLayer.pipe(Layer.merge(extensionAreaLayer), ManagedRuntime.make);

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

const handled = Effect.fn(function* handled(request: Request) {
  return yield* ContentRequest.match(request, {
    UpsertCapturedVideo: ({ video }) => upsertVideos([video]).pipe(Effect.as(ok(true))),
    RemoveSavedVideo: ({ videoId }) => removeVideo(videoId).pipe(Effect.as(ok(false))),
    OpenVaultTab: () => openVault().pipe(Effect.as(ok(false))),
    OpenImport: () => openImport().pipe(Effect.as(ok(false))),
    ListViews: ({ videoId }) => viewsFor(videoId),
    PutInView: (put) => putInView(put).pipe(Effect.as(ok(true))),
  });
});

const done = Effect.fn(function* done(message: unknown) {
  const request = yield* Schema.decodeUnknownEffect(ContentRequest)(message);
  return yield* handled(request);
});

const respond = (
  message: unknown,
): Effect.Effect<typeof ContentResponse.Type, never, VaultDb | ExtensionArea> =>
  done(message).pipe(
    Effect.match({
      onSuccess: (response) => response,
      onFailure: (error) => ContentResponse.cases.Failed.make({ reason: error.message }),
    }),
  );

chrome.runtime.onMessage.addListener((message: unknown, _sender, answer) => {
  respond(message).pipe(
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

chrome.runtime.onStartup.addListener(() => {
  runtime.runFork(projectSavedIds());
});
