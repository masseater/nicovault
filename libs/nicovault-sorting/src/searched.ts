import type { VaultSnapshot } from "@nicovault/schema";
import { Array as Arr, Function as Fn, Record, Result, String as Str, pipe } from "effect";

import type { ViewEntry } from "./evaluate-view.ts";
import type { Evaluated } from "./evaluated.ts";
import { foldText } from "./fold-text.ts";

type Snapshot = typeof VaultSnapshot.Type;

type Video = Snapshot["videos"][number];

const textOf = ({
  cleanDescription,
  ownerName,
  seriesTitle,
  tags,
  title,
  videoId,
}: Video): string =>
  pipe(
    [
      videoId,
      title,
      ownerName ?? "",
      seriesTitle ?? "",
      ...pipe(
        tags,
        Arr.map(({ name }) => name),
      ),
      cleanDescription,
    ],
    Arr.join("\n"),
    foldText,
  );

const textsOf = Fn.memoize(
  (videos: Snapshot["videos"]): ReadonlyMap<string, string> =>
    new Map(
      pipe(
        videos,
        Arr.map((video) => [video.videoId, textOf(video)] as const),
      ),
    ),
);

const wordsIn = (text: string): readonly string[] =>
  pipe(foldText(text), Str.split(/\s+/u), Arr.filter(Str.isNonEmpty));

const holding =
  (words: readonly string[]) =>
  (text: string): boolean =>
    pipe(
      words,
      Arr.every((word) => Str.includes(word)(text)),
    );

const keeping =
  (texts: ReadonlyMap<string, string>, words: readonly string[]) =>
  (entries: readonly ViewEntry[]): readonly ViewEntry[] => {
    const holdsAll = holding(words);
    const [elsewhere, inTitle] = pipe(
      entries,
      Arr.filter(({ video }) => holdsAll(texts.get(video.videoId) ?? "")),
      Arr.partition((entry) => {
        if (holdsAll(foldText(entry.video.title))) {
          return Result.succeed(entry);
        }
        return Result.fail(entry);
      }),
    );
    return [...inTitle, ...elsewhere];
  };

export const searchEvaluated = (
  { videos }: Snapshot,
  result: Evaluated,
  text: string,
): Evaluated => {
  const words = wordsIn(text);
  if (Arr.isReadonlyArrayEmpty(words)) {
    return result;
  }
  const keep = keeping(textsOf(videos), words);
  return pipe(result, Record.map(keep));
};
