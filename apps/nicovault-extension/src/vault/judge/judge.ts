import type { ApprovalTicket } from "@nicovault/schema";
import { Context } from "effect";
import type { Effect, Stream } from "effect";

import type { AiSettings } from "./ai-settings.ts";
import type { AiStatus } from "./ai-status.ts";
import type { JudgeFailed } from "./judge-failed.ts";
import type { SettingsFailed } from "./settings-failed.ts";

export class Judge extends Context.Service<
  Judge,
  Readonly<{
    statuses: Stream.Stream<typeof AiStatus.Type, SettingsFailed>;
    answer: (ticket: typeof ApprovalTicket.Type) => Effect.Effect<void, JudgeFailed>;
    settings: Readonly<{
      read: Effect.Effect<typeof AiSettings.Type, SettingsFailed>;
      save: (settings: typeof AiSettings.Type) => Effect.Effect<void, SettingsFailed>;
      forget: Effect.Effect<void, SettingsFailed>;
    }>;
  }>
>()("nicovault-extension/vault/judge/judge") {}
