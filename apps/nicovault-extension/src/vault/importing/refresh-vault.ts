import { refreshVideos } from "@nicovault/storage";
import type { VaultDb } from "@nicovault/storage";
import { storedValue } from "@nicovault/storage/extension-area";
import type { ExtensionArea } from "@nicovault/storage/extension-area";
import { Clock, Duration, Effect, Option, Schema, Stream, pipe } from "effect";
import type { HttpClient } from "effect/http";
import { Command } from "effect/ui";

import { SourceList, fetchMylists, videosIn } from "#/niconico/index.ts";
import { PageMessage } from "#/vault/session/index.ts";

/** @hime5 extension.refresh-vault.stored-at */
const storedAt = storedValue("refreshedAt", Schema.Int);

/** @hime5 extension.refresh-vault.between */
const BETWEEN = Duration.toMillis("1 day");

/** @stability experimental */
export class RefreshVault extends Command.Service<RefreshVault>()("nicovault/RefreshVault", {
  args: {},
  success: PageMessage,
}) {}

const isFresh = (at: Option.Option<number>, now: number): boolean =>
  pipe(
    at,
    Option.exists((refreshedAt) => now - refreshedAt < BETWEEN),
  );

/** @hime5 extension.refresh-vault.nothing-read */
const NOTHING_READ = { videos: [], troubles: [] };

const refreshed = Effect.fn(function* refreshed() {
  const now = yield* Clock.currentTimeMillis;
  const last = yield* storedAt.read;
  if (isFresh(last, now)) {
    return;
  }
  const mylists = yield* fetchMylists();
  yield* storedAt.write(now);
  const { Likes, WatchLater } = SourceList.cases;
  const sources = [WatchLater.make({}), Likes.make({}), ...mylists];
  yield* pipe(
    Stream.fromIterable(sources),
    Stream.flatMap((source) => videosIn(source).pipe(Stream.orElseSucceed(() => NOTHING_READ))),
    Stream.runForEach(({ videos }) => refreshVideos(videos)),
  );
});

/**
 * @hime5 extension.refresh-vault.refresh-vault-layer
 * @stability experimental
 */
export const refreshVaultLayer = RefreshVault.toLayer(
  Effect.context<VaultDb | ExtensionArea | HttpClient.HttpClient>().pipe(
    Effect.map(
      (context) => (): Effect.Effect<typeof PageMessage.Type> =>
        refreshed().pipe(
          Effect.ignore({ log: "Warn" }),
          Effect.as(PageMessage.DidWork()),
          Effect.provideContext(context),
        ),
    ),
  ),
);
