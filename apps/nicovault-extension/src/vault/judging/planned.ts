import { planJudgment } from "@nicovault/sorting";
import { Function as Fn } from "effect";

import { evaluated } from "#/vault/catalog/index.ts";
import type { Snapshot, View } from "#/vault/catalog/index.ts";

/** @hime5 extension.planned.plans */
const plans = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    planJudgment({
      view,
      pending: evaluated(snapshot, view).pending,
      predicates: snapshot.predicates,
    }),
  ),
);

export const planned = (snapshot: Snapshot, view: View): ReturnType<typeof planJudgment> =>
  plans(snapshot)(view);
