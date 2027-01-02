import { String as Str, pipe } from "effect";

/** @hime5 extension.shown-values.seconds-per-minute */
const SECONDS_PER_MINUTE = 60;

/** @hime5 extension.shown-values.clock-digits */
const CLOCK_DIGITS = 2;

/** @hime5 extension.shown-values.day-format */
export const DAY_FORMAT = new Intl.DateTimeFormat("sv-SE");

export const clockText = (seconds: number): string => {
  const minutes = String(Math.floor(seconds / SECONDS_PER_MINUTE));
  const rest = pipe(String(seconds % SECONDS_PER_MINUTE), Str.padStart(CLOCK_DIGITS, "0"));
  return `${minutes}:${rest}`;
};

/** @hime5 extension.shown-values.per-hundred */
const PER_HUNDRED = 100;

export const percent = (probability: number): string =>
  `${String(Math.round(probability * PER_HUNDRED))}%`;
