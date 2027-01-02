import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { DAY_FORMAT, clockText } from "#/vault/page/shown-values.ts";

import { clockSeconds, countOf, dayEnd, dayStart } from "./range-text.ts";

/** @hime5 extension.range-text-test.numbers */
const NUMBERS = { length: 3605, count: 10_000, nextMillisecond: 1 };

describe("range fields", () => {
  it.each([
    { text: "5:00", seconds: 300 },
    { text: "1:00:05", seconds: 3605 },
    { text: "90", seconds: 90 },
  ])("reads $text as $seconds seconds", ({ seconds, text }) => {
    expect(clockSeconds(text)).toStrictEqual(Option.some(seconds));
  });

  it.each(["", "abc", "1:2:3:4", "-5"])("ignores %s as a length", (text) => {
    expect(clockSeconds(text)).toStrictEqual(Option.none());
  });

  it("writes minutes and two digits of seconds", () => {
    expect(clockText(NUMBERS.length)).toBe("60:05");
  });

  it("reads counts with separators", () => {
    expect(countOf("10,000")).toStrictEqual(Option.some(NUMBERS.count));
    expect(countOf("-1")).toStrictEqual(Option.none());
  });

  it("covers the whole local day", () => {
    const start = Option.getOrThrow(dayStart("2026-12-31"));
    const end = Option.getOrThrow(dayEnd("2026-12-31"));

    expect(DAY_FORMAT.format(start)).toBe("2026-12-31");
    expect(DAY_FORMAT.format(end)).toBe("2026-12-31");
    expect(DAY_FORMAT.format(end + NUMBERS.nextMillisecond)).toBe("2027-01-01");
  });
});
