# @nicovault/sorting

This workspace holds the pure functions of NicoVault: hashing a question, evaluating and searching a view, and planning the requests to a decision model.

- `evaluateView` and `searchEvaluated` remember their own results. Do not export an index or a cache that a caller has to pass back.
- Import only `effect` and `@nicovault/schema` here. The DOM, IndexedDB, `chrome.*` and HTTP clients belong to the other workspaces.
- Keep thresholds out of `computePredicateHash`, so that moving a slider reuses the stored answers.
