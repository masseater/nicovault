import { sampleView } from "@nicovault/sorting/samples";
import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";

import { savable, withUnsaved } from "./drafts.ts";

describe("drafts of views", () => {
  const draft = sampleView({ name: "直した名前", order: 0 });
  const drafts = { [draft.viewId]: draft, [ALL_VIDEOS.viewId]: ALL_VIDEOS };

  it("never stores the list of all videos as a view", () => {
    expect(savable(ALL_VIDEOS)).toStrictEqual(Option.none());
    expect(savable(draft)).toStrictEqual(Option.some(draft));
  });

  it("keeps an unsaved edit when the views are put in another order", () => {
    const moved = sampleView({ order: 3 });

    expect(withUnsaved({ drafts }, [moved])).toStrictEqual([{ ...draft, order: 3 }]);
  });
});
