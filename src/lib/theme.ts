/**
 * The colour theme is a choice on the account screen, saved in a cookie on this device: light (the default),
 * dark, or system ("خودکار", follows the phone's light/dark setting). Owner's decision, 2026-10-30.
 */
export type Theme = "light" | "dark" | "system";

export const THEMES: readonly Theme[] = ["light", "dark", "system"];

export const THEME_LABEL: Record<Theme, string> = { light: "روشن", dark: "تیره", system: "خودکار" };

export const THEME_COOKIE = "theme";

/** No cookie, or an old or edited value, means light. */
export function parseTheme(value: string | undefined): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : "light";
}

/** Browser bar colour: mauve-1 of the Radix light and dark scales (the page background). */
const LIGHT = "#fdfcfd";
const DARK = "#121113";

export function themeColor(theme: Theme): string | { media: string; color: string }[] {
  if (theme === "light") return LIGHT;
  if (theme === "dark") return DARK;
  return [
    { media: "(prefers-color-scheme: light)", color: LIGHT },
    { media: "(prefers-color-scheme: dark)", color: DARK },
  ];
}

/** In the browser: repaint with a theme at once (the server renders the same one from the cookie afterwards). */
export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
}
