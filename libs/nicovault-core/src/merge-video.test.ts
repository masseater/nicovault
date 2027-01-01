import { describe, expect, it } from "vite-plus/test";

import { sampleVideo } from "#/samples/index.ts";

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

  it("keeps what is known about a video that was deleted", () => {
    const found = sampleVideo({ updatedAt: 2, title: "削除された動画", isDeletedOnRemote: true });

    expect(mergeVideo(known, found)).toStrictEqual({
      ...known,
      updatedAt: 2,
      isDeletedOnRemote: true,
    });
  });
});
