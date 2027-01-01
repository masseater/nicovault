import { Effect, Queue, Stream } from "effect";

/** @hime5 extension.page-changes.watched */
const WATCHED = { childList: true, subtree: true };

/** @hime5 extension.page-changes.latest-only */
const LATEST_ONLY = { bufferSize: 1, strategy: "sliding" } as const;

/** @hime5 extension.page-changes.page-changes */
export const pageChanges = Stream.callback<string>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const observer = new MutationObserver(() => {
          Queue.offerUnsafe(queue, "changed");
        });
        observer.observe(globalThis.document, WATCHED);
        return observer;
      }),
      (observer) =>
        Effect.sync(() => {
          observer.disconnect();
        }),
    ),
  LATEST_ONLY,
);
