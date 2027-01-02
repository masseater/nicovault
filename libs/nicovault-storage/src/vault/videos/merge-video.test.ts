import { sampleVideo } from "@nicovault/sorting/samples";
import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { mergeVideo } from "./merge-video.ts";

describe(mergeVideo, () => {
  const known = sampleVideo({ savedAt: 1, updatedAt: 1 });

  it("keeps the first time a video was saved", () => {
    const found = sampleVideo({ savedAt: 2, updatedAt: 2, title: "改題" });

    expect(mergeVideo(known, found)).toStrictEqual({ ...found, savedAt: 1 });
  });

  it("keeps the tags that a list does not give", () => {
    const found = sampleVideo({ updatedAt: 2, title: "改題", tags: [], tagNames: [] });

    expect(mergeVideo(known, found)).toStrictEqual({ ...known, updatedAt: 2, title: "改題" });
  });
});

describe("a video that changes on Niconico", () => {
  const known = sampleVideo({ savedAt: 1, updatedAt: 1 });

  it("keeps what Niconico no longer gives, such as the owner who left", () => {
    const nothing = Option.getOrNull(Option.none());
    const found = sampleVideo({
      updatedAt: 2,
      title: "",
      thumbnailUrl: "",
      rawDescription: "",
      cleanDescription: "",
      ownerId: nothing,
      ownerName: nothing,
      genreKey: nothing,
      durationSec: 0,
    });

    expect(mergeVideo(known, found)).toStrictEqual({ ...known, updatedAt: 2 });
  });

  it("fills in a video that was hidden when it was saved and came back", () => {
    const hidden = sampleVideo({
      title: "非公開動画",
      tags: [],
      tagNames: [],
      rawDescription: "",
      cleanDescription: "",
      isDeletedOnRemote: true,
    });
    const found = sampleVideo({ updatedAt: 2, tags: [], tagNames: [] });

    expect(mergeVideo(hidden, found)).toStrictEqual(found);
  });

  it("keeps what is known about a video that was deleted", () => {
    const found = sampleVideo({ updatedAt: 2, title: "削除された動画", isDeletedOnRemote: true });

    expect(mergeVideo(known, found)).toStrictEqual({
      ...known,
      updatedAt: 2,
      isDeletedOnRemote: true,
    });
  });
});
