import { THEME_COOKIE, THEME_COLORS, type Theme } from './theme-choice';

/**
 * Day or night. The visitor's system decides until they press the button. Their choice is kept in a cookie, so
 * the server can send the right colors straight away.
 */

const YEAR = 60 * 60 * 24 * 365;
const listeners = new Set<() => void>();
let stopListening: (() => void) | null = null;
let otherTabs: BroadcastChannel | null = null;

const systemPrefers = () => matchMedia('(prefers-color-scheme: dark)');
const systemTheme = (): Theme => (systemPrefers().matches ? 'dark' : 'light');

export const isNight = () => (document.documentElement.dataset.theme ?? systemTheme()) === 'dark';

function announce() {
  const color = THEME_COLORS[isNight() ? 'dark' : 'light'];
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'))
    meta.content = color;
  listeners.forEach((listener) => listener());
}

function show(theme: Theme | null) {
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  announce();
}

function listen() {
  const system = systemPrefers();
  const channel = new BroadcastChannel(THEME_COOKIE);
  channel.onmessage = (e: MessageEvent<Theme | null>) => show(e.data);
  system.addEventListener('change', announce);
  otherTabs = channel;
  return () => {
    system.removeEventListener('change', announce);
    channel.close();
    otherTabs = null;
  };
}

export function onThemeChange(listener: () => void) {
  if (!listeners.size) stopListening = listen();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) stopListening?.();
  };
}

/** Choosing what the system already asks for hands the decision back to the system. */
export function setNight(night: boolean) {
  const wanted: Theme = night ? 'dark' : 'light';
  const choice = wanted === systemTheme() ? null : wanted;
  document.cookie = `${THEME_COOKIE}=${choice ?? ''}; path=/; max-age=${choice ? YEAR : 0}; samesite=lax`;
  show(choice);
  otherTabs?.postMessage(choice);
}
