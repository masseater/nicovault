import { String as Str, flow } from "effect";

export const foldText: (text: string) => string = flow(Str.normalize("NFKC"), Str.toLowerCase);
