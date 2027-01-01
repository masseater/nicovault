import { Array as Arr, Number as Num, Option, String as Str, pipe } from "effect";

/** @hime5 extension.range-text.seconds-per-minute */
const SECONDS_PER_MINUTE = 60;

/** @hime5 extension.range-text.clock-digits */
const CLOCK_DIGITS = 2;

/** @hime5 extension.range-text.clock */
const CLOCK = /^\d+(?::\d{1,2}){0,2}$/u;

/** @hime5 extension.range-text.last-millisecond */
const DAY_LENGTH_MS = 86_399_999;

/** @hime5 extension.range-text.zero */
const ZERO = 0;

/** @hime5 extension.range-text.day-format */
export const DAY_FORMAT = new Intl.DateTimeFormat("sv-SE");

export const clockText = (seconds: number): string => {
  const minutes = String(Math.floor(seconds / SECONDS_PER_MINUTE));
  const rest = pipe(String(seconds % SECONDS_PER_MINUTE), Str.padStart(CLOCK_DIGITS, "0"));
  return `${minutes}:${rest}`;
};

export const clockSeconds = (text: string): Option.Option<number> =>
  pipe(
    Option.some(Str.trim(text)),
    Option.filter((trimmed) => CLOCK.test(trimmed)),
    Option.map((trimmed) =>
      pipe(
        trimmed,
        Str.split(":"),
        Arr.reverse,
        Arr.map((part, place) => Number(part) * SECONDS_PER_MINUTE ** place),
        Num.sumAll,
      ),
    ),
  );

export const countOf = (text: string): Option.Option<number> =>
  pipe(
    text,
    Str.replaceAll(",", ""),
    Num.parse,
    Option.filter((count) => count >= ZERO),
  );

const localMidnight = (day: string): Option.Option<number> =>
  pipe(
    Option.some(Date.parse(`${day}T00:00:00`)),
    Option.filter((epochMs) => Number.isFinite(epochMs) && epochMs >= ZERO),
  );

export const dayStart = localMidnight;

export const dayEnd = (day: string): Option.Option<number> =>
  pipe(
    localMidnight(day),
    Option.map((epochMs) => epochMs + DAY_LENGTH_MS),
  );
