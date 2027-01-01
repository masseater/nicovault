import type { PredicateSpec, SemanticBinding, VerdictRecord } from "@nicovault/schema";
import { Array as Arr, Record, pipe } from "effect";
import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import { IconButton, Threshold } from "#/vault/parts/index.ts";

import { spreadOf } from "./spread.ts";

type Binding = typeof SemanticBinding.Type;

type Spec = typeof PredicateSpec.Type;

type BindingOf<Kind extends Binding["kind"]> = Extract<Binding, { kind: Kind }>;

/** @stability experimental */
export type BindingEditing<Msg> = Readonly<{
  html: Html.H<Msg>;
  binding: Binding;
  spec: Spec;
  verdicts: readonly (typeof VerdictRecord.Type)[];
  onChange: (binding: Binding) => NoInfer<Msg>;
  onRemove: NoInfer<Msg>;
}>;

/** @hime5 extension.binding-editor.per-hundred */
const PER_HUNDRED = 100;

/** @hime5 extension.binding-editor.score-digits */
const SCORE_DIGITS = 1;

/** @hime5 extension.binding-editor.before */
const BEFORE = 1;

/** @hime5 extension.binding-editor.halves */
const HALVES = 2;

/** @hime5 extension.binding-editor.defaults */
const DEFAULTS = { minProb: 0.75, grayLow: 0.4, minConfidence: 0.6 } as const;

export const percent = (probability: number): string =>
  `${String(Math.round(probability * PER_HUNDRED))}%`;

export const bindingFor = ({ predicateHash, question }: Spec): Binding => {
  if (question.type === "noul") {
    const { grayLow, minProb } = DEFAULTS;
    return { kind: "noul", predicateHash, minProb, grayLow };
  }
  const { minConfidence } = DEFAULTS;
  if (question.type === "choice") {
    const acceptedChoices = pipe(Record.keys(question.criteria), Arr.take(BEFORE));
    return { kind: "choice", predicateHash, acceptedChoices, minConfidence };
  }
  const maxScore = question.criteria.length - BEFORE;
  return { kind: "score", predicateHash, minScore: maxScore / HALVES, maxScore, minConfidence };
};

const Spread = <Msg>(
  html: Html.H<Msg>,
  heights: readonly number[],
): ReturnType<Html.H<Msg>["div"]["attr"]> =>
  html.div
    .class("spread")
    .attr("aria-hidden", "true")
    .children(
      pipe(
        heights,
        Arr.map((height, bin) => html.span.key(String(bin)).style({ blockSize: percent(height) })),
      ),
    );

const noulFields = <Msg>(
  { html, onChange, verdicts }: BindingEditing<Msg>,
  binding: BindingOf<"noul">,
): readonly View.Content<Msg>[] => [
  html.div.class("spread-slider").children(
    Spread(html, spreadOf(verdicts, binding.predicateHash)),
    Threshold({
      html,
      label: "要確認と採用の境目",
      values: [binding.grayLow, binding.minProb],
      shown: `要確認 ${percent(binding.grayLow)} 採用 ${percent(binding.minProb)}`,
      onMove: ([grayLow = binding.grayLow, minProb = binding.minProb]) =>
        onChange({ ...binding, grayLow, minProb }),
    }),
  ),
];

const ConfidenceField = <Msg>(
  { html, onChange }: BindingEditing<Msg>,
  binding: BindingOf<"choice"> | BindingOf<"score">,
): View.Content<Msg> =>
  Threshold({
    html,
    label: "確信度",
    values: [binding.minConfidence],
    shown: percent(binding.minConfidence),
    onMove: ([minConfidence = binding.minConfidence]) => onChange({ ...binding, minConfidence }),
  });

const choiceFields = <Msg>(
  editing: BindingEditing<Msg>,
  binding: BindingOf<"choice">,
  names: readonly string[],
): readonly View.Content<Msg>[] => {
  const { html, onChange } = editing;
  return [
    ...pipe(
      names,
      Arr.map((name) => {
        const isAccepted = binding.acceptedChoices.includes(name);
        const others = pipe(binding.acceptedChoices, Arr.difference([name]));
        return html.label
          .class("check")
          .key(name)
          .children(
            html.input
              .attr("type", "checkbox")
              .checked(isAccepted)
              .on("change", ({ checked }) => {
                if (checked) {
                  return onChange({ ...binding, acceptedChoices: [...others, name] });
                }
                return pipe(
                  others,
                  Arr.match({
                    onEmpty: () => onChange(binding),
                    onNonEmpty: (acceptedChoices) => onChange({ ...binding, acceptedChoices }),
                  }),
                );
              }),
            name,
          );
      }),
    ),
    ConfidenceField(editing, binding),
  ];
};

const scoreFields = <Msg>(
  editing: BindingEditing<Msg>,
  binding: BindingOf<"score">,
  levels: number,
): readonly View.Content<Msg>[] => {
  const { html, onChange } = editing;
  const { maxScore, minScore } = binding;
  return [
    Threshold({
      html,
      label: "段階",
      values: [minScore, maxScore],
      range: { min: 0, max: levels - BEFORE, step: 0.1 },
      shown: `${minScore.toFixed(SCORE_DIGITS)}〜${maxScore.toFixed(SCORE_DIGITS)}`,
      onMove: ([low = minScore, high = maxScore]) =>
        onChange({ ...binding, minScore: low, maxScore: high }),
    }),
    ConfidenceField(editing, binding),
  ];
};

type Question = Spec["question"];

const namesOf = (question: Question): readonly string[] => {
  if (question.type === "choice") {
    return Record.keys(question.criteria);
  }
  return [];
};

const levelsOf = (question: Question): number => {
  if (question.type === "score") {
    return question.criteria.length;
  }
  return BEFORE;
};

const fieldsOf = <Msg>(editing: BindingEditing<Msg>): readonly View.Content<Msg>[] => {
  const { binding, spec } = editing;
  if (binding.kind === "noul") {
    return noulFields(editing, binding);
  }
  if (binding.kind === "choice") {
    return choiceFields(editing, binding, namesOf(spec.question));
  }
  return scoreFields(editing, binding, levelsOf(spec.question));
};

/** @stability experimental */
export const BindingEditor = <Msg>(
  editing: BindingEditing<Msg>,
): ReturnType<Html.H<Msg>["div"]["attr"]> => {
  const { html, onRemove, spec } = editing;
  return html.div
    .class("binding")
    .key(spec.predicateHash)
    .attrs({ role: "group", "aria-label": spec.label })
    .children(
      html.span
        .class("binding-label")
        .attr("title", spec.question.instructions)
        .children(spec.label, html.span.class("binding-model").children(spec.modelId)),
      html.div.class("binding-fields").children(fieldsOf(editing)),
      IconButton({ html, icon: "close", label: `${spec.label}を外す`, onPress: onRemove }),
    );
};
