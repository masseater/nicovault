import { VideoId } from "@nicovault/schema";
import { Option, Schema, pipe } from "effect";

/** @hime5 extension.find-video.site */
const SITE = "https://www.nicovideo.jp";

/** @hime5 extension.find-video.watch-path */
const WATCH_PATH = /^\/watch\/(?<videoId>[a-z]*\d+)/u;

/** @hime5 extension.find-video.list-path */
const LIST_PATH = /^\/(?:search|tag|ranking|user|my|series)(?:\/|$)/u;

/** @hime5 extension.find-video.mylist-path */
const MYLIST_PATH = /^\/(?:my|user\/\d+)\/mylist(?:\/|$)/u;

export const videoIn = (address: string): Option.Option<string> =>
  pipe(
    WATCH_PATH.exec(new URL(address, SITE).pathname),
    Option.fromNullOr,
    Option.flatMap(({ groups }) => Option.fromUndefinedOr(groups)),
    Option.flatMap(({ videoId }) => pipe(videoId, Schema.decodeUnknownOption(VideoId))),
  );

export const isListPage = (address: string): boolean => LIST_PATH.test(new URL(address).pathname);

export const isMylistPage = (address: string): boolean =>
  MYLIST_PATH.test(new URL(address).pathname);
