import { evaluateView, planJudgment } from "@nicovault/sorting";
import { Function as Fn } from "effect";

import { storable } from "#/vault/catalog/index.ts";
import type { Showing, Snapshot, View } from "#/vault/catalog/index.ts";

/** @hime5 extension.planned.plans */
const plans = Fn.memoize((snapshot: Snapshot) =>
  Fn.memoize((view: View) =>
    planJudgment({
      view,
      pending: evaluateView(snapshot, view).pending,
      predicates: snapshot.predicates,
    }),
  ),
);

export const planned = ({ snapshot, view }: Showing): ReturnType<typeof planJudgment> =>
  plans(snapshot)(storable(view));
