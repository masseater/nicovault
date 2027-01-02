import { Array as Arr, Record, pipe } from "effect";

export const made = <Kind extends keyof HTMLElementTagNameMap>(
  page: Document,
  kind: Kind,
  attributes: Readonly<Record<string, string>>,
): HTMLElementTagNameMap[Kind] => {
  const element = page.createElement(kind);
  pipe(
    Record.toEntries(attributes),
    Arr.map(([name, value]) => {
      element.setAttribute(name, value);
      return name;
    }),
  );
  return element;
};
