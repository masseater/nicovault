import { Option } from "effect";
import { describe, expect, it } from "vite-plus/test";

import { addRow, completed, negated, removeRow, replaceRow } from "./edit-expr.ts";
import type { Expr } from "./edit-expr.ts";

const tag = (value: string): Expr => ({ _tag: "Tag", value, mode: "exact", lockedOnly: false });

/** @hime5 extension.edit-expr-test.nested */
const NESTED: Expr = {
  _tag: "All",
  items: [tag("a"), { _tag: "Not", item: { _tag: "Any", items: [tag("b"), tag("c")] } }],
};

/** @hime5 extension.edit-expr-test.second */
const SECOND = 1;

/** @hime5 extension.edit-expr-test.in-group */
const IN_GROUP = { group: [SECOND], row: 0 };

describe("editing a condition tree", () => {
  it("changes only the named row, also inside an excluded group", () => {
    expect(replaceRow(NESTED, IN_GROUP, tag("z"))).toStrictEqual({
      _tag: "All",
      items: [tag("a"), { _tag: "Not", item: { _tag: "Any", items: [tag("z"), tag("c")] } }],
    });
    expect(removeRow(NESTED, { group: [], row: SECOND })).toStrictEqual({
      _tag: "All",
      items: [tag("a")],
    });
    expect(addRow(NESTED, [], tag("d"))).toMatchObject({ items: { length: 3 } });
  });

  it("does not stack exclusions", () => {
    const excluded = negated(tag("a"), true);

    expect(negated(excluded, true)).toStrictEqual(excluded);
    expect(negated(excluded, false)).toStrictEqual(tag("a"));
  });

  it("leaves out rows that are not filled in yet", () => {
    const half = addRow(NESTED, [], tag(" "));

    expect(completed(half)).toStrictEqual(Option.some(NESTED));
    expect(completed(tag(""))).toStrictEqual(Option.none());
  });
});
