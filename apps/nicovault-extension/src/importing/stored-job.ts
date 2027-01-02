import { storedValue } from "@nicovault/storage/extension-area";

import { ImportJob } from "./import-job.ts";

/** @hime5 extension.stored-job.stored-job */
export const storedJob = storedValue("importJob", ImportJob);
