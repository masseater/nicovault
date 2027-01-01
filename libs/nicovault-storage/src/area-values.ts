import { Stream, pipe } from "effect";

import type { AreaFailed } from "./area-failed.ts";
import type { ExtensionArea } from "./extension-area.ts";

/** @stability unstable */
export const areaValuesOf = (
  area: ExtensionArea["Service"],
  key: string,
): Stream.Stream<unknown, AreaFailed> =>
  pipe(
    area.changes(key),
    Stream.merge(Stream.make(key)),
    Stream.mapEffect((changed) => area.read(changed), { concurrency: 1 }),
  );
