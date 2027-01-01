import { Effect } from "effect";

import { ChromeFailed } from "./chrome-failed.ts";

export const callChrome = <Value>(call: () => Promise<Value>): Effect.Effect<Value, ChromeFailed> =>
  Effect.tryPromise({ try: call, catch: (cause) => ChromeFailed.make({ cause }) });
