import { Schema } from "effect";
import { Query } from "effect/ui";

/** @stability experimental */
export class WatchFollowing extends Query.StreamService<WatchFollowing>()(
  "nicovault/WatchFollowing",
  { success: Schema.Boolean },
) {}
