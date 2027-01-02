import { Vault } from "@nicovault/storage";
import { storedValue } from "@nicovault/storage/extension-area";
import { Clock, Duration, Effect, Layer, Option, Schema, Stream, pipe } from "effect";

import { Niconico, SourceList } from "#/niconico/index.ts";

/** @hime5 extension.refresh-vault.stored-at */
const storedAt = storedValue("refreshedAt", Schema.Int);

/** @hime5 extension.refresh-vault.between */
const BETWEEN = Duration.toMillis("1 day");

const isFresh = (at: Option.Option<number>, now: number): boolean =>
  pipe(
    at,
    Option.exists((refreshedAt) => now - refreshedAt < BETWEEN),
  );

/** @hime5 extension.refresh-vault.nothing-read */
const NOTHING_READ = { videos: [], troubles: [] };

const readAgain = Effect.fn(function* readAgain(
  mylists: readonly (typeof SourceList.cases.Mylist.Type)[],
) {
  const niconico = yield* Niconico;
  const { videos: stored } = yield* Vault;
  const { Likes, WatchLater } = SourceList.cases;
  const sources = [WatchLater.make({}), Likes.make({}), ...mylists];
  yield* pipe(
    Stream.fromIterable(sources),
    Stream.flatMap((source) =>
      niconico.videosIn(source).pipe(Stream.orElseSucceed(() => NOTHING_READ)),
    ),
    Stream.runForEach(({ videos }) => stored.refresh(videos)),
  );
});

const refreshed = Effect.fn(function* refreshed() {
  const now = yield* Clock.currentTimeMillis;
  const last = yield* storedAt.read;
  if (isFresh(last, now)) {
    return;
  }
  const niconico = yield* Niconico;
  const mylists = yield* niconico.mylists.all;
  yield* storedAt.write(now);
  yield* readAgain(mylists);
});

/**
 * @hime5 extension.refresh-vault.refresh-vault-layer
 */
export const refreshVaultLayer = refreshed().pipe(
  Effect.ignore({ log: "Warn" }),
  Effect.forkScoped,
  Layer.effectDiscard,
);
