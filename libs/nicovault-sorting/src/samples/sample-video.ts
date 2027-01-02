import type { VideoRecord } from "@nicovault/schema";
import { Option } from "effect";

/** @hime5 sorting.sample-video-fixture.nothing */
const NOTHING = Option.getOrNull(Option.none());

export const sampleVideo = (
  changes: Partial<typeof VideoRecord.Type> = {},
): typeof VideoRecord.Type => ({
  videoId: "sm9",
  savedAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  title: "新・豪血寺一族 -煩悩解放 - レッツゴー！陰陽師",
  cleanDescription: "レッツゴー！陰陽師",
  rawDescription: "レッツゴー！陰陽師",
  tags: [
    { name: "陰陽師", isLocked: true },
    { name: "ＶＯＣＡＬＯＩＤ", isLocked: false },
  ],
  tagNames: ["陰陽師", "vocaloid"],
  ownerId: "4",
  ownerName: "中の",
  seriesId: NOTHING,
  seriesTitle: NOTHING,
  genreKey: "game",
  durationSec: 320,
  registeredAt: "2007-03-06T00:33:00+09:00",
  thumbnailUrl: "https://nicovideo.cdn.nimg.jp/thumbnails/9/9",
  counts: { view: 100, comment: 10, mylist: 5, like: 1 },
  isDeletedOnRemote: false,
  ...changes,
});
