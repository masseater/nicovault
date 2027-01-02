import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { sampleVideo } from "#/samples/index.ts";

import { toDecisionState } from "./decision-state.ts";

describe(toDecisionState, () => {
  it("holds only what a question can be about", () => {
    expect(toDecisionState(sampleVideo())).toStrictEqual({
      title: "新・豪血寺一族 -煩悩解放 - レッツゴー！陰陽師",
      tags: ["陰陽師", "ＶＯＣＡＬＯＩＤ"],
      owner: "中の",
      series: Option.getOrNull(Option.none()),
      description: "レッツゴー！陰陽師",
    });
  });
});
