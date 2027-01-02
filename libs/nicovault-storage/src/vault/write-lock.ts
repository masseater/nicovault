import { exclusively } from "#/exclusively/index.ts";

export const inWriteLock = exclusively("nicovault-write");
