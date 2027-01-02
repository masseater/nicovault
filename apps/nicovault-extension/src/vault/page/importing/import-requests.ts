import { Effect, Option, Stream, pipe } from "effect";

/** @hime5 extension.import-requests.import-hash */
const IMPORT_HASH = "#import";

const taken = Effect.fnUntraced(function* taken() {
  const hash = yield* Effect.sync(() => globalThis.location.hash);
  if (hash !== IMPORT_HASH) {
    return Option.none<string>();
  }
  yield* Effect.sync(() => {
    globalThis.history.replaceState({}, "", globalThis.location.pathname);
  });
  return Option.some(hash);
});

/** @hime5 extension.import-requests.import-requests */
export const importRequests: Stream.Stream<string> = Stream.fromEventListener(
  globalThis,
  "hashchange",
).pipe(
  Stream.merge(Stream.make("opened")),
  Stream.mapEffect(taken),
  Stream.flatMap((hash) =>
    pipe(
      hash,
      Option.match({ onNone: () => Stream.empty, onSome: (found) => Stream.succeed(found) }),
    ),
  ),
);
