import { DESCRIPTION_CODE_POINTS } from "@nicovault/schema";
import { Array as Arr, Option, String as Str, flow, pipe } from "effect";

/** @hime5 sorting.clean-text.named-entities */
const NAMED_ENTITIES: ReadonlyMap<string, string> = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", " "],
]);

/** @hime5 sorting.clean-text.last-code-point */
const LAST_CODE_POINT = 1_114_111;

/** @hime5 sorting.clean-text.entity-start */
const ENTITY_START = 1;

/** @hime5 sorting.clean-text.entity-end */
const ENTITY_END = -1;

const characterOf = (code: string): string =>
  pipe(
    Number(code),
    Option.liftPredicate((point) => Number.isInteger(point) && point <= LAST_CODE_POINT),
    Option.map((point) => String.fromCodePoint(point)),
    Option.getOrElse(() => ""),
  );

const decodeEntity = (token: string): string => {
  const body = pipe(token, Str.slice(ENTITY_START, ENTITY_END), Str.toLowerCase);
  if (Str.startsWith("#x")(body)) {
    return characterOf(Str.replace("#", "0")(body));
  }
  if (Str.startsWith("#")(body)) {
    return characterOf(Str.replace("#", "")(body));
  }
  return pipe(
    Option.fromUndefinedOr(NAMED_ENTITIES.get(body)),
    Option.getOrElse(() => token),
  );
};

const decodeEntities = flow(
  Str.split(/(?<entity>&(?:#x[0-9a-f]+|#\d+|[a-z]+);)/giu),
  Arr.map((token) => {
    if (/^&.+;$/u.test(token)) {
      return decodeEntity(token);
    }
    return token;
  }),
  Arr.join(""),
);

const withoutMarkup = flow(
  Str.replaceAll(/<br\s*\/?>|<\/(?:p|div|li)>/giu, "\n"),
  Str.replaceAll(/<[^>]*>/gu, ""),
);

const withoutReferences = flow(
  Str.replaceAll(/https?:\/\/[^\s"'<>、。）」]+/gu, ""),
  Str.replaceAll(/\b(?:mylist|user|series)\/\d+/gu, ""),
);

const withoutPromotion = (line: string): string => {
  if (/(?:\b(?:sm|nm|so)\d+\b[\s,、・/|]*){3,}/u.test(line)) {
    return "";
  }
  return Str.trim(line);
};

const firstCodePoints = flow(
  Arr.fromIterable<string>,
  Arr.take(DESCRIPTION_CODE_POINTS),
  Arr.join(""),
);

export const cleanDescriptionOf = (html: string): string =>
  pipe(
    html,
    withoutMarkup,
    decodeEntities,
    withoutReferences,
    Str.split("\n"),
    Arr.map(withoutPromotion),
    Arr.join("\n"),
    Str.replaceAll(/\n{3,}/gu, "\n\n"),
    Str.normalize("NFC"),
    Str.trim,
    firstCodePoints,
    Str.trim,
  );

export const foldText: (text: string) => string = flow(Str.normalize("NFKC"), Str.toLowerCase);
