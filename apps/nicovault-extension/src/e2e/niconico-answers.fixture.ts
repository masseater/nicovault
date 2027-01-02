import { Array as Arr, Effect, Option, Schedule, String as Str, pipe } from "effect";
import type { Page, Request } from "playwright";

import { act } from "./extension.fixture.ts";
import { pressed } from "./niconico.fixture.ts";
import { settle, steps } from "./vault-page.fixture.ts";

/** @hime5 extension.e2e.niconico-answers.watch-button */
export const WATCH_BUTTON = ".nicovault-watch";

/** @hime5 extension.e2e.niconico-answers.api */
const API = "https://nvapi.nicovideo.jp/v1/users/me";

/** @hime5 extension.e2e.niconico-answers.ok */
export const OK = 200;

const addressOf = (path: string): string => {
  if (pipe(path, Str.startsWith("https://"))) {
    return path;
  }
  return `${API}${path}`;
};

const isWrite = (request: Request): boolean =>
  request.method() !== "GET" && pipe(request.url(), Str.startsWith(API));

const written = (request: Request): string => {
  const { pathname, search } = new URL(request.url());
  return pipe(
    [request.method(), `${pathname}${search}`, request.postData() ?? ""],
    Arr.filter(Str.isNonEmpty),
    Arr.join(" "),
  );
};

export const writesFrom = (page: Page): readonly string[] => {
  const seen = Arr.empty<string>();
  page.on("request", (request) => {
    if (isWrite(request)) {
      seen.push(written(request));
    }
  });
  return seen;
};

/** @hime5 extension.e2e.niconico-answers.catch-up */
const CATCH_UP = { times: 80, schedule: Schedule.spaced("100 millis") };

/** @hime5 extension.e2e.niconico-answers.writes */
export const WRITES = { one: 1, two: 2, four: 4 };

export const reached = (writes: readonly string[], count: number): Effect.Effect<void> =>
  Effect.suspend(() => Effect.succeed(writes.length)).pipe(
    Effect.filterOrFail((length) => length >= count),
    Effect.retry(CATCH_UP),
    Effect.ignore,
  );

export const saved = (page: Page): Effect.Effect<void> =>
  steps([act(() => page.locator(WATCH_BUTTON).click()), pressed(page, WATCH_BUTTON, true), settle]);

export const answering = (
  page: Page,
  {
    json,
    path,
    status,
    times,
  }: Readonly<{
    path: string;
    status: number;
    json: unknown;
    times?: number | undefined;
  }>,
): Effect.Effect<void> =>
  act(() =>
    page
      .context()
      .route(
        addressOf(path),
        (route) => route.fulfill({ status, json }),
        Option.fromUndefinedOr(times).pipe(
          Option.match({ onNone: () => ({}), onSome: (most) => ({ times: most }) }),
        ),
      ),
  ).pipe(Effect.asVoid);
