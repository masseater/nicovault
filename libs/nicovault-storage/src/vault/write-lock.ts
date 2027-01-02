import { exclusively } from "#/exclusively/index.ts";

/** @hime5 storage.write-lock.in-write-lock */
export const inWriteLock = exclusively("nicovault-write");
