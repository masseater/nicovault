import { Effect } from "effect";
import type { Context } from "effect";

import type { ExtensionArea } from "#/extension-area/index.ts";
import type { Change, VaultDb } from "#/vault-db/index.ts";

import { undoEdit } from "./undo-edit.ts";
import { VaultFailed } from "./vault-failed.ts";
import type { Done, Undo } from "./vault.ts";

/** @hime5 storage.vault.binding.needs */
type Needs = VaultDb | ExtensionArea;

/** @hime5 storage.binding.binding */
export type Binding = Readonly<{
  bound: <Wants extends readonly unknown[], Value, Failure>(
    ask: (...wants: Wants) => Effect.Effect<Value, Failure, Needs>,
  ) => (...wants: Wants) => Done<Value>;
  undoable: <Wants extends readonly unknown[], Failure>(
    ask: (...wants: Wants) => Effect.Effect<readonly Change[], Failure, Needs>,
  ) => (...wants: Wants) => Done<Undo>;
  undoing: (changes: readonly Change[]) => Undo;
}>;

export const failed = (cause: unknown): VaultFailed => VaultFailed.make({ cause });

const bindingTo = (context: Context.Context<Needs>): Binding => {
  const bound: Binding["bound"] =
    (ask) =>
    (...wants) =>
      ask(...wants).pipe(Effect.mapError(failed), Effect.provideContext(context));
  const undoing = bound(undoEdit);
  return {
    bound,
    undoing,
    undoable: (ask) => {
      const asked = bound(ask);
      return (...wants) => asked(...wants).pipe(Effect.map((changes) => undoing(changes)));
    },
  };
};

/** @hime5 storage.binding.bound-here */
export const binding = Effect.context<Needs>().pipe(Effect.map(bindingTo));
