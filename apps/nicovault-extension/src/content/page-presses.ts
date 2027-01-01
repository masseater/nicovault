import type { Cause } from "effect";
import { Array as Arr, Effect, Option, Queue, Schema, Stream, pipe } from "effect";

import { videoIn } from "./find-video.ts";
import { IMPORT, OPEN } from "./place-buttons.ts";
import { videoOf } from "./vault-button.ts";
import { pickedBy } from "./view-picker.ts";

/** @hime5 extension.page-presses.press */
export const Press = Schema.TaggedUnion({
  Toggled: { videoId: Schema.String },
  Opened: {},
  Imported: {},
  Placed: { viewId: Schema.String, videoId: Schema.String, isInside: Schema.Boolean },
});

/** @hime5 extension.page-presses.kinds */
const KINDS = [
  "pointerdown",
  "mousedown",
  "pointerup",
  "mouseup",
  "click",
  "keydown",
  "keyup",
] as const;

/** @hime5 extension.page-presses.pressing-keys */
const PRESSING_KEYS = new Set(["Enter", " "]);

/** @hime5 extension.page-presses.mylist */
const MYLIST = '[data-element-name="mylist"]';

const within = (event: Event, selector: string): Option.Option<HTMLElement> => {
  if (event.target instanceof Element) {
    return Option.fromNullOr(event.target.closest<HTMLElement>(selector));
  }
  return Option.none();
};

const closeMenu = (item: HTMLElement): boolean =>
  item.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
  );

const isIgnoredKey = (event: Event): boolean =>
  event instanceof KeyboardEvent && !PRESSING_KEYS.has(event.key);

const ownPress = (event: Event): Option.Option<typeof Press.Type> => {
  const button = within(event, ".nicovault");
  const opener = pipe(
    within(event, `.${OPEN}`),
    Option.map(() => Press.cases.Opened.make({})),
    Option.orElse(() =>
      pipe(
        within(event, `.${IMPORT}`),
        Option.map(() => Press.cases.Imported.make({})),
      ),
    ),
    Option.orElse(() =>
      pipe(
        within(event, ".nicovault-view"),
        Option.map((view) => Press.cases.Placed.make(pickedBy(view))),
      ),
    ),
  );
  if (Option.isSome(button) || Option.isSome(opener)) {
    event.stopImmediatePropagation();
  }
  if (event.type !== "click") {
    return Option.none();
  }
  return pipe(
    button,
    Option.map((element) => Press.cases.Toggled.make({ videoId: videoOf(element) })),
    Option.orElse((): Option.Option<typeof Press.Type> => opener),
    Option.map((press) => {
      event.preventDefault();
      return press;
    }),
  );
};

const isShifted = (event: Event): boolean =>
  (event instanceof MouseEvent || event instanceof KeyboardEvent) && event.shiftKey;

const toggledBy = ({ type }: Event, videoId: string): Option.Option<typeof Press.Type> =>
  pipe(
    Option.some(Press.cases.Toggled.make({ videoId })),
    Option.filter(() => type === "click" || type === "keydown"),
  );

const nativePress = (event: Event): Option.Option<typeof Press.Type> =>
  pipe(
    Option.all([within(event, MYLIST), videoIn(globalThis.location.href)]),
    Option.filter(() => !isShifted(event) && !isIgnoredKey(event)),
    Option.flatMap(([item, videoId]) => {
      event.stopImmediatePropagation();
      event.preventDefault();
      const press = toggledBy(event, videoId);
      pipe(
        press,
        Option.map(() => closeMenu(item)),
      );
      return press;
    }),
  );

const listenerOf =
  (queue: Queue.Enqueue<typeof Press.Type, Cause.Done>) =>
  (event: Event): void => {
    pipe(
      ownPress(event),
      Option.orElse(() => nativePress(event)),
      Option.map((press) => Queue.offerUnsafe(queue, press)),
    );
  };

/** @hime5 extension.page-presses.page-presses */
export const pagePresses: Stream.Stream<typeof Press.Type> = Stream.callback((queue) =>
  Effect.sync(() => {
    const listen = listenerOf(queue);
    return pipe(
      KINDS,
      Arr.map((kind) => {
        globalThis.addEventListener(kind, listen, { capture: true });
        return kind;
      }),
    );
  }),
);
