import localFont from 'next/font/local';
import { useEffect, useRef, useState } from 'react';
import { letterLines, type Letter } from '@/content/letter';
import type { SiteContent } from '@/content/schema';
import { PAGE_SCALES, filled, shortLink } from '@/content/view';
import { useMark } from '@/site/edit-context';
import { RichText } from '@/site/RichText';

/** Only the letter is signed, so visitors of the site never get this font. */
const handwriting = localFont({
  src: '../fonts/herr-von-muellerhoff-latin-400-normal.woff2',
  variable: '--handwriting',
  adjustFontFallback: false,
  preload: false,
});

const US_LETTER = 792 / 612;

/** The PDF only starts a new line at a space. A browser would also do it after a dash or a slash. */
const keepWords = (text: string) => text.replace(/(?<=[-–—/?!|}…])(?=\S)|(?<=\S)(?=—)/gu, '\u2060');

/** The cover letter as a sheet of paper. It has the lines, the sizes and the one-page rule of its PDF. */
export function LetterSheet({ person, letter }: Pick<SiteContent, 'person'> & { letter: Letter }) {
  const mark = useMark();
  const sheet = useRef<HTMLElement>(null);
  const [fits, setFits] = useState(true);
  useEffect(() => {
    const fit = () => {
      const page = sheet.current!;
      const isOnePage = (scale: number) => {
        page.style.setProperty('--scale', String(scale));
        const { width, height } = page.getBoundingClientRect();
        return height <= width * US_LETTER + 0.5;
      };
      const found = PAGE_SCALES.some(isOnePage);
      if (!found) page.style.setProperty('--scale', '1');
      setFits(found);
    };
    fit();
    // The font for italic words is only fetched once there are some, and it has other widths.
    document.fonts.addEventListener('loadingdone', fit);
    return () => document.fonts.removeEventListener('loadingdone', fit);
  }, [person, letter]);

  const { body, closing } = letterLines(letter);
  return (
    <div className="letter-stage">
      <div className="letter-room">
        <article className={`letter ${handwriting.variable}`} ref={sheet} aria-label="Cover letter">
          <h1 {...mark('person.name')}>{person.name}</h1>
          <address>
            {filled(person.location) && <span {...mark('person.location')}>{person.location}</span>}
            <span {...mark('person.email')}>{person.email}</span>
            <span {...mark('person.linkedin')}>{shortLink(person.linkedin)}</span>
            {person.github && <span {...mark('person.github')}>{shortLink(person.github)}</span>}
          </address>
          {[...body, ...closing].map(({ look, field, text }) =>
            look === 'heading' ? (
              <h2 key={field} {...mark(field)}>
                {text}
              </h2>
            ) : (
              <p key={field} className={look} {...mark(field)}>
                {look === 'signature' ? text : <RichText text={keepWords(text)} />}
              </p>
            ),
          )}
        </article>
        {!fits && <p className="letter-note">This is more than one page. The PDF goes on to the next one.</p>}
      </div>
    </div>
  );
}
