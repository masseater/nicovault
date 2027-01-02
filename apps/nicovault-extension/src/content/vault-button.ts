import { Array as Arr, pipe } from "effect";

/** @hime5 extension.vault-button.hint */
const HINT = "クリック: NicoVault に保存・解除 / Shift+クリック: 本家のマイリスト";

/** @hime5 extension.vault-button.marks */
export type Marks = Readonly<{
  saved: ReadonlySet<string>;
  busy: ReadonlySet<string>;
  failed: ReadonlySet<string>;
}>;

export const vaultButton = (page: Document, videoId: string): HTMLButtonElement => {
  const button = page.createElement("button");
  button.type = "button";
  button.className = "nicovault";
  button.dataset["nicovaultVideo"] = videoId;
  button.title = HINT;
  button.textContent = "Vault";
  return button;
};

const isSame = (element: Element, name: string, value: string): boolean =>
  element.getAttribute(name) === value;

const write = (element: Element, name: string, value: string): string => {
  if (!isSame(element, name, value)) {
    element.setAttribute(name, value);
  }
  return value;
};

export const videoOf = (button: HTMLElement): string => button.dataset["nicovaultVideo"] ?? "";

const labelOf = (saved: boolean): string => {
  if (saved) {
    return "NicoVault から外す";
  }
  return "NicoVault に保存";
};

export const mark = (button: HTMLElement, { busy, failed, saved }: Marks): readonly string[] => {
  const videoId = videoOf(button);
  return pipe(
    [
      ["aria-pressed", String(saved.has(videoId))],
      ["aria-busy", String(busy.has(videoId))],
      ["data-failed", String(failed.has(videoId))],
      ["aria-label", labelOf(saved.has(videoId))],
    ] as const,
    Arr.map(([name, value]) => write(button, name, value)),
  );
};
