import type { VideoRecord } from "@nicovault/schema";
import { markGone, upsertVideos } from "@nicovault/storage";
import type { ExtensionArea, VaultDb } from "@nicovault/storage";
import { Array as Arr, Effect, Ref, Schema, Stream, pipe } from "effect";
import type { HttpClient } from "effect/http";
import { Command } from "effect/ui";

import { SourceList, fetchVideo, videosIn } from "#/niconico/index.ts";

import { ImportMessage } from "./import-message.ts";

/** @hime5 extension.import-lists.details-at-once */
const DETAILS_AT_ONCE = 2;

/** @hime5 extension.import-lists.details-pause */
const DETAILS_PAUSE = "250 millis";

/** @hime5 extension.import-lists.import-order */
const ImportOrder = Schema.Struct({
  sources: Schema.Array(SourceList),
  wantsDetails: Schema.Boolean,
  detailed: Schema.Array(Schema.String),
});

/** @stability experimental */
export class ImportLists extends Command.Service<ImportLists>()("nicovault/ImportLists", {
  args: ImportOrder,
  success: ImportMessage,
  stream: true,
}) {}

type Videos = readonly (typeof VideoRecord.Type)[];

const addDetails = Effect.fn(function* addDetails(videoId: string) {
  const isRead = yield* fetchVideo(videoId).pipe(
    Effect.flatMap((video) => upsertVideos([video])),
    Effect.catchTag("VideoGone", () => markGone(videoId)),
    Effect.isSuccess,
  );
  yield* Effect.sleep(DETAILS_PAUSE);
  return ImportMessage.Detailed({ isRead });
});

const detailsOf = (videos: Videos, detailed: readonly string[]): readonly string[] =>
  pipe(
    videos,
    Arr.filter(({ isDeletedOnRemote }) => !isDeletedOnRemote),
    Arr.map(({ videoId }) => videoId),
    Arr.dedupe,
    Arr.difference(detailed),
  );

const detailSteps = (
  videoIds: readonly string[],
): Stream.Stream<
  typeof ImportMessage.Type,
  never,
  Effect.Services<ReturnType<typeof addDetails>>
> =>
  pipe(
    Stream.fromIterable(videoIds),
    Stream.mapEffect(addDetails, { concurrency: DETAILS_AT_ONCE }),
    (details) =>
      Stream.concat(Stream.make(ImportMessage.FoundDetails({ total: videoIds.length })), details),
  );

export const nameOf = (source: typeof SourceList.Type): string =>
  SourceList.match(source, {
    Likes: () => "いいねした動画",
    WatchLater: () => "あとで見る",
    Mylist: ({ name }) => name,
  });

const troublesIn = (
  name: string,
  troubles: readonly string[],
): readonly (typeof ImportMessage.Type)[] =>
  pipe(
    troubles,
    Arr.map((trouble) => ImportMessage.Troubled({ text: `${name}: ${trouble}` })),
  );

const stepsOf = (
  source: typeof SourceList.Type,
  note: (videos: Videos) => Effect.Effect<void>,
): Stream.Stream<
  typeof ImportMessage.Type,
  never,
  VaultDb | ExtensionArea | HttpClient.HttpClient
> => {
  const name = nameOf(source);
  return videosIn(source).pipe(
    Stream.tap(({ videos }) => upsertVideos(videos)),
    Stream.tap(({ videos }) => note(videos)),
    Stream.flatMap(({ troubles, videos }) =>
      Stream.make(ImportMessage.Took({ count: videos.length }), ...troublesIn(name, troubles)),
    ),
    Stream.orElseSucceed(({ message }) => ImportMessage.Troubled({ text: `${name}: ${message}` })),
  );
};

const importSteps = Effect.fn(function* importSteps({
  detailed,
  sources,
  wantsDetails,
}: typeof ImportOrder.Type) {
  const taken = yield* Ref.make<readonly string[]>([]);
  const noteDetails = (videos: Videos): Effect.Effect<void> => {
    const wanted = detailsOf(videos, detailed);
    return Ref.update(taken, Arr.union(wanted));
  };
  const pages = pipe(
    Stream.fromIterable(sources),
    Stream.flatMap((source) => stepsOf(source, noteDetails)),
  );
  const details = Ref.get(taken).pipe(Effect.map(detailSteps), Stream.unwrap);
  const wanted = pipe(details, Stream.when(Effect.succeed(wantsDetails)));
  const ending = Stream.make(ImportMessage.Finished());
  return pipe(pages, Stream.concat(wanted), Stream.concat(ending));
}, Stream.unwrap);

/**
 * @hime5 extension.import-lists.import-lists-layer
 * @stability experimental
 */
export const importListsLayer = ImportLists.toLayer(
  Effect.context<VaultDb | ExtensionArea | HttpClient.HttpClient>().pipe(
    Effect.map(
      (context) =>
        (order): Stream.Stream<typeof ImportMessage.Type> =>
          importSteps(order).pipe(Stream.provideContext(context)),
    ),
  ),
);
