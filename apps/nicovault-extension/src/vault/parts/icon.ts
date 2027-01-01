import type { Html } from "effect/ui/html";

/** @hime5 extension.icon.shapes */
const SHAPES = {
  pin: "M9 3h6l-1 7 3 3H7l3-3zM12 13v8",
  block: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
  close: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0",
  importList: "M4 6h16M4 12h8M4 18h8M17 11v9M13 16l4 4 4-4",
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
