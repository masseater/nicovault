import type { ViewChoice } from "@nicovault/schema";
import { Array as Arr, Number as Num, Option, pipe } from "effect";

type Choice = typeof ViewChoice.Type;

/** @hime5 extension.view-picker.gap */
const GAP = 8;

const made = (kind: "div" | "p", text: string): HTMLElement => {
  const element = globalThis.document.createElement(kind);
  element.textContent = text;
  return element;
};

const chip = (videoId: string, { isInside, name, viewId }: Choice): HTMLButtonElement => {
  const button = globalThis.document.createElement("button");
  button.type = "button";
  button.className = "nicovault-view";
  button.dataset["nicovaultVideo"] = videoId;
  button.dataset["nicovaultView"] = viewId;
  button.setAttribute("aria-pressed", String(isInside));
  button.textContent = name;
  return button;
};

const anchorOf = (videoId: string): Option.Option<Element> => {
  const own = `.nicovault[data-nicovault-video="${videoId}"]`;
  return pipe(
    Option.fromNullOr(globalThis.document.querySelector(`${own}:hover`)),
    Option.orElse(() => Option.fromNullOr(globalThis.document.querySelector(own))),
  );
};

const placeBy = (panel: HTMLElement, anchor: Element): DOMRect => {
  const { bottom, right, top } = anchor.getBoundingClientRect();
  const { height, width } = panel.getBoundingClientRect();
  const { clientHeight, clientWidth } = globalThis.document.documentElement;
  const left = pipe(right - width, Num.clamp({ minimum: GAP, maximum: clientWidth - width - GAP }));
  const below = bottom + GAP;
  const above = top - GAP - height;
  const block = pipe(
    Option.some(below),
    Option.filter(() => below + height <= clientHeight),
    Option.getOrElse(() => Math.max(above, GAP)),
  );
  panel.style.setProperty("inset-inline-start", `${String(left)}px`);
  panel.style.setProperty("inset-block-start", `${String(block)}px`);
  return panel.getBoundingClientRect();
};

const settledBy = (panel: HTMLElement, videoId: string): HTMLElement => {
  pipe(
    anchorOf(videoId),
    Option.map((anchor) => placeBy(panel, anchor)),
  );
  return panel;
};

const opened = (videoId: string, children: readonly HTMLElement[]): HTMLElement => {
  const panel = made("div", "");
  panel.className = "nicovault-picker";
  panel.popover = "auto";
  panel.append(...children);
  panel.addEventListener("toggle", (event) => {
    if (event.newState === "closed") {
      panel.remove();
    }
  });
  globalThis.document.body.append(panel);
  panel.showPopover();
  return settledBy(panel, videoId);
};

const current = (): Option.Option<HTMLElement> =>
  Option.fromNullOr(
    globalThis.document.querySelector<HTMLElement>(".nicovault-picker:popover-open"),
  );

export const showViews = (videoId: string, views: readonly Choice[]): Option.Option<HTMLElement> =>
  pipe(
    Option.some(views),
    Option.filter(Arr.isReadonlyArrayNonEmpty),
    Option.map((choices) => {
      const row = made("div", "");
      row.className = "nicovault-views";
      row.append(
        ...pipe(
          choices,
          Arr.map((choice) => chip(videoId, choice)),
        ),
      );
      return opened(videoId, [made("p", "ビューに追加"), row]);
    }),
  );

export const showTrouble = (videoId: string, text: string): HTMLElement => {
  const note = made("p", text);
  note.className = "nicovault-trouble";
  note.setAttribute("role", "alert");
  return pipe(
    current(),
    Option.match({
      onNone: () => opened(videoId, [note]),
      onSome: (panel) => {
        panel.append(note);
        return settledBy(panel, videoId);
      },
    }),
  );
};

/** @hime5 extension.view-picker.picked */
export type Picked = Readonly<{ viewId: string; videoId: string; isInside: boolean }>;

export const pickedBy = (button: HTMLElement): Picked => {
  const { nicovaultVideo = "", nicovaultView = "" } = button.dataset;
  return {
    viewId: nicovaultView,
    videoId: nicovaultVideo,
    isInside: button.getAttribute("aria-pressed") !== "true",
  };
};

export const markPicked = ({ isInside, videoId, viewId }: Picked): readonly Element[] =>
  pipe(
    [
      ...globalThis.document.querySelectorAll(
        `.nicovault-view[data-nicovault-view="${viewId}"][data-nicovault-video="${videoId}"]`,
      ),
    ],
    Arr.map((button) => {
      button.setAttribute("aria-pressed", String(isInside));
      return button;
    }),
  );
