import { describe, expect, it } from "vite-plus/test";

import { foldText } from "./fold-text.ts";

describe(foldText, () => {
  it.each(["VOCALOID", "vocaloid", "ＶＯＣＡＬＯＩＤ"])("folds %s", (spelling) => {
    expect(foldText(spelling)).toBe("vocaloid");
  });
});
