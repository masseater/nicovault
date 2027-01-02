import { ALL_VIDEOS } from "#/vault/page/catalog/index.ts";
import type { Showing } from "#/vault/page/catalog/index.ts";
import { PageMessage } from "#/vault/page/session/index.ts";

/** @hime5 extension.views.next-order */
const NEXT_ORDER = 1;

/** @hime5 extension.new-list.wanted */
type Wanted = Partial<
  Pick<Showing["view"], "name" | "deterministic" | "semantic" | "sortKey" | "arrangement"> &
    Readonly<{ videoIds: readonly string[]; opens: boolean }>
>;

/** @stability experimental */
export const newList = (
  { snapshot }: Pick<Showing, "snapshot">,
  { opens = true, videoIds = [], ...wanted }: Wanted = {},
): typeof PageMessage.Type =>
  PageMessage.RequestedView({
    view: {
      ...ALL_VIDEOS,
      name: "新しいリスト",
      ...wanted,
      order: snapshot.views.length + NEXT_ORDER,
    },
    videoIds,
    opens,
  });
