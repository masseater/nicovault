import type { VerdictRecord } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Option, Order, pipe } from "effect";

/** @hime5 extension.spread.bins */
const BINS = 20;

/** @hime5 extension.spread.first-bin */
const FIRST_BIN = 0;

/** @hime5 extension.spread.last-bin */
const LAST_BIN = 19;

/** @hime5 extension.spread.nothing */
const NOTHING_COUNTED = 1;

const binOf = (probability: number): number => Math.min(LAST_BIN, Math.floor(probability * BINS));

const spreads = Fn.memoize((verdicts: readonly (typeof VerdictRecord.Type)[]) => {
  const byPredicate = pipe(
    verdicts,
    Arr.map(({ answer, predicateHash }) =>
      pipe(
        Option.some(answer),
        Option.filter((known) => known.type === "noul"),
        Option.map(({ noul }) => ({ predicateHash, bin: binOf(noul) })),
      ),
    ),
    Arr.getSomes,
    Arr.groupBy(({ predicateHash }) => predicateHash),
  );
  return (predicateHash: string): readonly number[] => {
    const found: readonly Readonly<{ bin: number }>[] = byPredicate[predicateHash] ?? [];
    const counts = pipe(
      Arr.range(FIRST_BIN, LAST_BIN),
      Arr.map((bin) =>
        pipe(
          found,
          Arr.countBy((row) => row.bin === bin),
        ),
      ),
    );
    const most = pipe(counts, Arr.append(NOTHING_COUNTED), Arr.max(Order.Number));
    return pipe(
      counts,
      Arr.map((count) => count / most),
    );
  };
});

export const spreadOf = (
  verdicts: readonly (typeof VerdictRecord.Type)[],
  predicateHash: string,
): readonly number[] => spreads(verdicts)(predicateHash);
