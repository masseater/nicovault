import { sampleView } from "@nicovault/sorting/samples";
import { describe, expect, it } from "vite-plus/test";

import { ALL_VIDEOS } from "#/vault/catalog/index.ts";

import { unsaved, withUnsaved } from "./drafts.ts";

describe("drafts of views", () => {
  const draft = sampleView({ name: "直した名前", order: 0 });
  const drafts = { [draft.viewId]: draft, [ALL_VIDEOS.viewId]: ALL_VIDEOS };

  it("never stores the list of all videos as a view", () => {
    expect(unsaved({ drafts })).toStrictEqual([draft]);
  });

  it("keeps an unsaved edit when the views are put in another order", () => {
    const moved = sampleView({ order: 3 });

    expect(withUnsaved({ drafts }, [moved])).toStrictEqual([{ ...draft, order: 3 }]);
  });
});
