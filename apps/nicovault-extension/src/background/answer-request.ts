import {
  fillView,
  newViewId,
  notePlay,
  placeVideos,
  removeVideo,
  upsertVideos,
  viewChoicesFor,
} from "@nicovault/storage";
import type { VaultDb } from "@nicovault/storage";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Effect, Schema } from "effect";

import { ImportRunner } from "#/background/importing/index.ts";
import { LIKES_VIEW } from "#/importing/index.ts";
import { WorkerRequest, WorkerResponse } from "#/worker-protocol/index.ts";

import { openImport, openVault } from "./open-vault.ts";
import { placeOf, startPlaying, stopPlaying } from "./play-queue.ts";

const { CreateView, PutInView, UpsertCapturedVideo } = WorkerRequest.cases;

const { Done, Failed, Place, Views } = WorkerResponse.cases;

const viewsFor = Effect.fn(function* viewsFor(videoId: string) {
  const views = yield* viewChoicesFor(videoId);
  return Views.make({ views });
});

const upserted = Effect.fn(function* upserted({ isLiked, video }: typeof UpsertCapturedVideo.Type) {
  yield* upsertVideos([video]);
  if (isLiked) {
    yield* fillView(LIKES_VIEW, [video.videoId]);
  }
});

const createView = Effect.fn(function* createView({ name, videoId }: typeof CreateView.Type) {
  const viewId = yield* newViewId;
  yield* fillView({ viewId, name }, [videoId]);
  return yield* viewsFor(videoId);
});

const putInView = ({
  isInside,
  videoId,
  viewId,
}: typeof PutInView.Type): ReturnType<typeof placeVideos> => {
  const decision = { true: "pin", false: "none" } as const;
  return placeVideos({ viewId, videoIds: [videoId], decision: decision[`${isInside}`] });
};

const placeFor = Effect.fn(function* placeFor(tabId: number, videoId: string) {
  const place = yield* placeOf(tabId, videoId);
  return Place.make({ place });
});

const done = Effect.as(Done.make({}));

const handled = Effect.fn(function* handled(request: typeof WorkerRequest.Type, tabId: number) {
  const { answer } = yield* ImportRunner;
  return yield* WorkerRequest.match(request, {
    UpsertCapturedVideo: (captured) => upserted(captured).pipe(done),
    RemoveSavedVideo: ({ videoId }) => removeVideo(videoId).pipe(done),
    OpenVaultTab: () => openVault().pipe(done),
    OpenImport: () => openImport().pipe(done),
    ListViews: ({ videoId }) => viewsFor(videoId),
    CreateView: createView,
    PutInView: (put) => putInView(put).pipe(done),
    StartPlaying: (wanted) => startPlaying(wanted).pipe(done),
    FindPlace: ({ videoId }) => placeFor(tabId, videoId),
    StopPlaying: () => stopPlaying.pipe(done),
    NotePlay: ({ videoId }) => notePlay(videoId).pipe(done),
    ControlImport: ({ request: wanted }) => answer(wanted).pipe(done),
  });
});

/** @stability unstable */
export const answerRequest = (
  message: unknown,
  tabId: number,
): Effect.Effect<typeof WorkerResponse.Encoded, never, VaultDb | ExtensionArea | ImportRunner> =>
  Schema.decodeUnknownEffect(WorkerRequest)(message).pipe(
    Effect.flatMap((request) => handled(request, tabId)),
    Effect.match({
      onSuccess: (response) => response,
      onFailure: (error) => Failed.make({ reason: error.message }),
    }),
    Effect.flatMap((response) => Schema.encodeEffect(WorkerResponse)(response)),
    Effect.orDie,
  );
