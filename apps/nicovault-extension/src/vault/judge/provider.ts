import type { PredicateSpec } from "@nicovault/schema";
import { String as Str, pipe } from "effect";

/** @hime5 extension.provider.providers */
export const PROVIDERS = {
  cloudflare: { origin: "https://api.cloudflare.com/*" },
  typesafe: { origin: "https://api.typesafe.ai/*" },
} as const;

export type Provider = keyof typeof PROVIDERS;

export const providerOf = (modelId: (typeof PredicateSpec.Type)["modelId"]): Provider => {
  if (pipe(modelId, Str.startsWith("jev-"))) {
    return "typesafe";
  }
  return "cloudflare";
};
