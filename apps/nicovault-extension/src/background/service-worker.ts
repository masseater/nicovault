import { ContentRequest, ContentResponse } from "@nicovault/schema";
import {
  extensionAreaLayer,
  projectSavedIds,
  removeVideo,
  upsertVideos,
  vaultDbLayer,
} from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Effect, Layer, ManagedRuntime, Schema } from "effect";

import { openImport, openVault } from "./open-vault.ts";

/** @hime5 extension.service-worker.runtime */
const runtime = vaultDbLayer.pipe(Layer.merge(extensionAreaLayer), ManagedRuntime.make);

const done = Effect.fn(function* done(message: unknown) {
  const request = yield* Schema.decodeUnknownEffect(ContentRequest)(message);
  return yield* ContentRequest.match(request, {
    UpsertCapturedVideo: ({ video }) => upsertVideos([video]).pipe(Effect.as(true)),
    RemoveSavedVideo: ({ videoId }) => removeVideo(videoId).pipe(Effect.as(false)),
    OpenVaultTab: () => openVault().pipe(Effect.as(false)),
    OpenImport: () => openImport().pipe(Effect.as(false)),
  });
});

const respond = (
  message: unknown,
): Effect.Effect<typeof ContentResponse.Type, never, VaultDb | ExtensionArea> =>
  done(message).pipe(
    Effect.match({
      onSuccess: (saved) => ContentResponse.cases.Ok.make({ saved }),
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
