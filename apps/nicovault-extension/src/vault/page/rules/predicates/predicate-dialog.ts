import { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, Option, Schema, String as Str, pipe } from "effect";
import type { View } from "effect/ui";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { IconButton, Modal, TextButton } from "#/vault/page/controls/index.ts";

import { ChangePredicate } from "./change-predicate.ts";
import { BLANK_DRAFT, PredicateDraft, questionOf } from "./predicate-draft.ts";
import { PredicateFields } from "./predicate-fields.ts";
import { PredicateMessage } from "./predicate-message.ts";

/**
 * @hime5 extension.predicate-dialog.predicate-events
 * @stability experimental
 */
export const PredicateEvents = UiSchema.TaggedEnum({
  Chosen: { spec: PredicateSpec },
  Dismissed: {},
});

/** @hime5 nicovault-extension.vault.dialogs.predicate-dialog.predicate-dialog-def */
const PredicateDialogDef = Html.component({
  name: "PredicateDialog",
  props: Schema.Struct({
    predicates: Schema.Array(PredicateSpec),
    bound: Schema.Array(Schema.String),
    used: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({ draft: PredicateDraft, problem: Schema.String }),
  message: PredicateMessage,
  events: PredicateEvents,
});

const Library = PredicateDialogDef.fragment(
  (html): readonly View.Content<typeof PredicateMessage.Type>[] => {
    const { bound, predicates, used } = html.props;
    const rows = pipe(
      predicates,
      Arr.filter(({ predicateHash }) => !bound.includes(predicateHash)),
      Arr.map((spec) =>
        html.li.key(spec.predicateHash).children(
          html.button
            .class("library-item")
            .attr("type", "button")
            .on("click", PredicateMessage.Picked({ spec }))
            .children(
              html.span.class("library-label").children(spec.label),
              html.span.class("library-question").children(spec.question.instructions),
            ),
          IconButton({
            html,
            icon: "trash",
            label: `${spec.label}と判定結果を削除`,
            disabled: used.includes(spec.predicateHash),
            onPress: PredicateMessage.ClickedRemove({ predicateHash: spec.predicateHash }),
          }),
        ),
      ),
    );
    return pipe(
      rows,
      Arr.match({
        onEmpty: () => [],
        onNonEmpty: (items) => [
          html.h3("作成済み"),
          html.ul.class("library").children(items),
          html.h3("新しく作る"),
        ],
      }),
    );
  },
);

const NewPredicate = PredicateDialogDef.fragment(
  (html, { draft, problem }: Readonly<{ draft: typeof PredicateDraft.Type; problem: string }>) => {
    const cancel = TextButton({ html, label: "やめる", onPress: PredicateMessage.Closed() });
    const submit = html.button
      .class("button button-strong")
      .attr("type", "submit")
      .children("追加");
    return html.form
      .class("form")
      .attr("novalidate", "")
      .on("submit", PredicateMessage.Submitted())
      .children(
        ...PredicateFields(html, draft),
        Str.isNonEmpty(problem) && html.p.class("problem").attr("role", "alert").children(problem),
        html.div.class("modal-actions").children(cancel, submit),
      );
  },
);

const missingText = ({ kind }: typeof PredicateDraft.Type): string => {
  if (kind === "noul") {
    return "名前と問いを入れてください";
  }
  return "名前と問いと、2 つ以上の基準を入れてください";
};

/** @stability experimental */
export const PredicateDialog = PredicateDialogDef.make({
  init: () => ({ draft: BLANK_DRAFT, problem: "" }),
  update: {
    Edited: (step, { draft }) => step.evolve({ draft, problem: "" }),
    Submitted: (step) => {
      const { draft } = step.model;
      const label = Str.trim(draft.label);
      return pipe(
        questionOf(draft),
        Option.filter(() => Str.isNonEmpty(label)),
        Option.match({
          onNone: () => step.evolve({ problem: missingText(draft) }),
          onSome: (question) =>
            step.run(
              ChangePredicate.make({
                change: { _tag: "Save", label, modelId: draft.modelId, question },
              }),
            ),
        }),
      );
    },
    Saved: (step, { spec }) => step.emit(PredicateEvents.Chosen({ spec })),
    Picked: (step, { spec }) => step.emit(PredicateEvents.Chosen({ spec })),
    Failed: (step) => step.evolve({ problem: "保存できませんでした" }),
    ClickedRemove: (step, { predicateHash }) =>
      step.run(ChangePredicate.make({ change: { _tag: "Remove", predicateHash } })),
    Removed: (step) => step.model,
    Closed: (step) => step.emit(PredicateEvents.Dismissed()),
  },
  view: (html, model) =>
    Modal({
      html,
      title: "AI で判定する条件",
      onClose: PredicateMessage.Closed(),
      children: [...Library(html), NewPredicate(html, model)],
    }),
});
