import { Array as Arr, Option, pipe } from "effect";

import { isListPage, isMylistPage, videoIn } from "./find-video.ts";
import { mark, vaultButton, videoOf } from "./vault-button.ts";
import type { Marks } from "./vault-button.ts";

/** @hime5 extension.place-buttons.follow */
const FOLLOW = '[data-element-area="video_information"][data-element-name^="follow"]';

/** @hime5 extension.place-buttons.card */
const CARD = 'a[href*="/watch/"]:has(img, [role="img"])';

/** @hime5 extension.place-buttons.picture */
const PICTURE = 'img, [role="img"]';

/** @hime5 extension.place-buttons.header */
const HEADER = ".nico-CommonHeaderRoot";

/** @hime5 extension.place-buttons.open */
export const OPEN = "nicovault-open";

/** @hime5 extension.place-buttons.import */
export const IMPORT = "nicovault-import";

/** @hime5 extension.place-buttons.mylist-menu */
const MYLIST_MENU = '[class*="MylistSide"] li';

const found = (page: Document, selector: string): Option.Option<HTMLElement> =>
  Option.fromNullOr(page.querySelector<HTMLElement>(selector));

const all = (page: Document, selector: string): readonly HTMLElement[] => [
  ...page.querySelectorAll<HTMLElement>(selector),
];

const without = (element: HTMLElement): HTMLElement => {
  element.remove();
  return element;
};

const settled = ({
  placed,
  put,
  wanted,
}: Readonly<{
  placed: Option.Option<HTMLElement>;
  wanted: Option.Option<string>;
  put: (videoId: string) => Option.Option<HTMLElement>;
}>): Option.Option<HTMLElement> => {
  const kept = pipe(
    placed,
    Option.filter((button) => pipe(wanted, Option.contains(videoOf(button)))),
  );
  if (Option.isSome(kept)) {
    return kept;
  }
  pipe(placed, Option.map(without));
  return pipe(wanted, Option.flatMap(put));
};

const onWatchPage = (page: Document): Option.Option<HTMLElement> =>
  settled({
    placed: found(page, ".nicovault-watch"),
    wanted: videoIn(page.location.href),
    put: (videoId) =>
      pipe(
        found(page, FOLLOW),
        Option.map((follow) => {
          const button = vaultButton(page, videoId);
          button.classList.add("nicovault-watch");
          follow.before(button);
          return button;
        }),
      ),
  });

const onCard = (card: HTMLElement): Option.Option<HTMLElement> =>
  settled({
    placed: Option.fromNullOr(card.querySelector<HTMLElement>(".nicovault-card")),
    wanted: videoIn(card.getAttribute("href") ?? ""),
    put: (videoId) =>
      pipe(
        Option.fromNullOr(card.querySelector(PICTURE)),
        Option.flatMap(({ parentElement }) => Option.fromNullOr(parentElement)),
        Option.map((holder) => {
          const button = vaultButton(card.ownerDocument, videoId);
          button.classList.add("nicovault-card");
          holder.append(button);
          return button;
        }),
      ),
  });

const onCards = (page: Document): readonly Option.Option<HTMLElement>[] => {
  if (isListPage(page.location.href)) {
    return pipe(all(page, CARD), Arr.map(onCard));
  }
  return [];
};

const endOf = (row: Element): Option.Option<Element> =>
  pipe(
    Option.fromNullOr(row.lastElementChild),
    Option.flatMap((last) => {
      if (last === row.firstElementChild) {
        return endOf(last);
      }
      return Option.some(last);
    }),
  );

const inHeader = (page: Document): Option.Option<HTMLElement> =>
  pipe(
    found(page, HEADER),
    Option.filter(() => Option.isNone(found(page, `.${OPEN}`))),
    Option.flatMap(endOf),
    Option.map((end) => {
      const button = page.createElement("button");
      button.type = "button";
      button.classList.add("nicovault-open");
      button.textContent = "Vault";
      end.prepend(button);
      return button;
    }),
  );

const importRow = (page: Document): HTMLElement => {
  const row = page.createElement("li");
  row.classList.add("nicovault-import-row");
  const button = page.createElement("button");
  button.type = "button";
  button.classList.add("nicovault-import");
  button.textContent = "自分のマイリストを取り込む";
  row.append(button);
  return row;
};

const onMylistPage = (page: Document): Option.Option<HTMLElement> => {
  const placed = found(page, ".nicovault-import-row");
  if (!isMylistPage(page.location.href)) {
    return pipe(placed, Option.map(without));
  }
  return pipe(
    found(page, MYLIST_MENU),
    Option.orElse(() => found(page, `.${OPEN}`)),
    Option.map((anchor) => {
      const row = pipe(
        placed,
        Option.getOrElse(() => importRow(page)),
      );
      if (anchor.nextElementSibling !== row) {
        anchor.after(row);
      }
      return row;
    }),
  );
};

export const placeButtons = (page: Document, marks: Marks): readonly (readonly string[])[] => {
  inHeader(page);
  onMylistPage(page);
  return pipe(
    [onWatchPage(page), ...onCards(page)],
    Arr.getSomes,
    Arr.map((button) => mark(button, marks)),
  );
};
