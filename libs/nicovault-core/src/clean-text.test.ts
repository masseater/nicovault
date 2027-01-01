import { DESCRIPTION_CODE_POINTS } from "@nicovault/schema";
import { String as Str, pipe } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { cleanDescriptionOf, foldText } from "./clean-text.ts";

describe(cleanDescriptionOf, () => {
  it("drops markup, links and references and decodes entities once", () => {
    const html =
      '作業用<br>BGM &amp;lt;3 &#39;x&#39; &#x41;<p><a href="https://example.com/a">https://example.com/a</a></p>mylist/123 user/4 series/5';

    expect(cleanDescriptionOf(html)).toBe("作業用\nBGM &lt;3 'x' A");
  });

  it("drops a line that lists three videos or more and folds the blank lines", () => {
    expect(cleanDescriptionOf("前<br>sm1 sm2 sm3<br><br><br>後 sm4")).toBe("前\n\n後 sm4");
  });

  it("keeps whole characters within the limit", () => {
    const whole = pipe("𠮷", Str.repeat(DESCRIPTION_CODE_POINTS));

    expect(cleanDescriptionOf(`${whole}𠮷`)).toBe(whole);
  });
});

describe(foldText, () => {
  it.each(["VOCALOID", "vocaloid", "ＶＯＣＡＬＯＩＤ"])("folds %s", (spelling) => {
    expect(foldText(spelling)).toBe("vocaloid");
  });
});
