import { Array as Arr, Option, pipe } from "effect";

import type { PlayingPlace } from "#/worker-protocol/index.ts";

import { made } from "./make-element.ts";

type Place = typeof PlayingPlace.Type;

const found = (): readonly Element[] => [
  ...globalThis.document.querySelectorAll(".nicovault-playing"),
];

export const hidePlaying = (): readonly Element[] =>
  pipe(
    found(),
    Arr.map((bar) => {
      bar.remove();
      return bar;
    }),
  );

const stepButton = (label: string, videoId: Option.Option<string>): HTMLElement => {
  const button = made("button", {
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

const textLine = (text: string): HTMLElement => {
  const line = made("p", { title: text });
  line.textContent = text;
  return line;
};

const previousButton = (previous: Place["previous"]): HTMLElement => {
  const button = stepButton("前の動画", previous);
  button.classList.add("nicovault-step-previous");
  return button;
};

const nextButton = (next: Place["next"]): HTMLElement => {
  const button = stepButton(
    "次の動画",
    pipe(
      next,
      Option.map(({ videoId }) => videoId),
    ),
  );
  button.classList.add("nicovault-step-next");
  return button;
};

const stopButton = (): HTMLElement => {
  const button = made("button", {
    type: "button",
    title: "続けて再生をやめる",
    "aria-label": "続けて再生をやめる",
  });
  button.className = "nicovault-stop";
  return button;
};

const textBox = ({ name, next, place, total }: Place): HTMLElement => {
  const following = pipe(
    next,
    Option.match({ onNone: () => "これが最後の動画です", onSome: ({ title }) => `次 ${title}` }),
  );
  const heading = textLine(`${name} ${place.toLocaleString()} / ${total.toLocaleString()}`);
  heading.className = "nicovault-playing-name";
  const text = made("div", {});
  text.className = "nicovault-playing-text";
  text.append(heading, textLine(following));
  return text;
};

/** @stability unstable */
export const showPlaying = (playing: Place): HTMLElement => {
  const { next, previous } = playing;
  hidePlaying();
  const bar = made("section", { "aria-label": "続けて再生" });
  bar.className = "nicovault-playing";
  bar.append(previousButton(previous), textBox(playing), nextButton(next), stopButton());
  globalThis.document.body.append(bar);
  return bar;
};
