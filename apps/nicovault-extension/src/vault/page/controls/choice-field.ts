import { Array as Arr, Option, pipe } from "effect";
import type { Html } from "effect/ui/html";

export type Choice<Value extends string> = Readonly<{ value: Value; label: string }>;

/** @stability experimental */
export const ChoiceField = <Msg, Value extends string>({
  choices,
  html,
  label,
  onPick,
  value,
}: Readonly<{
  html: Html.H<Msg>;
  label: string;
  choices: readonly Choice<Value>[];
  value: Value;
  onPick: (value: Value) => NoInfer<Msg>;
}>): ReturnType<Html.H<Msg>["select"]["attr"]> =>
  html.select
    .class("choice")
    .attr("aria-label", label)
    .value(value)
    .on("change", (picked) =>
      pipe(
        choices,
        Arr.filter((choice) => choice.value === picked.value),
        Arr.map((choice) => onPick(choice.value)),
        Arr.head,
        Option.getOrUndefined,
      ),
    )
    .children(
      pipe(
        choices,
        Arr.map((choice) =>
          html.option.key(choice.value).attr("value", choice.value).children(choice.label),
        ),
      ),
    );
