import { Schema } from "effect";

import { storedValue } from "#/extension-area/index.ts";

/** @hime5 storage.saved-ids.stored */
export const storedIds = storedValue("savedIds", Schema.Array(Schema.String));
