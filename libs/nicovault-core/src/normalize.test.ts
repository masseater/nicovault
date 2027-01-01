import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { sampleVideo } from "#/samples/index.ts";

import { recordFromListItem, recordFromWatch, toDecisionState } from "./normalize.ts";

/** @hime5 core.normalize-test.nothing */
const NOTHING = Option.getOrNull(Option.none());

/** @hime5 core.normalize-test.saved-at */
const SAVED_AT = 1_700_000_000_000;

/** @hime5 core.normalize-test.added-at */
const ADDED_AT = "2020-01-01T00:00:00+09:00";

/** @hime5 core.normalize-test.watch */
const WATCH: Parameters<typeof recordFromWatch>[0]["watch"] = {
  video: {
    id: "sm9",
    title: "陰陽師",
    description: "レッツゴー！<br>陰陽師",
    count: { view: 1, comment: 2, mylist: 3, like: 4 },
    duration: 320,
    thumbnail: { url: "small", middleUrl: NOTHING, largeUrl: "large" },
    registeredAt: ADDED_AT,
    isDeleted: false,
  },
  tag: {
    items: [
      { name: "ＶＯＣＡＬＯＩＤ", isLocked: true },
      { name: "vocaloid", isLocked: false },
    ],
  },
  owner: NOTHING,
  channel: { id: "ch1", name: "チャンネル" },
  genre: { key: "game" },
};

describe(recordFromWatch, () => {
  it("keeps the tags as written, folds their names and takes the channel as the owner", () => {
    const series = Option.some({ id: 7, title: "連作" });

    expect(recordFromWatch({ watch: WATCH, series, at: SAVED_AT })).toMatchObject({
      videoId: "sm9",
      savedAt: SAVED_AT,
      tags: WATCH.tag.items,
      tagNames: ["vocaloid"],
      ownerId: "ch1",
      ownerName: "チャンネル",
      seriesId: "7",
      seriesTitle: "連作",
      genreKey: "game",
      thumbnailUrl: "large",
      cleanDescription: "レッツゴー！\n陰陽師",
    });
  });
});

describe(recordFromListItem, () => {
  it("keeps a deleted video with the time it was added", () => {
    const item = {
      watchId: "sm10",
      addedAt: ADDED_AT,
      status: "deleted",
      video: {
        title: "消えた動画",
        registeredAt: ADDED_AT,
        count: { view: 1, comment: 2, mylist: 3, like: 4 },
        thumbnail: { url: "small" },
        duration: 10,
        owner: { id: "5", name: "投稿者" },
      },
    };

    expect(recordFromListItem({ item, at: SAVED_AT })).toMatchObject({
      videoId: "sm10",
      savedAt: Date.parse(ADDED_AT),
      updatedAt: SAVED_AT,
      isDeletedOnRemote: true,
      ownerName: "投稿者",
      seriesId: NOTHING,
    });
  });

  it("takes a hidden video whose owner has no id as gone", () => {
    const item = {
      watchId: "sm10571277",
      addedAt: ADDED_AT,
      status: "hidden",
      video: {
        title: "非公開動画",
        registeredAt: ADDED_AT,
        count: { view: 1, comment: 2, mylist: 3, like: 0 },
        thumbnail: { url: "small" },
        duration: 10,
        owner: { id: NOTHING, name: NOTHING },
      },
    };

    expect(recordFromListItem({ item, at: SAVED_AT })).toMatchObject({
      isDeletedOnRemote: true,
      ownerId: NOTHING,
      ownerName: NOTHING,
    });
  });
});

describe(toDecisionState, () => {
  it("holds only what a question can be about", () => {
    expect(toDecisionState(sampleVideo())).toStrictEqual({
      title: "新・豪血寺一族 -煩悩解放 - レッツゴー！陰陽師",
      tags: ["陰陽師", "ＶＯＣＡＬＯＩＤ"],
      owner: "中の",
      series: NOTHING,
      description: "レッツゴー！陰陽師",
    });
  });
});
