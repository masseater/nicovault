import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, pipe } from "effect";

import type { Showing } from "#/vault/catalog/index.ts";
import { PredicateDialog, bindingFor } from "#/vault/rules/predicates/index.ts";
import { PageMessage, VaultPageDef } from "#/vault/session/index.ts";

const boundHashes = (views: readonly Pick<Showing["view"], "semantic">[]): readonly string[] =>
  pipe(
    views,
    Arr.flatMap(({ semantic }) => semantic),
    Arr.map(({ predicateHash }) => predicateHash),
    Arr.dedupe,
  );

const withPredicate = (
  { view }: Showing,
  spec: typeof PredicateSpec.Type,
): typeof PageMessage.Type => {
  const others = pipe(
    view.semantic,
    Arr.filter(({ predicateHash }) => predicateHash !== spec.predicateHash),
  );
  const semantic = [...others, bindingFor(spec)];
  return PageMessage.EditedView({ view: { ...view, semantic } });
};

/** @stability experimental */
export const ChoosePredicate = VaultPageDef.fragment((html, showed: Showing) => {
  const { snapshot, view } = showed;
  return PredicateDialog(html, {
    props: {
      predicates: snapshot.predicates,
      bound: boundHashes([view]),
      used: boundHashes([view, ...snapshot.views]),
    },
    onEmit: {
      Chosen: ({ spec }) => withPredicate(showed, spec),
      Dismissed: () => PageMessage.ClosedDialog(),
    },
  });
});
