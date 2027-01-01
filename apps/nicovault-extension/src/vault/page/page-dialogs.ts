import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, Option, pipe } from "effect";

import { ImportDialog, PredicateDialog, SettingsDialog } from "#/vault/dialogs/index.ts";
import { bindingFor } from "#/vault/semantic/index.ts";
import { PageMessage } from "#/vault/state/index.ts";
import type { Showing } from "#/vault/state/index.ts";

import { VaultPageDef } from "./page-def.ts";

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

const close = (): typeof PageMessage.Type => PageMessage.ClosedDialog();

/** @stability experimental */
export const PageDialogs = VaultPageDef.fragment((html, showed: Showing) => {
  const { model, snapshot, view } = showed;
  const isOpen = (name: Option.Option.Value<typeof model.dialog>): boolean =>
    pipe(model.dialog, Option.contains(name));
  const detailed = pipe(
    snapshot.videos,
    Arr.filter(({ tags }) => Arr.isReadonlyArrayNonEmpty(tags)),
    Arr.map(({ videoId }) => videoId),
  );
  return html.div.class("dialogs").children(
    isOpen("predicate") &&
      PredicateDialog(html, {
        props: {
          predicates: snapshot.predicates,
          bound: boundHashes([view]),
          used: boundHashes([view, ...snapshot.views]),
        },
        onEmit: { Chosen: ({ spec }) => withPredicate(showed, spec), Dismissed: close },
      }),
    isOpen("import") && ImportDialog(html, { props: { detailed }, onEmit: { Dismissed: close } }),
    isOpen("settings") && SettingsDialog(html, { onEmit: { Dismissed: close } }),
  );
});
