import localFont from 'next/font/local';

export const display = localFont({
  src: '../fonts/gabarito-latin-800-normal.woff2',
  weight: '800',
  variable: '--font-display',
  fallback: ['Arial Black', 'sans-serif'],
});

export const body = localFont({
  src: '../fonts/instrument-sans-latin-wght-normal.woff2',
  weight: '400 700',
  variable: '--font-body',
  fallback: ['system-ui', 'sans-serif'],
});

// Only fetched by a page that has italic words on it.
export const bodyItalic = localFont({
  src: '../fonts/instrument-sans-latin-wght-italic.woff2',
  weight: '400 700',
  style: 'italic',
  variable: '--font-body-italic',
  fallback: ['system-ui', 'sans-serif'],
  preload: false,
});
