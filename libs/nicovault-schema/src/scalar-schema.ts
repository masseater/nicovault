import { Schema } from "effect";

/** @hime5 core.scalar-schema.video-id */
export const VideoId = Schema.String.check(Schema.isPattern(/^(?:sm|nm|so)?\d+$/u));

/** @hime5 core.scalar-schema.least */
const LEAST = 0;

/** @hime5 core.scalar-schema.certain */
export const CERTAIN = 1;

/** @hime5 core.scalar-schema.non-negative-int */
export const NonNegativeInt = Schema.Int.check(Schema.isGreaterThanOrEqualTo(LEAST));

/** @hime5 core.scalar-schema.unit-probability */
export const UnitProbability = Schema.Finite.check(
  Schema.isGreaterThanOrEqualTo(LEAST),
  Schema.isLessThanOrEqualTo(CERTAIN),
);

/** @hime5 core.scalar-schema.sha256-hex */
export const Sha256Hex = Schema.String.check(Schema.isPattern(/^[0-9a-f]{64}$/u));
