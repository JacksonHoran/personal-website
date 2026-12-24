/** The part of day and night that the server and the browser share. */

export const THEMES = ['light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = 'theme';

/** The color phones give the bar around the page. It matches the top of the first sky. */
export const THEME_COLORS: Record<Theme, string> = { light: '#ffd05c', dark: '#131630' };

/** Reads the cookie. Anything unexpected in it counts as no choice. */
export const readTheme = (value: string | undefined) => THEMES.find((theme) => theme === value);
