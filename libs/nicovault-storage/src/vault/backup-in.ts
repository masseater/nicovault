import { Effect } from "effect";

import { exportBackup, restoreBackup } from "./backup.ts";
import type { Binding } from "./binding.ts";
import type { Settling } from "./settling-views.ts";
import type { Vault } from "./vault.ts";

export const backupIn = ({ bound }: Binding, { flush }: Settling): Vault["Service"]["backup"] => ({
  write: bound(() => flush.pipe(Effect.andThen(exportBackup())))(),
  restore: bound((text: string) => flush.pipe(Effect.andThen(restoreBackup(text)))),
});
