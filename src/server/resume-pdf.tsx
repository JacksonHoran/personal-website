import 'server-only';
import path from 'node:path';
import { Document, Font, Link, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';
import { parseRuns, plainRuns, type Run } from '@/content/rich-text';
import type { Entry, SiteContent } from '@/content/schema';
import { RESUME_SECTIONS, filled, publicResume, resumeFileName, shortLink } from '@/content/view';

/** The résumé as a PDF, drawn from the same content as the page and in the same style as the printed one. */

export type ResumeContent = Pick<SiteContent, 'person' | 'ui' | 'resume'>;

const NAVY = '#17263f';
const GREY = '#5a6880';
const LETTER_WIDTH = 612;
const SIDE = 40;
const BULLET = 11;

// --- fonts

const DISPLAY = ['Gabarito', 'DejaVu Sans'];
/** The second font has the signs that the first one lacks, such as arrows. */
const BODY = ['Instrument Sans', 'DejaVu Sans'];
const WEIGHTS = [400, 600, 700] as const;
const SLANTS = ['normal', 'italic'] as const;

const file = (name: string) => path.join(process.cwd(), 'src/fonts', name);
Font.register({ family: 'Gabarito', src: file('gabarito-latin-800-normal.woff'), fontWeight: 800 });
Font.register({
  family: 'DejaVu Sans',
  fonts: SLANTS.map((fontStyle) => ({ src: file('dejavu-sans.ttf'), fontStyle })),
});
Font.register({
  family: 'Instrument Sans',
  fonts: WEIGHTS.flatMap((fontWeight) =>
    SLANTS.map((fontStyle) => ({
      src: file(`instrument-sans-latin-${fontWeight}-${fontStyle}.woff`),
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
const Words = ({ runs, width, size, fontWeight = 400 }: WordsProps) =>
  breakLines(runs, width, fontWeight, size).map((run, i) => (
    <Text
      key={i}
      style={{ ...lookOf(run, fontWeight), textDecoration: run.underline ? 'underline' : 'none' }}
    >
      {run.text}
    </Text>
  ));

// --- layout

const stylesAt = (scale: number) =>
  StyleSheet.create({
    page: {
      paddingVertical: 31,
      paddingHorizontal: SIDE,
      color: NAVY,
      fontFamily: BODY,
      fontSize: 9.1 * scale,
      lineHeight: 1.27,
    },
    name: {
      fontFamily: DISPLAY,
      fontWeight: 800,
      fontSize: 20 * scale,
      lineHeight: 1.05,
      letterSpacing: -0.6,
    },
    contact: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, marginTop: 3 },
    link: { color: NAVY, textDecoration: 'none' },
    heading: {
      marginTop: 8 * scale,
      marginBottom: 1,
      paddingBottom: 2,
      borderBottom: `1.2 solid ${NAVY}`,
      fontFamily: DISPLAY,
      fontWeight: 800,
      fontSize: 12 * scale,
      lineHeight: 1.05,
    },
    entry: { paddingTop: 4 * scale },
    entryHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      columnGap: 16,
    },
    title: {
      flexShrink: 1,
      fontFamily: DISPLAY,
      fontWeight: 800,
      fontSize: 10.4 * scale,
      lineHeight: 1.15,
    },
    dates: { color: GREY, fontSize: 9 * scale },
    place: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16 },
    organization: { fontWeight: 600 },
    bullet: { flexDirection: 'row', marginTop: scale },
    dot: { width: BULLET, paddingLeft: 3 },
    bulletText: { flex: 1 },
    paragraph: { marginTop: 4 * scale },
  });
type Styles = ReturnType<typeof stylesAt>;

interface Drawing {
  styles: Styles;
  /** The size of ordinary text. */
  size: number;
}
const LINE = LETTER_WIDTH - 2 * SIDE;

function EntryView({ entry, styles, size }: Drawing & { entry: Entry }) {
  const [first, ...rest] = entry.bullets.filter(filled).map((bullet, i) => (
    <View key={i} style={styles.bullet} wrap={false}>
      <Text style={styles.dot}>•</Text>
      <Text style={styles.bulletText}>
        <Words runs={parseRuns(bullet)} width={LINE - BULLET} size={size} />
      </Text>
    </View>
  ));
  return (
    <View style={styles.entry}>
      {/* The title never sits alone at the bottom of a page. */}
      <View wrap={false}>
        <View style={styles.entryHead}>
          <Text style={styles.title}>{entry.title}</Text>
          {filled(entry.dates) && (
            <Text style={styles.dates}>
              <Words runs={parseRuns(entry.dates)} width={LINE} size={size} />
            </Text>
          )}
        </View>
        {/* A link that does not fit next to the organization goes below it. */}
        <View style={styles.place}>
          {filled(entry.organization) && (
            <Text style={styles.organization}>
              <Words runs={parseRuns(entry.organization)} width={LINE} size={size} fontWeight={600} />
            </Text>
          )}
          {entry.link && (
            <Link style={styles.link} src={entry.link}>
              {shortLink(entry.link)}
            </Link>
          )}
        </View>
        {first}
      </View>
      {rest}
    </View>
  );
}

function ResumeDocument({ person, ui, resume, scale }: ResumeContent & { scale: number }) {
  const styles = stylesAt(scale);
  const size = styles.page.fontSize;
  const skills = resume.skills.filter(filled);
  return (
    <Document title={`${person.name} | ${ui.resume}`} author={person.name} language="en">
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.name}>{person.name}</Text>
        <View style={styles.contact}>
          {filled(person.location) && <Text>{person.location}</Text>}
          <Link style={styles.link} src={`mailto:${person.email}`}>
            {person.email}
          </Link>
          <Link style={styles.link} src={person.linkedin}>
            {shortLink(person.linkedin)}
          </Link>
          {person.github && (
            <Link style={styles.link} src={person.github}>
              {shortLink(person.github)}
            </Link>
          )}
        </View>
        {RESUME_SECTIONS.map(
          (section) =>
            resume[section].length > 0 && (
              <View key={section}>
                <Text style={styles.heading} minPresenceAhead={40}>
                  {ui[`${section}Heading`]}
                </Text>
                {resume[section].map((entry, i) => (
                  <EntryView key={i} entry={entry} styles={styles} size={size} />
                ))}
              </View>
            ),
        )}
        {skills.length > 0 && (
          <View wrap={false}>
            <Text style={styles.heading}>{ui.skillsHeading}</Text>
            <Text style={styles.paragraph}>
              <Words runs={plainRuns(skills.join(', '))} width={LINE} size={size} />
            </Text>
          </View>
        )}
        {filled(resume.interests) && (
          <View wrap={false}>
            <Text style={styles.heading}>{ui.interestsHeading}</Text>
            <Text style={styles.paragraph}>
              <Words runs={parseRuns(resume.interests)} width={LINE} size={size} />
            </Text>
          </View>
        )}
      </Page>
    </Document>
  );
}

// --- the file

const pagesIn = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length ?? 0;

/** Slightly smaller text is better than a second page with two lines on it. Much smaller text is not. */
const SCALES = [1, 0.98, 0.96, 0.94, 0.92];

/** Hidden entries are left out here, so no caller can forget to. */
export async function drawResume({ person, ui, resume }: ResumeContent): Promise<Buffer> {
  await openFonts();
  const content = drawable({ person, ui, resume: publicResume(resume) });
  const drawAt = (scale: number) => renderToBuffer(<ResumeDocument {...content} scale={scale} />);
  for (const scale of SCALES) {
    const pdf = await drawAt(scale);
    if (pagesIn(pdf) === 1) return pdf;
  }
  return drawAt(1);
}

export async function resumeResponse(content: ResumeContent) {
  return new Response(new Uint8Array(await drawResume(content)), {
    headers: {
      'content-type': 'application/pdf',
      // Opening the address shows the file. The download buttons save it under this name.
      'content-disposition': `inline; filename="${resumeFileName(content)}"`,
    },
  });
}
