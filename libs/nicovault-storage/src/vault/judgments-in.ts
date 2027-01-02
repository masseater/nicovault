import type { Binding } from "./binding.ts";
import { removePredicate, savePredicate, saveVerdicts } from "./judgments.ts";
import type { Vault } from "./vault.ts";

export const judgmentsIn = ({ bound }: Binding): Vault["Service"]["judgments"] => ({
  savePredicate: bound(savePredicate),
  removePredicate: bound(removePredicate),
  saveVerdicts: bound(saveVerdicts),
});
