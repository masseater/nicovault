import { Layer } from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";

/**
 * @hime5 extension.client-layer.client-layer
 * @stability unstable
 */
export const clientLayer = FetchHttpClient.layer.pipe(
  Layer.merge(Layer.succeed(FetchHttpClient.RequestInit, { credentials: "include" })),
  Layer.merge(Layer.succeed(HttpClient.TracerPropagationEnabled, false)),
);
