import { Button } from "@r_masseater/dorvelin";
import type { Html } from "effect/ui/html";

import type { Tone } from "./buttons.ts";
import { Icon } from "./icon.ts";
import type { IconName } from "./icon.ts";

/** @stability experimental */
export const LabeledButton = <Msg>({
  disabled = false,
  html,
  icon,
  label,
  onPress,
  tone = "plain",
}: Readonly<{
  html: Html.H<Msg>;
  icon: IconName;
  label: string;
  onPress: NoInfer<Msg>;
  tone?: Tone;
  disabled?: boolean;
}>): ReturnType<Html.H<Msg>["button"]["attr"]> =>
  Button(html, {
    element: html.button.class("button button-labeled", `button-${tone}`),
    props: { disabled },
    onPress,
  }).children(Icon(html, icon), label);
