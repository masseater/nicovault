import { storedValue } from "@nicovault/storage/extension-area";
import { Array as Arr, Effect, Option, Order, Schema, pipe } from "effect";

import { Niconico } from "#/niconico/index.ts";
import type { SourceList } from "#/niconico/index.ts";

/** @hime5 extension.own-mylist.name */
const NAME = "NicoVault";

/** @hime5 extension.own-mylist.own-name */
const OWN_NAME = /^NicoVault(?: \d+)?$/u;

/** @hime5 extension.own-mylist.added-mylist */
const ADDED_MYLIST = 1;

type Mylist = typeof SourceList.cases.Mylist.Type;

/** @hime5 extension.own-mylist.stored-ids */
const storedIds = storedValue("ownMylistIds", Schema.Array(Schema.Int));

/** @hime5 extension.own-mylist.remembered */
const remembered = storedIds.read.pipe(Effect.map(Option.getOrElse((): readonly number[] => [])));

const remember = Effect.fn(function* remember(mylistId: number) {
  const known = yield* remembered;
  yield* storedIds.write(pipe(known, Arr.union([mylistId])));
});

const ownMylists = Effect.fn(function* ownMylists() {
  const { mylists } = yield* Niconico;
  const ids = yield* remembered;
  const all = yield* mylists.all;
  return pipe(
    all,
    Arr.filter(({ id, name }) => ids.includes(id) || OWN_NAME.test(name)),
    Arr.sortWith(({ id }) => id, Order.flip(Order.Number)),
  );
});

const nameAfter = (known: readonly Mylist[]): string =>
  Arr.match(known, {
    onEmpty: () => NAME,
    onNonEmpty: ({ length }) => `${NAME} ${String(length + ADDED_MYLIST)}`,
  });

const putInNew = Effect.fn(function* putInNew(known: readonly Mylist[], videoId: string) {
  const { mylists } = yield* Niconico;
  const mylistId = yield* mylists.create(nameAfter(known));
  yield* remember(mylistId);
  yield* mylists.put(mylistId, videoId);
});

/** @stability unstable */
export const register = Effect.fn(function* register(videoId: string) {
  const { mylists } = yield* Niconico;
  const known = yield* ownMylists();
  const intoNew = putInNew(known, videoId);
  yield* Arr.match(known, {
    onEmpty: () => intoNew,
    onNonEmpty: ([{ id }]) =>
      mylists.put(id, videoId).pipe(
        Effect.catchIf(
          ({ reason }) => reason === "mylistFull",
          () => intoNew,
        ),
      ),
  });
});

/** @stability unstable */
export const unregister = Effect.fn(function* unregister(videoId: string) {
  const { mylists } = yield* Niconico;
  const known = yield* ownMylists();
  yield* Effect.forEach(known, ({ id }) => mylists.takeOut(id, videoId), {
    concurrency: 1,
    discard: true,
  });
});
