import {
  Array as Arr,
  Clock,
  Effect,
  Option,
  Order,
  Record,
  Schema,
  String as Str,
  pipe,
} from "effect";

import { ExtensionArea } from "./extension-area.ts";

/** @hime5 storage.mylist-changes.prefix */
export const PREFIX = "mylistChange:";

/** @hime5 storage.mylist-changes.change */
const MylistChange = Schema.Struct({
  videoId: Schema.String,
  isSaved: Schema.Boolean,
  at: Schema.Int,
});

type Change = typeof MylistChange.Type;

const decoded = Schema.decodeUnknownOption(MylistChange);

const keyOf = (videoId: string): string => `${PREFIX}${videoId}`;

export const noteMylistChange = Effect.fn(function* noteMylistChange(
  videoId: string,
  isSaved: boolean,
) {
  const area = yield* ExtensionArea;
  const at = yield* Clock.currentTimeMillis;
  yield* area.write(keyOf(videoId), { videoId, isSaved, at });
});

/** @hime5 storage.mylist-changes.waiting */
export const waitingMylistChanges = Effect.gen(function* waitingMylistChanges() {
  const area = yield* ExtensionArea;
  const all = yield* area.readAll;
  return pipe(
    Record.toEntries(all),
    Arr.filter(([key]) => pipe(key, Str.startsWith(PREFIX))),
    Arr.map(([, value]) => decoded(value)),
    Arr.getSomes,
    Arr.sortWith(({ at }) => at, Order.Number),
  );
});

export const settleMylistChange = Effect.fn(function* settleMylistChange({ at, videoId }: Change) {
  const area = yield* ExtensionArea;
  const latest = yield* area.read(keyOf(videoId));
  const isSame = pipe(
    decoded(latest),
    Option.exists((known) => known.at === at),
  );
  if (isSame) {
    yield* area.remove(keyOf(videoId));
  }
});
