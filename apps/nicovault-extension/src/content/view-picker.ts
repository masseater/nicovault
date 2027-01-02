import { LONGEST_NAME } from "@nicovault/schema";
import { Array as Arr, Number as Num, Option, String as Str, pipe } from "effect";

import type { ViewChoice } from "#/worker-protocol/index.ts";

import { made } from "./make-element.ts";

type Choice = typeof ViewChoice.Type;

/** @hime5 extension.view-picker.gap */
const GAP = 8;

const rowOf = (
  page: Document,
  videoId: string,
  { isInside, name, viewId }: Choice,
): HTMLButtonElement => {
  const button = made(page, "button", {
    type: "button",
    "data-nicovault-video": videoId,
    "data-nicovault-view": viewId,
    "aria-pressed": String(isInside),
  });
  button.className = "nicovault-view";
  button.textContent = name;
  return button;
};

const anchorOf = (page: Document, videoId: string): Option.Option<Element> => {
  const own = `.nicovault[data-nicovault-video="${videoId}"]`;
  return pipe(
    Option.fromNullOr(page.querySelector(`${own}:hover`)),
    Option.orElse(() => Option.fromNullOr(page.querySelector(own))),
  );
};

const placeBy = (panel: HTMLElement, anchor: Element): DOMRect => {
  const { bottom, right, top } = anchor.getBoundingClientRect();
  const { height, width } = panel.getBoundingClientRect();
  const { clientHeight, clientWidth } = panel.ownerDocument.documentElement;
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
    anchorOf(panel.ownerDocument, videoId),
    Option.map((anchor) => placeBy(panel, anchor)),
  );
  return panel;
};

const opened = (page: Document, videoId: string, children: readonly HTMLElement[]): HTMLElement => {
  const panel = made(page, "div", {});
  panel.className = "nicovault-picker";
  panel.popover = "auto";
  panel.append(...children);
  panel.addEventListener("toggle", (event) => {
    if (event.newState === "closed") {
      panel.remove();
    }
  });
  panel.addEventListener("keydown", (event) => {
    event.stopPropagation();
  });
  page.body.append(panel);
  panel.showPopover();
  return settledBy(panel, videoId);
};

const current = (page: Document): Option.Option<HTMLElement> =>
  Option.fromNullOr(page.querySelector<HTMLElement>(".nicovault-picker:popover-open"));

const folded = (text: string): string => pipe(text, Str.normalize("NFKC"), Str.toLowerCase);

/** @hime5 nicovault-extension.content.view-picker.parts */
type Parts = Readonly<{
  field: HTMLInputElement;
  rows: readonly HTMLButtonElement[];
  create: HTMLButtonElement;
}>;

const narrowed = ({ create, field, rows }: Parts): readonly HTMLButtonElement[] => {
  const name = Str.trim(field.value);
  const shown = pipe(
    rows,
    Arr.filter((row) => {
      row.hidden = !pipe(folded(row.textContent), Str.includes(folded(name)));
      return !row.hidden;
    }),
  );
  const isKnown = pipe(
    rows,
    Arr.some((row) => folded(row.textContent) === folded(name)),
  );
  create.hidden = Str.isEmpty(name) || isKnown;
  create.dataset["nicovaultName"] = name;
  create.textContent = `「${name}」を作って追加`;
  return shown;
};

const entered = (parts: Parts): Option.Option<HTMLButtonElement> => {
  const shown = narrowed(parts);
  return pipe(
    Arr.head(shown),
    Option.orElseSome(() => parts.create),
    Option.filter(() => Str.isNonEmpty(Str.trim(parts.field.value))),
    Option.map((first) => {
      first.click();
      return first;
    }),
  );
};

const formOf = (page: Document, parts: Parts): HTMLElement => {
  narrowed(parts);
  const form = made(page, "form", {});
  form.className = "nicovault-form";
  form.append(parts.field);
  parts.field.addEventListener("input", () => {
    narrowed(parts);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    entered(parts);
  });
  return form;
};

const chooser = (
  page: Document,
  videoId: string,
  views: readonly Choice[],
): readonly HTMLElement[] => {
  const field = made(page, "input", {
    type: "text",
    maxlength: String(LONGEST_NAME),
    placeholder: "リストを探す、新しく作る",
    "aria-label": "リストを探す、新しく作る",
  });
  field.className = "nicovault-name";
  const rows = pipe(
    views,
    Arr.map((choice) => rowOf(page, videoId, choice)),
  );
  const create = made(page, "button", {
    type: "button",
    "data-nicovault-video": videoId,
  });
  create.className = "nicovault-create";
  const list = made(page, "div", {});
  list.className = "nicovault-views";
  list.append(...rows);
  return [formOf(page, { field, rows, create }), list, create];
};

export const hideViews = (page: Document): Option.Option<HTMLElement> =>
  pipe(
    current(page),
    Option.map((panel) => {
      panel.remove();
      return panel;
    }),
  );

/** @stability unstable */
export const showViews = (
  page: Document,
  videoId: string,
  views: readonly Choice[],
): HTMLElement => {
  hideViews(page);
  const heading = made(page, "p", {});
  heading.className = "nicovault-heading";
  heading.textContent = "保存しました。リストにも追加";
  return opened(page, videoId, [heading, ...chooser(page, videoId, views)]);
};

export const showTrouble = (page: Document, videoId: string, text: string): HTMLElement => {
  const note = made(page, "p", { role: "alert" });
  note.className = "nicovault-trouble";
  note.textContent = text;
  return pipe(
    current(page),
    Option.match({
      onNone: () => opened(page, videoId, [note]),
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

export const markPicked = (
  page: Document,
  { isInside, videoId, viewId }: Picked,
): readonly Element[] =>
  pipe(
    [
      ...page.querySelectorAll(
        `.nicovault-view[data-nicovault-view="${viewId}"][data-nicovault-video="${videoId}"]`,
      ),
    ],
    Arr.map((button) => {
      button.setAttribute("aria-pressed", String(isInside));
      return button;
    }),
  );
