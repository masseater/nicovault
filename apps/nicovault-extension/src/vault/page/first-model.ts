import { MATCHED } from "@nicovault/schema";
import { Option } from "effect";

import { HOME } from "#/vault/session/index.ts";
import type { PageModel } from "#/vault/session/index.ts";

/** @hime5 extension.page-model.first-width */
const FIRST_WIDTH = 960;

/** @hime5 extension.page-model.first-model */
export const FIRST_MODEL: typeof PageModel.Type = {
  viewId: HOME,
  drafts: {},
  tab: MATCHED,
  showsPending: false,
  showsRules: false,
  searchesHere: false,
  rerolled: 0,
  dialog: Option.none(),
  search: "",
  selected: [],
  anchor: "",
  grabbed: "",
  dropping: "",
  adding: Option.none(),
  checks: Option.none(),
  problem: "",
  notice: Option.none(),
  width: FIRST_WIDTH,
};
