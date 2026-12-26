import {
  applyUiHintsToDocument, readUiHints, subscribeUiHints,
  type ColorScheme, type UiHints,
} from "@theweave/api";


/** Fired on `window` after the host's theme or color scheme is applied to the document. */
export const VINES_THEME_CHANGE_EVENT = "vines-theme-change";

export type VinesThemeChange = {
  /** The scheme of the theme in force. Absent: no host theme, Vines draws its own colors. */
  scheme?: ColorScheme;
};


/** The scheme the UI is drawn in. Vines has no dark colors of its own, so a
 *  color scheme hint without a theme does not count. */
export function themeScheme(hints: UiHints): ColorScheme | undefined {
  return hints.theme?.scheme;
}


/**
 * Draw the UI in the theme the Weave host offers, now and on every change.
 *
 * The host's colors become `--weave-color-<role>` properties on the document
 * root, which the `--vines-*` tokens read (see theme.ts). Code that holds
 * concrete colors (see `livePalette`) listens for `VINES_THEME_CHANGE_EVENT`.
 * Outside a Weave host there are no hints, and this changes nothing.
 * Returns a function that stops following.
 */
export function followHostTheme(win: Window = window): () => void {
  const apply = (hints: UiHints) => {
    applyUiHintsToDocument(win.document.documentElement, hints);
    const detail: VinesThemeChange = {scheme: themeScheme(hints)};
    win.dispatchEvent(new CustomEvent<VinesThemeChange>(VINES_THEME_CHANGE_EVENT, {detail}));
  };
  apply(readUiHints(win));
  return subscribeUiHints(win, (hints, changed) => {
    if (changed.includes("theme") || changed.includes("colorScheme")) {
      apply(hints);
    }
  });
}


/** Calls back after each theme change. Returns a function that stops it. */
export function onVinesThemeChange(callback: (change: VinesThemeChange) => unknown, win: Window = window): () => void {
  const listener = (e: Event) => callback((e as CustomEvent<VinesThemeChange>).detail);
  win.addEventListener(VINES_THEME_CHANGE_EVENT, listener);
  return () => win.removeEventListener(VINES_THEME_CHANGE_EVENT, listener);
}
