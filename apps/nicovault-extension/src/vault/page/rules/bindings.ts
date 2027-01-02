import type { PredicateSpec, SemanticBinding } from "@nicovault/schema";
import { Array as Arr, pipe } from "effect";

import type { Showing } from "#/vault/page/catalog/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";
import type { Content, PageHtml } from "#/vault/page/session/index.ts";

import { BindingEditor } from "./predicates/index.ts";

type Binding = typeof SemanticBinding.Type;

const replaced = (bindings: readonly Binding[], next: Binding): readonly Binding[] =>
  pipe(
    bindings,
    Arr.map((known) => {
      if (known.predicateHash === next.predicateHash) {
        return next;
      }
      return known;
    }),
  );

const BoundPredicate = (
  html: PageHtml,
  { snapshot, view }: Showing,
  { binding, spec }: Readonly<{ binding: Binding; spec: typeof PredicateSpec.Type }>,
): Content => {
  const edited = (semantic: readonly Binding[]): typeof PageMessage.Type =>
    PageMessage.EditedView({ view: { ...view, semantic } });
  const others = pipe(
    view.semantic,
    Arr.filter(({ predicateHash }) => predicateHash !== spec.predicateHash),
  );
  return BindingEditor({
    html,
    binding,
    spec,
    verdicts: snapshot.verdicts,
    onRemove: edited(others),
    onChange: (next) => edited(replaced(view.semantic, next)),
  });
};

/** @stability experimental */
export const Bindings = (html: PageHtml, showed: Showing): readonly Content[] => {
  const { snapshot, view } = showed;
  const specOf = (binding: Binding): readonly (typeof PredicateSpec.Type)[] =>
    pipe(
      snapshot.predicates,
      Arr.filter(({ predicateHash }) => predicateHash === binding.predicateHash),
    );
  return pipe(
    view.semantic,
    Arr.flatMap((binding) =>
      pipe(
        specOf(binding),
        Arr.map((spec) => BoundPredicate(html, showed, { binding, spec })),
      ),
    ),
  );
};
