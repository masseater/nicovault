import { Layer } from "effect";

import { reportChangesLayer } from "./report-changes.ts";
import { tendFolderLayer } from "./tend-folder.ts";
import { watchFolderLayer } from "./watch-folder.ts";

/**
 * @hime5 extension.folder-layer.folder-layer
 * @stability experimental
 */
export const folderLayer = Layer.mergeAll(reportChangesLayer, tendFolderLayer, watchFolderLayer);
