import 'server-only';
import path from 'node:path';
import type { ReactElement } from 'react';
import { Font, Link, StyleSheet, Text, View, renderToBuffer, type DocumentProps } from '@react-pdf/renderer';
import type { Run } from '@/content/rich-text';
import type { SiteContent } from '@/content/schema';
import { PAGE_SCALES, filled, shortLink } from '@/content/view';

/** What every PDF of the site shares, so they look like they belong together. */

export const NAVY = '#17263f';
export const LETTER_WIDTH = 612;

// --- fonts

const DISPLAY = ['Gabarito', 'DejaVu Sans'];
/** The second font has the signs that the first one lacks, such as arrows. */
export const BODY = ['Instrument Sans', 'DejaVu Sans'];
const WEIGHTS = [400, 600, 700] as const;
const SLANTS = ['normal', 'italic'] as const;

export const fontFile = (name: string) => path.join(process.cwd(), 'src/fonts', name);
Font.register({ family: 'Gabarito', src: fontFile('gabarito-latin-800-normal.woff'), fontWeight: 800 });
Font.register({
  family: 'DejaVu Sans',
  fonts: SLANTS.map((fontStyle) => ({ src: fontFile('dejavu-sans.ttf'), fontStyle })),
});
Font.register({
  family: 'Instrument Sans',
  fonts: WEIGHTS.flatMap((fontWeight) =>
    SLANTS.map((fontStyle) => ({
      src: fontFile(`instrument-sans-latin-${fontWeight}-${fontStyle}.woff`),
      fontWeight,
      fontStyle,
    })),
  ),
});
// Words are never split over two lines. A split word cannot be found by searching the file.
Font.registerHyphenationCallback((word) => [word]);

/** The part of an opened font that is used for measuring. */
interface OpenFont {
  unitsPerEm: number;
  hasGlyphForCodePoint(codePoint: number): boolean;
  layout(text: string): { advanceWidth: number };
}
interface Look {
  fontWeight?: number;
  fontStyle?: 'normal' | 'italic';
}
const openFont = (fontFamily: string, look: Look = {}) =>
  Font.getFont({ fontFamily, ...look })?.data as unknown as OpenFont;

/** Fonts have to be open before anything can be measured. */
const openFonts = () =>
  Promise.all([
    Font.load({ fontFamily: 'Gabarito', fontWeight: 800 }),
    Font.load({ fontFamily: 'DejaVu Sans' }),
    ...WEIGHTS.flatMap((fontWeight) =>
      SLANTS.map((fontStyle) => Font.load({ fontFamily: 'Instrument Sans', fontWeight, fontStyle })),
    ),
  ]);

/** Leaves out what no font here can draw, such as emoji. Otherwise a wrong letter would take its place. */
function drawable<T>(content: T): T {
  const fonts = BODY.map((family) => openFont(family));
  const canDraw = (char: string) =>
    /\s/.test(char) || fonts.some((font) => font.hasGlyphForCodePoint(char.codePointAt(0)!));
  return JSON.parse(
    JSON.stringify(content, (_, value: unknown) =>
      typeof value === 'string' ? [...value].filter(canDraw).join('') : value,
    ),
  ) as T;
}

function widthOf(text: string, look: Look, size: number) {
  const [first, second] = BODY.map((family) => openFont(family, look)) as [OpenFont, OpenFont];
  const font = [...text].every((char) => first.hasGlyphForCodePoint(char.codePointAt(0)!)) ? first : second;
  return (font.layout(text).advanceWidth / font.unitsPerEm) * size;
}

// --- text

const lookOf = ({ bold, italic }: Run, fontWeight: number): Look => ({
  fontWeight: bold ? 700 : fontWeight,
  fontStyle: italic ? 'italic' : 'normal',
});

/**
 * Breaks a text into lines. The PDF library would do it too, but it squeezes words together to fit one more
 * on a line, which makes some lines look tighter than others.
 */
function breakLines(runs: Run[], width: number, fontWeight: number, size: number): Run[] {
  const pieces = runs.flatMap((run) => run.text.split(/([ \n])/).map((text) => ({ ...run, text })));
  let used = 0;
  let space: { piece: Run; end: number } | null = null;
  for (const piece of pieces) {
    if (piece.text === '\n') {
      used = 0;
      space = null;
      continue;
    }
    used += widthOf(piece.text, lookOf(piece, fontWeight), size);
    if (piece.text === ' ') space = { piece, end: used };
    else if (used > width && space) {
      space.piece.text = '\n';
      used -= space.end;
      space = null;
    }
  }
  return pieces;
}

interface WordsProps {
  runs: Run[];
  /** The room there is for each line, in points. */
  width: number;
  size: number;
  fontWeight?: number;
}

/** Words with their formatting, in lines that fit. */
export const Words = ({ runs, width, size, fontWeight = 400 }: WordsProps) =>
  breakLines(runs, width, fontWeight, size).map((run, i) => (
    <Text
      key={i}
      style={{ ...lookOf(run, fontWeight), textDecoration: run.underline ? 'underline' : 'none' }}
    >
      {run.text}
    </Text>
  ));

// --- the parts that look the same

/** The one weight that the display font has. */
export const DISPLAY_FONT = { fontFamily: DISPLAY, fontWeight: 800 } as const;

/** The cover letter's preview shows these in the browser, under ".letter" in editor.css. Change them together. */
export const headingStyle = (scale: number) =>
  ({
    marginTop: 8 * scale,
    marginBottom: 1,
    paddingBottom: 2,
    borderBottom: `1.2 solid ${NAVY}`,
    ...DISPLAY_FONT,
    fontSize: 12 * scale,
    lineHeight: 1.05,
  }) as const;

export const linkStyle = { color: NAVY, textDecoration: 'none' } as const;

const letterheadAt = (scale: number) =>
  StyleSheet.create({
    name: { ...DISPLAY_FONT, fontSize: 20 * scale, lineHeight: 1.05, letterSpacing: -0.6 },
    contact: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: 14,
      marginTop: 3,
      fontSize: 9.1 * scale,
      lineHeight: 1.27,
    },
  });

/** The name, with the contact details under it. */
export function Letterhead({ person, scale }: Pick<SiteContent, 'person'> & { scale: number }) {
  const styles = letterheadAt(scale);
  return (
    <>
      <Text style={styles.name}>{person.name}</Text>
      <View style={styles.contact}>
        {filled(person.location) && <Text>{person.location}</Text>}
        <Link style={linkStyle} src={`mailto:${person.email}`}>
          {person.email}
        </Link>
        <Link style={linkStyle} src={person.linkedin}>
          {shortLink(person.linkedin)}
        </Link>
        {person.github && (
          <Link style={linkStyle} src={person.github}>
            {shortLink(person.github)}
          </Link>
        )}
      </View>
    </>
  );
}

// --- the file

const pagesIn = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;

/** Draws the content on one page if a little shrinking is enough for that, and otherwise at full size. */
export async function drawPdf<T>(
  content: T,
  layout: (content: T, scale: number) => ReactElement<DocumentProps>,
): Promise<Buffer> {
  await openFonts();
  const shown = drawable(content);
  const drawAt = (scale: number) => renderToBuffer(layout(shown, scale));
  for (const scale of PAGE_SCALES) {
    const pdf = await drawAt(scale);
    if (pagesIn(pdf) === 1) return pdf;
  }
  return drawAt(1);
}

export const pdfResponse = (pdf: Buffer, fileName: string) =>
  new Response(new Uint8Array(pdf), {
    headers: {
      'content-type': 'application/pdf',
      // Opening the address shows the file. The download buttons save it under this name.
      'content-disposition': `inline; filename="${fileName}"`,
    },
  });
