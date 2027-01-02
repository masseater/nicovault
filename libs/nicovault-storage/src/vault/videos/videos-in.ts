import type { Binding } from "#/vault/binding.ts";
import type { Vault } from "#/vault/vault.ts";

import { purgeVideos } from "./purge-videos.ts";
import {
  markGone,
  refreshVideos,
  removeVideo,
  titleOf,
  upsertVideos,
  videosLackingDetails,
} from "./videos.ts";

export const videosIn = ({ bound, undoable }: Binding): Vault["Service"]["videos"] => ({
  save: bound(upsertVideos),
  refresh: bound(refreshVideos),
  markGone: bound(markGone),
  remove: bound(removeVideo),
  purge: undoable(purgeVideos),
  titleOf: bound(titleOf),
  lackingDetails: bound(videosLackingDetails)(),
});
