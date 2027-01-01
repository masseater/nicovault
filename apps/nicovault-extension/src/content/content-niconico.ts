import { ContentRequest, ContentResponse } from "@nicovault/schema";
import { ExtensionArea, extensionAreaLayer, savedIdsOf } from "@nicovault/storage/content";
import { Array as Arr, Effect, Queue, Schema, Stream, Struct, SubscriptionRef, pipe } from "effect";

import { callChrome } from "#/chrome/index.ts";
import { fetchVideo, niconicoLayer } from "#/niconico/index.ts";

import { Press, pagePresses } from "./page-presses.ts";
import { placeButtons } from "./place-buttons.ts";
import type { Marks } from "./vault-button.ts";

import styles from "./styles.css?inline";

/** @hime5 extension.content-niconico.failure-shown */
const FAILURE_SHOWN = "4 seconds";

/** @hime5 extension.content-niconico.between-draws */
const BETWEEN_DRAWS = "50 millis";

/** @hime5 extension.content-niconico.latest-only */
const LATEST_ONLY = { bufferSize: 1, strategy: "sliding" } as const;

/** @hime5 extension.content-niconico.watched */
const WATCHED = { childList: true, subtree: true };

const sent = Effect.fn(function* sent(request: typeof ContentRequest.Type) {
  const message = yield* Schema.encodeEffect(ContentRequest)(request);
  const answer = yield* callChrome((): Promise<unknown> => chrome.runtime.sendMessage(message));
  return yield* Schema.decodeUnknownEffect(ContentResponse)(answer);
});

const changeOf = Effect.fn(function* changeOf(videoId: string, isSaved: boolean) {
  if (isSaved) {
    return yield* sent({ _tag: "RemoveSavedVideo", videoId });
  }
  const video = yield* fetchVideo(videoId);
  return yield* sent({ _tag: "UpsertCapturedVideo", video });
});

/** @hime5 extension.content-niconico.none */
const NONE: ReadonlySet<string> = new Set();

const withId =
  (videoId: string) =>
  (ids: ReadonlySet<string>): ReadonlySet<string> =>
    new Set([...ids, videoId]);

const withoutId =
  (videoId: string) =>
  (ids: ReadonlySet<string>): ReadonlySet<string> =>
    new Set(
      pipe(
        [...ids],
        Arr.filter((known) => known !== videoId),
      ),
    );

/** @hime5 nicovault-extension.content.content-niconico.shown */
type Shown = SubscriptionRef.SubscriptionRef<Marks>;

const showFailure = Effect.fn(function* showFailure(shown: Shown, videoId: string) {
  yield* SubscriptionRef.update(shown, Struct.evolve({ failed: withId(videoId) }));
  yield* Effect.sleep(FAILURE_SHOWN);
  yield* SubscriptionRef.update(shown, Struct.evolve({ failed: withoutId(videoId) }));
});

const toggled = Effect.fn(function* toggled(shown: Shown, videoId: string) {
  const { busy, saved } = yield* SubscriptionRef.get(shown);
  if (busy.has(videoId)) {
    return;
  }
  yield* SubscriptionRef.update(shown, Struct.evolve({ busy: withId(videoId) }));
  const isDone = yield* changeOf(videoId, saved.has(videoId)).pipe(
    Effect.map(ContentResponse.guards.Ok),
    Effect.orElseSucceed(() => false),
  );
  yield* SubscriptionRef.update(shown, Struct.evolve({ busy: withoutId(videoId) }));
  if (!isDone) {
    yield* showFailure(shown, videoId);
  }
});

const answered = Effect.fn(function* answered(shown: Shown, press: typeof Press.Type) {
  yield* Press.match(press, {
    Toggled: ({ videoId }) => toggled(shown, videoId),
    Opened: () => sent({ _tag: "OpenVaultTab" }).pipe(Effect.asVoid),
    Imported: () => sent({ _tag: "OpenImport" }).pipe(Effect.asVoid),
  });
}, Effect.exit);

/** @hime5 extension.content-niconico.page-changes */
const pageChanges = Stream.callback<string>(
  (queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const observer = new MutationObserver(() => {
          Queue.offerUnsafe(queue, "changed");
        });
        observer.observe(globalThis.document, WATCHED);
        return observer;
      }),
      (observer) =>
        Effect.sync(() => {
          observer.disconnect();
        }),
    ),
  LATEST_ONLY,
);

/** @hime5 extension.content-niconico.styled */
const styled = Effect.promise(() => {
  const sheet = new CSSStyleSheet();
  globalThis.document.adoptedStyleSheets.push(sheet);
  return sheet.replace(styles);
});

/** @hime5 extension.content-niconico.hooked */
const hooked = Effect.gen(function* hooked() {
  yield* styled;
  const shown = yield* SubscriptionRef.make<Marks>({ saved: NONE, busy: NONE, failed: NONE });
  const area = yield* ExtensionArea;
  const saves = savedIdsOf(area).pipe(
    Stream.runForEach((saved) => SubscriptionRef.update(shown, Struct.assign({ saved }))),
  );
  const presses = pagePresses.pipe(
    Stream.mapEffect((press) => answered(shown, press), { concurrency: "unbounded" }),
    Stream.runDrain,
  );
  const draws = SubscriptionRef.changes(shown).pipe(
    Stream.merge(pageChanges),
    Stream.runForEach(
      Effect.fn(function* draw() {
        const marks = yield* SubscriptionRef.get(shown);
        placeButtons(marks);
        yield* Effect.sleep(BETWEEN_DRAWS);
      }),
    ),
  );
  yield* Effect.all([saves, presses, draws], { concurrency: "unbounded", discard: true });
});

hooked.pipe(Effect.provide([niconicoLayer, extensionAreaLayer]), Effect.runFork);
