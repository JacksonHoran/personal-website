import 'server-only';
import { Document, Font, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { letterFileName, letterLines, type Letter, type LetterLine } from '@/content/letter';
import { parseRuns } from '@/content/rich-text';
import type { SiteContent } from '@/content/schema';
import {
  BODY,
  LETTER_WIDTH,
  Letterhead,
  NAVY,
  Words,
  drawPdf,
  fontFile,
  headingStyle,
  pdfResponse,
} from './pdf';

/** The cover letter as a PDF, under the same letterhead and with the same headings as the résumé. */

export type LetterContent = Pick<SiteContent, 'person'> & { letter: Letter };

const SIDE = 54;

Font.register({
  family: 'Herr Von Muellerhoff',
  src: fontFile('herr-von-muellerhoff-latin-400-normal.woff'),
});

/** The preview shows the same page, with these sizes under ".letter" in editor.css. Change them together. */
const stylesAt = (scale: number) =>
  StyleSheet.create({
    page: {
      paddingVertical: 48,
      paddingHorizontal: SIDE,
      color: NAVY,
      fontFamily: BODY,
      fontSize: 10.5 * scale,
      lineHeight: 1.4,
    },
    date: { marginTop: 19 * scale },
    recipient: { marginTop: 2 * scale },
    greeting: { marginTop: 14 * scale },
    heading: { ...headingStyle(scale), marginTop: 9.2 * scale },
    underHeading: { marginTop: 5 * scale },
    paragraph: { marginTop: 7.3 * scale },
    apart: { marginTop: 12.3 * scale },
    signature: { fontFamily: ['Herr Von Muellerhoff', ...BODY], fontSize: 40 * scale, lineHeight: 1.422 },
    name: { marginTop: 4 * scale, fontSize: 9.1 * scale },
  });

function LetterDocument({ person, letter, scale }: LetterContent & { scale: number }) {
  const styles = stylesAt(scale);
  const draw = ({ look, field, text }: LetterLine) => {
    const style = styles[look];
    // Two lines of text have to fit under a heading, or it moves to the next page with them.
    if (look === 'heading')
      return (
        <Text key={field} style={style} minPresenceAhead={40}>
          {text}
        </Text>
      );
    if (look === 'signature')
      return (
        <Text key={field} style={style}>
          {text}
        </Text>
      );
    const { fontSize } = { ...styles.page, ...style };
    return (
      <Text key={field} style={style}>
        <Words runs={parseRuns(text)} width={LETTER_WIDTH - 2 * SIDE} size={fontSize} />
      </Text>
    );
  };
  const { body, closing } = letterLines(letter);
  return (
    <Document title={`${person.name} | Cover letter`} author={person.name} language="en">
      <Page size="LETTER" style={styles.page}>
        <Letterhead person={person} scale={scale} />
        {body.map(draw)}
        <View wrap={false}>{closing.map(draw)}</View>
      </Page>
    </Document>
  );
}

export const drawLetter = ({ person, letter }: LetterContent) =>
  drawPdf({ person, letter }, (content, scale) => <LetterDocument {...content} scale={scale} />);

export const letterResponse = async (content: LetterContent) =>
  pdfResponse(await drawLetter(content), letterFileName(content.person));
