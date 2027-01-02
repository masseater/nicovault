import { Array as Arr, Option, pipe } from "effect";

import type { PlayingPlace } from "#/worker-protocol/index.ts";

import { made } from "./make-element.ts";

type Place = typeof PlayingPlace.Type;

const found = (page: Document): readonly Element[] => [
  ...page.querySelectorAll(".nicovault-playing"),
];

export const hidePlaying = (page: Document): readonly Element[] =>
  pipe(
    found(page),
    Arr.map((bar) => {
      bar.remove();
      return bar;
    }),
  );

const stepButton = (page: Document, label: string, videoId: Option.Option<string>): HTMLElement => {
  const button = made(page, "button", {
    type: "button",
    title: label,
    "aria-label": label,
    "data-nicovault-video": pipe(
      videoId,
      Option.getOrElse(() => ""),
    ),
  });
  button.classList.add("nicovault-step");
  button.disabled = Option.isNone(videoId);
  return button;
};

const textLine = (page: Document, text: string): HTMLElement => {
  const line = made(page, "p", { title: text });
  line.textContent = text;
  return line;
};

const previousButton = (page: Document, previous: Place["previous"]): HTMLElement => {
  const button = stepButton(page, "前の動画", previous);
  button.classList.add("nicovault-step-previous");
  return button;
};

const nextButton = (page: Document, next: Place["next"]): HTMLElement => {
  const button = stepButton(
    page,
    "次の動画",
    pipe(
      next,
      Option.map(({ videoId }) => videoId),
    ),
  );
  button.classList.add("nicovault-step-next");
  return button;
};

const stopButton = (page: Document): HTMLElement => {
  const button = made(page, "button", {
    type: "button",
    title: "続けて再生をやめる",
    "aria-label": "続けて再生をやめる",
  });
  button.className = "nicovault-stop";
  return button;
};

const textBox = (page: Document, { name, next, place, total }: Place): HTMLElement => {
  const following = pipe(
    next,
    Option.match({ onNone: () => "これが最後の動画です", onSome: ({ title }) => `次 ${title}` }),
  );
  const heading = textLine(page, `${name} ${place.toLocaleString()} / ${total.toLocaleString()}`);
  heading.className = "nicovault-playing-name";
  const text = made(page, "div", {});
  text.className = "nicovault-playing-text";
  text.append(heading, textLine(page, following));
  return text;
};

/** @stability unstable */
export const showPlaying = (page: Document, playing: Place): HTMLElement => {
  const { next, previous } = playing;
  hidePlaying(page);
  const bar = made(page, "section", { "aria-label": "続けて再生" });
  bar.className = "nicovault-playing";
  bar.append(
    previousButton(page, previous),
    textBox(page, playing),
    nextButton(page, next),
    stopButton(page),
  );
  page.body.append(bar);
  return bar;
};
