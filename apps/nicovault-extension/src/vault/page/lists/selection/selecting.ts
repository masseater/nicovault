import { Array as Arr, Option, pipe } from "effect";

import type { Showing, ViewEntry } from "#/vault/page/catalog/index.ts";

/** @hime5 extension.selecting.past-end */
const PAST_END = 1;

const placeOf = (entries: readonly ViewEntry[], videoId: string): Option.Option<number> =>
  pipe(
    entries,
    Arr.findFirstIndex(({ video }) => video.videoId === videoId),
  );

const between = (
  entries: readonly ViewEntry[],
  anchor: string,
  videoId: string,
): readonly string[] =>
  pipe(
    Option.all([placeOf(entries, anchor), placeOf(entries, videoId)]),
    Option.map(([from, to]) =>
      pipe(
        entries,
        Arr.take(Math.max(from, to) + PAST_END),
        Arr.drop(Math.min(from, to)),
        Arr.map(({ video }) => video.videoId),
      ),
    ),
    Option.getOrElse(() => [videoId]),
  );

export const toggledIn = (
  showed: Showing,
  { isRange, videoId }: Readonly<{ videoId: string; isRange: boolean }>,
): readonly string[] => {
  const { anchor, selected } = showed.model;
  if (isRange && anchor !== "") {
    const range = between(showed.entries, anchor, videoId);
    return pipe(selected, Arr.union(range));
  }
  if (selected.includes(videoId)) {
    return pipe(selected, Arr.difference([videoId]));
  }
  return [...selected, videoId];
};

export const allIn = (showed: Showing): readonly string[] =>
  pipe(
    showed.entries,
    Arr.map(({ video }) => video.videoId),
  );
