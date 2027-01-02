import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { IconButton } from "./buttons.ts";

/** @stability experimental */
export const Modal = <Msg>({
  children,
  html,
  onClose,
  title,
}: Readonly<{
  html: Html.H<Msg>;
  title: string;
  onClose: NoInfer<Msg>;
  children: readonly View.Content<Msg>[];
}>): View.Content<Msg> =>
  html.dialog
    .class("modal")
    .attr("aria-label", title)
    .modal(true)
    .on("cancel", onClose)
    .children(
      html.header
        .class("modal-head")
        .children(
          html.h2(title),
          IconButton({ html, icon: "close", label: "閉じる", onPress: onClose }),
        ),
      html.div.class("modal-body").children(children),
    );
