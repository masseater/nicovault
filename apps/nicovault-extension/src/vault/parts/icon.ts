import type { Html } from "effect/ui/html";

/** @hime5 extension.icon.shapes */
const SHAPES = {
  addToView: "M4 6h16M4 12h9M4 18h9M18 13v8M14 17h8",
  remove: "M4 6h16M4 12h9M4 18h9M14 17h8",
  undo: "M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-2",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  importList: "M4 6h16M4 12h8M4 18h8M17 11v9M13 16l4 4 4-4",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5",
  pause: "M8 5v14M16 5v14",
  play: "M7 5l12 7-12 7z",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  videos: "M4 5h16v14H4zM10 9l5 3-5 3z",
  shuffle: "M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M18 4l3 3-3 3M18 14l3 3-3 3",
  rules: "M4 6h16M7 12h10M10 18h4",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  save: "M12 4v11M7 10l5 5 5-5M4 20h16",
  open: "M12 15V4M7 9l5-5 5 5M4 20h16",
} as const;

export type IconName = keyof typeof SHAPES;

/** @stability experimental */
export const Icon = <Msg>(
  html: Html.H<Msg>,
  name: IconName,
): ReturnType<Html.H<Msg>["svg"]["attr"]> =>
  html.svg
    .class("icon")
    .attrs({
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    })
    .children(html.path.attr("d", SHAPES[name]));
