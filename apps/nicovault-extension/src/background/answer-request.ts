import { PlacingDecision } from "@nicovault/schema";
import { Vault } from "@nicovault/storage";
import { Effect } from "effect";

import { ImportRunner } from "#/background/importing/index.ts";
import { listFor } from "#/importing/index.ts";
import { SourceList } from "#/niconico/index.ts";
import { WorkerRequest, WorkerResponse, answerWith } from "#/worker-protocol/index.ts";

import { FolderKeeper } from "./folder-keeper.ts";
import { openImport, openVault } from "./open-vault.ts";
import { placeOf, startPlaying, stopPlaying } from "./play-queue.ts";

const { CreateView, PutInView, UpsertCapturedVideo } = WorkerRequest.cases;

const { Done, Place, Views } = WorkerResponse.cases;

/** @hime5 extension.answer-request.likes */
const LIKES = listFor(SourceList.cases.Likes.make({}));

const viewsFor = Effect.fn(function* viewsFor(videoId: string) {
  const { lists } = yield* Vault;
  const views = yield* lists.choicesFor(videoId);
  return Views.make({ views });
});

const upserted = Effect.fn(function* upserted({ isLiked, video }: typeof UpsertCapturedVideo.Type) {
  const { lists, videos } = yield* Vault;
  yield* videos.save([video]);
  if (isLiked) {
    yield* lists.gather(LIKES, [video.videoId]);
  }
});

const createView = Effect.fn(function* createView({ name, videoId }: typeof CreateView.Type) {
  const { lists } = yield* Vault;
  yield* lists.gather({ name }, [videoId]);
  return yield* viewsFor(videoId);
});

const putInView = Effect.fn(function* putInView({
  isInside,
  videoId,
  viewId,
}: typeof PutInView.Type) {
  const { lists } = yield* Vault;
  const decision = { true: PlacingDecision.enums.pin, false: PlacingDecision.enums.none };
  yield* lists
    .place({ viewId, videoIds: [videoId], decision: decision[`${isInside}`] })
    .pipe(Effect.asVoid);
});

const placeFor = Effect.fn(function* placeFor(tabId: number, videoId: string) {
  const place = yield* placeOf(tabId, videoId);
  return Place.make({ place });
});

const done = Effect.as(Done.make({}));

const handled = Effect.fn(function* handled(request: typeof WorkerRequest.Type, tabId: number) {
  const { answer } = yield* ImportRunner;
  const { syncSoon } = yield* FolderKeeper;
  const vault = yield* Vault;
  return yield* WorkerRequest.match(request, {
    UpsertCapturedVideo: (captured) => upserted(captured).pipe(done),
    RemoveSavedVideo: ({ videoId }) => vault.videos.remove(videoId).pipe(done),
    OpenVaultTab: () => openVault().pipe(done),
    OpenImport: () => openImport().pipe(done),
    ListViews: ({ videoId }) => viewsFor(videoId),
    CreateView: createView,
    PutInView: (put) => putInView(put).pipe(done),
    StartPlaying: (wanted) => startPlaying(wanted).pipe(done),
    FindPlace: ({ videoId }) => placeFor(tabId, videoId),
    StopPlaying: () => stopPlaying.pipe(done),
    NotePlay: ({ videoId }) => vault.notePlay(videoId).pipe(done),
    SyncFolder: () => syncSoon.pipe(done),
    ControlImport: ({ request: wanted }) => answer(wanted).pipe(done),
  });
});

/** @stability unstable */
export const answerRequest = (
  message: unknown,
  tabId: number,
): ReturnType<
  ReturnType<
    typeof answerWith<
      Effect.Error<ReturnType<typeof handled>>,
      Effect.Services<ReturnType<typeof handled>>
    >
  >
> => answerWith((request) => handled(request, tabId))(message);
