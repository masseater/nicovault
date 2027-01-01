import { Array as Arr, Effect, Option, Queue, Stream, String as Str, pipe } from "effect";

/** @hime5 extension.new-likes.address */
const LIKE_ADDRESS = "https://nvapi.nicovideo.jp/v1/users/me/likes/items?";

const likedIn = (address: string): Option.Option<string> =>
  pipe(
    Option.some(address),
    Option.filter(Str.startsWith(LIKE_ADDRESS)),
    Option.flatMap((like) => Option.fromNullOr(new URL(like).searchParams.get("videoId"))),
  );

/** @hime5 extension.new-likes.new-likes */
export const newLikes: Stream.Stream<string> = Stream.callback((queue) =>
  Effect.acquireRelease(
    Effect.sync(() => {
      const observer = new PerformanceObserver((list) => {
        pipe(
          list.getEntries(),
          Arr.map(({ name }) => likedIn(name)),
          Arr.getSomes,
          Arr.map((videoId) => Queue.offerUnsafe(queue, videoId)),
        );
      });
      observer.observe({ type: "resource" });
      return observer;
    }),
    (observer) =>
      Effect.sync(() => {
        observer.disconnect();
      }),
  ),
);
