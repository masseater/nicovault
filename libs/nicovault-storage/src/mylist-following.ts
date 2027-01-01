import { Array as Arr, Effect, Option, Record, Schema, Stream, String as Str, pipe } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import { ExtensionArea } from "./extension-area.ts";
import { PREFIX } from "./mylist-changes.ts";

/** @hime5 storage.mylist-following.key */
const KEY = "followsMylist";

const decoded = Schema.decodeUnknownOption(Schema.Boolean);

const isOn = (stored: unknown): boolean =>
  pipe(
    decoded(stored),
    Option.getOrElse(() => false),
  );

/** @hime5 storage.mylist-following.is-following */
export const isFollowingMylist = ExtensionArea.pipe(
  Effect.flatMap((area) => area.read(KEY)),
  Effect.map(isOn),
);

export const mylistFollowingOf = (
  area: ExtensionArea["Service"],
): Stream.Stream<boolean, AreaFailed> =>
  pipe(
    area.changes(KEY),
    Stream.merge(Stream.make(KEY)),
    Stream.mapEffect((key) => area.read(key), { concurrency: 1 }),
    Stream.map(isOn),
  );

export const followMylist = Effect.fn(function* followMylist(follows: boolean) {
  const area = yield* ExtensionArea;
  const all = yield* area.readAll;
  const stale = pipe(Record.keys(all), Arr.filter(Str.startsWith(PREFIX)));
  yield* Effect.forEach(stale, (key) => area.remove(key), { concurrency: 1, discard: true });
  yield* area.write(KEY, follows);
});
