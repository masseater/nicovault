import { Array as Arr, Record, pipe } from "effect";

export const made = <Kind extends keyof HTMLElementTagNameMap>(
  kind: Kind,
  attributes: Readonly<Record<string, string>>,
): HTMLElementTagNameMap[Kind] => {
  const element = globalThis.document.createElement(kind);
  pipe(
    Record.toEntries(attributes),
    Arr.map(([name, value]) => {
      element.setAttribute(name, value);
      return name;
    }),
  );
  return element;
};
