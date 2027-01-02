import { Vault } from "@nicovault/storage";
import { Effect, Option, Stream, pipe } from "effect";

import { MylistFollowing } from "#/mylist-following/index.ts";

export const writeBackup = Effect.fn(function* writeBackup() {
  const { backup } = yield* Vault;
  const { isOn } = yield* MylistFollowing;
  const followsMylist = yield* isOn.pipe(Stream.runHead);
  return yield* backup.write({ followsMylist: Option.getOrUndefined(followsMylist) });
});

export const restoreBackup = Effect.fn(function* restoreBackup(text: string) {
  const { backup } = yield* Vault;
  const { adopt } = yield* MylistFollowing;
  const { count, settings } = yield* backup.restore(text);
  yield* pipe(
    Option.fromUndefinedOr(settings.followsMylist),
    Option.map(adopt),
    Effect.transposeOption,
  );
  return count;
});
