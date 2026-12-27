import 'server-only';
import { Document, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { parseRuns, plainRuns } from '@/content/rich-text';
import type { Entry, SiteContent } from '@/content/schema';
import { RESUME_SECTIONS, filled, publicResume, resumeFileName, shortLink } from '@/content/view';
import {
  BODY,
  DISPLAY_FONT,
  LETTER_WIDTH,
  Letterhead,
  NAVY,
  Words,
  drawPdf,
  headingStyle,
  linkStyle,
  pdfResponse,
} from './pdf';

/** The résumé as a PDF, drawn from the same content as the page and in the same style as the printed one. */

export type ResumeContent = Pick<SiteContent, 'person' | 'ui' | 'resume'>;

const GREY = '#5a6880';
const SIDE = 40;
const BULLET = 11;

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
    heading: headingStyle(scale),
    entry: { paddingTop: 4 * scale },
    entryHead: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-end',
      columnGap: 16,
    },
    title: {
      flexShrink: 1,
      ...DISPLAY_FONT,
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
            <Link style={linkStyle} src={entry.link}>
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
        <Letterhead person={person} scale={scale} />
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

/** Hidden entries are left out here, so no caller can forget to. */
export const drawResume = ({ person, ui, resume }: ResumeContent) =>
  drawPdf({ person, ui, resume: publicResume(resume) }, (content, scale) => (
    <ResumeDocument {...content} scale={scale} />
  ));

export const resumeResponse = async (content: ResumeContent) =>
  pdfResponse(await drawResume(content), resumeFileName(content));
