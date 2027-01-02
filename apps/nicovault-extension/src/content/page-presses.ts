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
  Created: { videoId: Schema.String, name: Schema.NonEmptyString },
  Moved: { videoId: Schema.String },
  Stopped: {},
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

type Found = Option.Option<typeof Press.Type>;

/** @hime5 extension.page-presses.own-parts */
const OWN_PARTS: readonly Readonly<{
  selector: string;
  press: (part: HTMLElement) => typeof Press.Type;
}>[] = [
  { selector: `.${OPEN}`, press: () => Press.cases.Opened.make({}) },
  { selector: `.${IMPORT}`, press: () => Press.cases.Imported.make({}) },
  { selector: ".nicovault-view", press: (part) => Press.cases.Placed.make(pickedBy(part)) },
  {
    selector: ".nicovault-create",
    press: (part) =>
      Press.cases.Created.make({
        videoId: videoOf(part),
        name: part.dataset["nicovaultName"] ?? videoOf(part),
      }),
  },
  {
    selector: ".nicovault-step",
    press: (part) => Press.cases.Moved.make({ videoId: videoOf(part) }),
  },
  { selector: ".nicovault-stop", press: () => Press.cases.Stopped.make({}) },
];

const ownPress = (event: Event): Found => {
  const button = within(event, ".nicovault");
  const opener: Found = pipe(
    OWN_PARTS,
    Arr.findFirst(({ press, selector }) => pipe(within(event, selector), Option.map(press))),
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
    Option.orElse((): Found => opener),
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
    within(event, MYLIST),
    Option.filter(() => !isShifted(event) && !isIgnoredKey(event)),
    Option.bindTo("item"),
    Option.bind("videoId", ({ item }) => videoIn(item.ownerDocument.location.href)),
    Option.flatMap(({ item, videoId }) => {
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
