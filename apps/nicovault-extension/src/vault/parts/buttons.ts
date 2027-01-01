import { Button } from "@r_masseater/dorvelin";
import type { Html } from "effect/ui/html";

import { Icon } from "./icon.ts";
import type { IconName } from "./icon.ts";

type ButtonView<Msg> = ReturnType<Html.H<Msg>["button"]["attr"]>;

/** @hime5 extension.buttons.tone */
export type Tone = "plain" | "strong" | "danger";

/** @stability experimental */
export const TextButton = <Msg>({
  disabled = false,
  html,
  label,
  onPress,
  tone = "plain",
}: Readonly<{
  html: Html.H<Msg>;
  label: string;
  onPress: NoInfer<Msg>;
  tone?: Tone;
  disabled?: boolean;
}>): ButtonView<Msg> =>
  Button(html, {
    element: html.button.class("button", `button-${tone}`),
    props: { disabled },
    onPress,
  }).children(label);

/** @stability experimental */
export const IconButton = <Msg>({
  disabled = false,
  html,
  icon,
  label,
  onPress,
}: Readonly<{
  html: Html.H<Msg>;
  icon: IconName;
  label: string;
  onPress: NoInfer<Msg>;
  disabled?: boolean;
}>): ButtonView<Msg> =>
  Button(html, {
    element: html.button.class("icon-button").attrs({ "aria-label": label, title: label }),
    props: { disabled },
    onPress,
  }).children(Icon(html, icon));
