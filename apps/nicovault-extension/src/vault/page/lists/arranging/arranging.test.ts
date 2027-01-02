import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { movedTo, movedToEdge, sideOf } from "./arranging.ts";

describe("arranging", () => {
  const ids = ["a", "b", "c", "d"];

  it("puts what is dragged forward after the one it is dropped on", () => {
    expect(sideOf(ids, { moving: ["a"], target: "c" })).toStrictEqual(Option.some("after"));
    expect(movedTo(ids, { moving: ["a"], target: "c" })).toStrictEqual(
      Option.some(["b", "c", "a", "d"]),
    );
  });

  it("puts what is dragged back before the one it is dropped on", () => {
    expect(sideOf(ids, { moving: ["d"], target: "a" })).toStrictEqual(Option.some("before"));
    expect(movedTo(ids, { moving: ["d"], target: "a" })).toStrictEqual(
      Option.some(["d", "a", "b", "c"]),
    );
  });

  it("moves several together in the order they had", () => {
    expect(movedTo(ids, { moving: ["c", "a"], target: "b" })).toStrictEqual(
      Option.some(["a", "c", "b", "d"]),
    );
    expect(movedToEdge(ids, { moving: ["c", "a"], toEnd: true })).toStrictEqual([
      "b",
      "d",
      "a",
      "c",
    ]);
  });

  it("does nothing on what is dragged itself or on something from elsewhere", () => {
    expect(movedTo(ids, { moving: ["b", "c"], target: "c" })).toStrictEqual(Option.none());
    expect(movedTo(ids, { moving: ["elsewhere"], target: "a" })).toStrictEqual(Option.none());
  });
});
