import type { PredicateSpec } from "@nicovault/schema";
import { Array as Arr, Match, Option, pipe } from "effect";

import { ImportDialog, PredicateDialog, SettingsDialog } from "#/vault/dialogs/index.ts";
import { VaultPageDef } from "#/vault/page/page-def.ts";
import { bindingFor } from "#/vault/semantic/index.ts";
import { PageMessage } from "#/vault/state/index.ts";
import type { Showing } from "#/vault/state/index.ts";

import { OptionsDialog } from "./options-dialog.ts";
import type { Options } from "./options-dialog.ts";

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

const ForList = VaultPageDef.fragment((html, showed: Showing) => {
  const { snapshot, view } = showed;
  return PredicateDialog(html, {
    props: {
      predicates: snapshot.predicates,
      bound: boundHashes([view]),
      used: boundHashes([view, ...snapshot.views]),
    },
    onEmit: { Chosen: ({ spec }) => withPredicate(showed, spec), Dismissed: close },
  });
});

const ForImport = VaultPageDef.fragment((html) =>
  ImportDialog(html, {
    onEmit: {
      Dismissed: close,
      Chosen: ({ sources, wantsDetails }) =>
        PageMessage.ControlledImport({ request: { _tag: "StartImport", sources, wantsDetails } }),
    },
  }),
);

/** @stability experimental */
export const PageDialogs = VaultPageDef.fragment((html, showed: Showing, options: Options) => {
  const opened = pipe(
    showed.model.dialog,
    Option.map((name) =>
      Match.value(name).pipe(
        Match.when("predicate", () => ForList(html, showed)),
        Match.when("import", () => ForImport(html)),
        Match.when("options", () => OptionsDialog(html, options)),
        Match.when("settings", () => SettingsDialog(html, { onEmit: { Dismissed: close } })),
        Match.exhaustive,
      ),
    ),
    Option.toArray,
  );
  return html.div.class("dialogs").children(...opened);
});
