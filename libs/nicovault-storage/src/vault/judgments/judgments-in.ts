import type { Binding } from "#/vault/binding.ts";
import type { Vault } from "#/vault/vault.ts";

import { removePredicate, savePredicate, saveVerdicts } from "./judgments.ts";

export const judgmentsIn = ({ bound }: Binding): Vault["Service"]["judgments"] => ({
  savePredicate: bound(savePredicate),
  removePredicate: bound(removePredicate),
  saveVerdicts: bound(saveVerdicts),
});
