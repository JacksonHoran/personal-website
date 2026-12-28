import { z } from 'zod';
import type { SiteContent } from './schema';
import { fileNameOf, filled } from './view';

/**
 * The cover letter. It names the companies I write to, so it is kept apart from the content of the site and only
 * lives in the browser it was written in. It must never be saved with the content, because that is public.
 *
 * An empty text is not shown. Every text except a heading and the signature can have bold, italic or underlined
 * words. There are no limits here, because a letter that breaks one could not be read back, and would be lost.
 */
export const letterSchema = z.strictObject({
  date: z.string(),
  /** The company, and anything else that belongs under the date. Each line is a line of the letter. */
  recipient: z.string(),
  greeting: z.string(),
  sections: z.array(
    z.strictObject({ heading: z.string(), paragraphs: z.array(z.string()), visible: z.boolean() }),
  ),
  signOff: z.string(),
  signature: z.string(),
  name: z.string(),
});

export type Letter = z.infer<typeof letterSchema>;
export type LetterSection = Letter['sections'][number];

const section = (heading: string, ...paragraphs: string[]): LetterSection => ({
  heading,
  paragraphs,
  visible: true,
});

/** What a letter starts from. The words in brackets say what to write there. */
export const newLetter = (name: string): Letter => ({
  date: '[Date]',
  recipient: '**[Company]**',
  greeting: 'Dear Hiring Manager,',
  sections: [
    section(
      '',
      'I am applying for the [Job Title] position at [Company]. [Say in one or two sentences who you are and what you do now. Then say why this position caught your attention, and what you would bring to it.]',
    ),
    section(
      'What I have built',
      '[Describe one project or job that is close to this position. Say what the problem was, what you did about it, and which tools you used. Leave out what only a colleague would understand.]',
      '[Say what came of it. A number, or a person who still uses it, says more than an adjective.]',
    ),
    section(
      'How I work with others',
      '[Tell about a time you worked in a team, led one, or helped someone. Pick something that shows how it is to work with you, and say what you would do the same way at [Company].]',
      '[Add a second example if the position asks for it, such as teaching, planning or talking with customers. Otherwise remove this paragraph.]',
    ),
    section(
      'What I want to learn',
      '[Name something [Company] does that you want to get better at, and say why. Connect it to what you have done so far, so it is clear that you have already started.]',
    ),
    section(
      '',
      'I would welcome the chance to talk about how I can contribute to [Company]. Thank you for your time and consideration.',
    ),
  ],
  signOff: 'Sincerely,',
  signature: name,
  name,
});

/** A text of the letter as the page shows it, with the field it comes from and how it is set. */
export interface LetterLine {
  field: string;
  look:
    | 'date'
    | 'recipient'
    | 'greeting'
    | 'heading'
    /** The first paragraph under a heading. */
    | 'underHeading'
    | 'paragraph'
    /** Set a little further off, where a section without a heading or the closing begins. */
    | 'apart'
    | 'signature'
    | 'name';
  text: string;
}

/** Everything the letter shows, in order. The preview and the PDF both draw this, so they show the same. */
export function letterLines(letter: Letter) {
  const line = (look: LetterLine['look'], key: string, text: string): LetterLine[] =>
    filled(text) ? [{ look, field: `letter.${key}`, text: text.trim() }] : [];
  const opening = [
    ...line('date', 'date', letter.date),
    ...line('recipient', 'recipient', letter.recipient),
    ...line('greeting', 'greeting', letter.greeting),
  ];
  const sections: LetterLine[] = [];
  letter.sections.forEach(({ heading, paragraphs, visible }, i) => {
    if (!visible) return;
    let look: LetterLine['look'] = filled(heading) ? 'underHeading' : sections.length ? 'apart' : 'paragraph';
    sections.push(...line('heading', `sections.${i}.heading`, heading));
    paragraphs.forEach((text, j) => {
      if (!filled(text)) return;
      sections.push(...line(look, `sections.${i}.paragraphs.${j}`, text));
      look = 'paragraph';
    });
  });
  return {
    body: [...opening, ...sections],
    /** These stay together on one page. */
    closing: [
      ...line('apart', 'signOff', letter.signOff),
      ...line('signature', 'signature', letter.signature),
      ...line('name', 'name', letter.name),
    ],
  };
}

/** The name a downloaded letter gets, such as "Jackson-Horan-Cover-Letter.pdf". */
export const letterFileName = ({ name }: Pick<SiteContent['person'], 'name'>) =>
  `${fileNameOf(`${name} Cover Letter`)}.pdf`;
