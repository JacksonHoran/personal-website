import localFont from 'next/font/local';

export const display = localFont({
  src: '../fonts/gabarito-latin-wght-normal.woff2',
  weight: '400 900',
  variable: '--font-display',
  fallback: ['Arial Black', 'sans-serif'],
});

export const body = localFont({
  src: '../fonts/instrument-sans-latin-wght-normal.woff2',
  weight: '400 700',
  variable: '--font-body',
  fallback: ['system-ui', 'sans-serif'],
});
