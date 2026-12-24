export const HEX = /^#[0-9a-f]{6}$/i;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** WCAG relative luminance, 0 for black and 1 for white. */
export function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = channels(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Large text needs 3 to 1 against its background. Banners and the header name are both large text. */
export const LARGE_TEXT_CONTRAST = 3;

export interface Sky {
  top: string;
  bottom: string;
  /** The banner and the name in the header. */
  text: string;
}

/** The lowest contrast banner text has anywhere it can sit on this sky. */
export const skyContrast = (sky: Sky) =>
  Math.min(contrast(sky.text, sky.top), contrast(sky.text, sky.bottom));

/** Below this a sky reads as dusk or night. The schema refuses it, because every night sky comes from a day sky. */
export const DAYLIGHT_LUMINANCE = 0.3;

const mix = (a: string, b: string, amount: number) => {
  const [from, to] = [channels(a), channels(b)];
  const part = (i: number) => Math.round((from[i]! + (to[i]! - from[i]!) * amount) * 255);
  return `#${[0, 1, 2].map((i) => part(i).toString(16).padStart(2, '0')).join('')}`;
};

/** The same place after dark: deep blue with a trace of its daytime color, and pale words. */
export const nightSky = ({ top }: Pick<Sky, 'top'>): Sky => ({
  top: mix('#070c2e', top, 0.05),
  bottom: mix('#27337d', top, 0.13),
  text: mix('#ffffff', top, 0.45),
});
