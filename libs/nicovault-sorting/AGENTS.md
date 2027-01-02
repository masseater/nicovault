# @nicovault/sorting

This workspace holds the pure functions of NicoVault: normalizing a video, hashing a question, evaluating a view and planning the requests to a decision model.

- Import only `effect` and `@nicovault/schema` here. The DOM, IndexedDB, `chrome.*` and HTTP clients belong to the other workspaces.
- Keep thresholds out of `computePredicateHash`, so that moving a slider reuses the stored answers.
