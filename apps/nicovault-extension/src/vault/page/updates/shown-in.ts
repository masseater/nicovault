import { Option, pipe } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { Snapshot } from "#/vault/data/index.ts";
import { showing } from "#/vault/state/index.ts";
import type { PageModel, Showing } from "#/vault/state/index.ts";

/** @hime5 nicovault-extension.vault.page.shown-in.source */
type Source = Readonly<{
  model: typeof PageModel.Type;
  queries: Readonly<{ vault: AsyncResult.AsyncResult<Snapshot, unknown> }>;
}>;

/** @stability unstable */
export const shownIn = ({ model, queries }: Source): Option.Option<Showing> =>
  pipe(
    AsyncResult.value(queries.vault),
    Option.map((snapshot) => showing(model, snapshot)),
  );
