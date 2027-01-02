import type { DeterministicExpr } from "@nicovault/schema";
import { Array as Arr, Option, Predicate, String as Str, pipe } from "effect";

export type Expr = typeof DeterministicExpr.Type;

/** @hime5 extension.edit-expr.place */
export type Place = Readonly<{ group: readonly number[]; row: number }>;

type Group = Extract<Expr, { _tag: "All" | "Any" }>;

/** @hime5 extension.edit-expr.ruleless */
const RULELESS: Group = { _tag: "All", items: [] };

export const isNot = Predicate.isTagged("Not");

export const isGroup = (expr: Expr): expr is Group =>
  Predicate.isTagged(expr, "All") || Predicate.isTagged(expr, "Any");

export const bare = (expr: Expr): Expr => {
  if (isNot(expr)) {
    return bare(expr.item);
  }
  return expr;
};

export const negated = (expr: Expr, isExcluded: boolean): Expr => {
  if (isExcluded) {
    return { _tag: "Not", item: bare(expr) };
  }
  return bare(expr);
};

export const rooted = (expr: Expr): Group => {
  if (isGroup(expr)) {
    return expr;
  }
  return { _tag: "All", items: [expr] };
};

const withItems = (expr: Expr, change: (items: readonly Expr[]) => readonly Expr[]): Expr => {
  if (isNot(expr)) {
    return { ...expr, item: withItems(expr.item, change) };
  }
  if (isGroup(expr)) {
    return { ...expr, items: change(expr.items) };
  }
  return expr;
};

const inGroup = (
  expr: Expr,
  group: readonly number[],
  change: (items: readonly Expr[]) => readonly Expr[],
): Expr =>
  Arr.match(group, {
    onEmpty: () => withItems(expr, change),
    onNonEmpty: ([head, ...rest]) =>
      withItems(
        expr,
        Arr.map((item, index) => {
          if (index === head) {
            return inGroup(item, rest, change);
          }
          return item;
        }),
      ),
  });

export const addRow = (root: Expr, group: readonly number[], row: Expr): Expr =>
  inGroup(root, group, Arr.append(row));

export const replaceRow = (root: Expr, { group, row }: Place, next: Expr): Expr =>
  inGroup(
    root,
    group,
    Arr.map((item, index) => {
      if (index === row) {
        return next;
      }
      return item;
    }),
  );

export const removeRow = (root: Expr, { group, row }: Place): Expr =>
  inGroup(
    root,
    group,
    Arr.filter((_item, index) => index !== row),
  );

const isComplete = (expr: Expr): boolean => {
  if (Predicate.isTagged(expr, "Tag")) {
    return Str.isNonEmpty(Str.trim(expr.value));
  }
  if (Predicate.isTagged(expr, "Text")) {
    return Str.isNonEmpty(Str.trim(expr.query)) && Arr.isReadonlyArrayNonEmpty(expr.fields);
  }
  if (Predicate.isTagged(expr, "Owner")) {
    return Arr.isReadonlyArrayNonEmpty(expr.ownerIds);
  }
  return true;
};

const completed = (expr: Expr): Option.Option<Expr> => {
  if (isNot(expr)) {
    return pipe(
      completed(expr.item),
      Option.map((item) => ({ ...expr, item })),
    );
  }
  if (isGroup(expr)) {
    const items = pipe(expr.items, Arr.map(completed), Arr.getSomes);
    return pipe(
      Option.some({ ...expr, items }),
      Option.filter(() => Arr.isReadonlyArrayNonEmpty(items)),
    );
  }
  return pipe(Option.some(expr), Option.filter(isComplete));
};

export const withoutBlanks = (expr: Expr): Expr =>
  pipe(
    completed(expr),
    Option.getOrElse(() => RULELESS),
  );
