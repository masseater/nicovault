import type { Cause } from "effect";
import { Effect, Option, Queue, Stream, pipe } from "effect";

/** @hime5 extension.import-requests.import-hash */
const IMPORT_HASH = "#import";

const taken = (): Option.Option<string> =>
  pipe(
    Option.some(globalThis.location.hash),
    Option.filter((hash) => hash === IMPORT_HASH),
    Option.map((hash) => {
      globalThis.history.replaceState({}, "", globalThis.location.pathname);
      return hash;
    }),
  );

const offerTo = (queue: Queue.Enqueue<string, Cause.Done>) => (): void => {
  pipe(
    taken(),
    Option.map((hash) => Queue.offerUnsafe(queue, hash)),
  );
};

/** @hime5 extension.import-requests.import-requests */
export const importRequests: Stream.Stream<string> = Stream.callback((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const offer = offerTo(queue);
      globalThis.addEventListener("hashchange", offer);
      offer();
      return offer;
    }),
    (offer) =>
      Effect.sync(() => {
        globalThis.removeEventListener("hashchange", offer);
      }),
  ),
);
