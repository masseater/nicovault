import { Array as Arr, Duration, Hash, Order, Record, pipe } from "effect";

import type { ViewEntry } from "#/vault/page/catalog/index.ts";
import type { Plays } from "#/vault/page/session/index.ts";

/** @hime5 extension.pick-videos.never */
const NEVER = 0;

/** @hime5 extension.pick-videos.long-ago */
const LONG_AGO = Duration.toMillis("180 days");

/** @hime5 extension.pick-videos.day */
const DAY = Duration.toMillis("1 day");

const lastAtOf =
  ({ lastAt }: Plays) =>
  ({ video }: ViewEntry): number =>
    pipe(
      Arr.fromNullishOr(lastAt[video.videoId]),
      Arr.match({ onEmpty: () => NEVER, onNonEmpty: ([at]) => at }),
    );

const byNumber = (
  entries: readonly ViewEntry[],
  numberOf: (entry: ViewEntry) => number,
): readonly ViewEntry[] =>
  pipe(
    entries,
    Arr.map((entry) => ({ entry, place: numberOf(entry) })),
    Arr.sortWith(({ place }) => place, Order.Number),
    Arr.map(({ entry }) => entry),
  );

export const watchedLately = (
  entries: readonly ViewEntry[],
  plays: Plays,
): readonly ViewEntry[] => {
  const playedAt = lastAtOf(plays);
  if (Record.isEmptyReadonlyRecord(plays.lastAt)) {
    return [];
  }
  return byNumber(
    pipe(
      entries,
      Arr.filter((entry) => playedAt(entry) > NEVER),
    ),
    (entry) => -playedAt(entry),
  );
};

export const longUnseen = (
  entries: readonly ViewEntry[],
  plays: Plays,
  rerolled: number,
): readonly ViewEntry[] => {
  const { openedAt } = plays;
  const playedAt = lastAtOf(plays);
  const before = openedAt - LONG_AGO;
  const salt = String(Math.floor(openedAt / DAY) + rerolled);
  const old = pipe(
    entries,
    Arr.filter(
      (entry) =>
        !entry.video.isDeletedOnRemote && entry.video.savedAt < before && playedAt(entry) < before,
    ),
  );
  return byNumber(old, ({ video }) => Hash.string(`${salt} ${video.videoId}`));
};
