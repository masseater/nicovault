import { Slider } from "@r_masseater/dorvelin";
import { Array as Arr, pipe } from "effect";
import type { Html } from "effect/ui/html";

/** @hime5 extension.threshold.range */
type Range = Readonly<{ min: number; max: number; step: number }>;

/** @hime5 extension.threshold.probability */
const PROBABILITY: Range = { min: 0, max: 1, step: 0.01 };

/** @stability experimental */
export const Threshold = <Msg>({
  html,
  label,
  onMove,
  range = PROBABILITY,
  shown,
  values,
}: Readonly<{
  html: Html.H<Msg>;
  label: string;
  values: readonly number[];
  shown: string;
  range?: Range;
  onMove: (values: readonly number[]) => NoInfer<Msg>;
}>): ReturnType<Html.H<Msg>["div"]["attr"]> => {
  const moved = ({ value }: Readonly<{ value: number | readonly number[] }>): NoInfer<Msg> =>
    onMove(pipe([value], Arr.flatMap(Arr.ensure)));
  return html.div.class("threshold").children(
    html.span.class("threshold-label").children(label),
    Slider(html, {
      props: { ...range, value: values },
      onEmit: { Moved: moved, Committed: moved },
      view: (slider) => {
        const thumbs = pipe(
          values,
          Arr.map((_value, index) => {
            const element = html.div.class("slider-thumb").key(String(index));
            const input = html.input.attr("aria-label", label);
            return slider.thumb({ element, input, index });
          }),
        );
        const indicator = slider.indicator(html.div.class("slider-indicator"));
        const track = slider.track(html.div.class("slider-track")).children(indicator, ...thumbs);
        return slider.control(slider.root(html.div.class("slider"))).children(track);
      },
    }),
    html.output.class("threshold-value").children(shown),
  );
};
