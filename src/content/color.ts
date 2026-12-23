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

/** The lowest contrast banner text has anywhere it can sit on this sky. */
export const skyContrast = (sky: { top: string; bottom: string; text: string }) =>
  Math.min(contrast(sky.text, sky.top), contrast(sky.text, sky.bottom));

/** Below this a sky reads as dusk or night. The ride is always in daylight, so the schema refuses it. */
export const DAYLIGHT_LUMINANCE = 0.3;
