import { inflateSync } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import site from '@content/site.json';
import { letterFileName, newLetter, type Letter, type LetterSection } from '@/content/letter';
import { siteSchema } from '@/content/schema';
import { drawLetter } from '@/server/letter-pdf';

const { person } = siteSchema.parse(site);
const starter = newLetter('Mary Smith');
const draw = (change: Partial<Letter> = {}) => drawLetter({ person, letter: { ...starter, ...change } });

/** The text sizes on each page, in the order they were drawn. A size counts once until another one follows. */
function pages(pdf: Buffer): number[][] {
  const found: number[][] = [];
  const text = pdf.toString('latin1');
  for (const { index, 0: start } of text.matchAll(/(?<!end)stream\r?\n/g)) {
    const from = index + start.length;
    const content = inflateSync(pdf.subarray(from, text.indexOf('endstream', from))).toString('latin1');
    const sizes = [...content.matchAll(/^\/F\d+ ([\d.]+) Tf$/gm)].map(([, size]) => Number(size));
    if (sizes.length) found.push(sizes.filter((size, i) => size !== sizes[i - 1]));
  }
  return found;
}
const BODY = 10.5;
const HEADING = 12;
const CLOSING = [BODY, 40, 9.1];

const section = (lines: number, heading = 'Heading'): LetterSection => ({
  heading,
  paragraphs: [Array(lines).fill('One line.').join('\n')],
  visible: true,
});

describe('the cover letter as a PDF', () => {
  test('fits the starter letter on one page, at full size', async () => {
    const all = pages(await draw());
    expect(all).toHaveLength(1);
    expect(all[0]).toContain(BODY);
    expect(all[0]!.filter((size) => size === HEADING)).toHaveLength(3);
  });
  test('is signed in handwriting, with the usual font for letters that the handwriting lacks', async () => {
    const isSigned = (pdf: Buffer) => /\/BaseFont \/\w+\+HerrVonMuellerhoff/.test(pdf.toString('latin1'));
    expect(isSigned(await draw())).toBe(true);
    expect(isSigned(await draw({ signature: 'Mary Łoś' }))).toBe(true);
    expect(isSigned(await draw({ signature: '' }))).toBe(false);
  });
  test('leaves out hidden sections and empty texts', async () => {
    const plain = await draw({ sections: [section(2)] });
    const secret = { ...section(9, 'Secret'), visible: false };
    const empty = { heading: ' ', paragraphs: ['', '\n'], visible: true };
    expect((await draw({ sections: [secret, section(2), empty] })).length).toBe(plain.length);
    expect((await draw({ sections: [section(2), section(9, 'Secret')] })).length).not.toBe(plain.length);
  });
  test('shrinks a little to stay on one page, and otherwise goes on to the next at full size', async () => {
    const slightly = pages(await draw({ sections: [section(34)] }));
    expect(slightly).toHaveLength(1);
    expect(slightly[0]).not.toContain(BODY);
    const long = pages(await draw({ sections: [section(120)] }));
    expect(long).toHaveLength(3);
    expect(long[0]).toContain(BODY);
  });
  test('never leaves a heading alone at the bottom, or the signature without its name', async () => {
    const ends = new Set<number>();
    for (let lines = 28; lines < 46; lines++) {
      const all = pages(await draw({ sections: [section(lines), section(12)] }));
      expect(all).toHaveLength(2);
      expect(all[0]!.at(-1), `after ${lines} lines`).not.toBe(HEADING);
      ends.add(all[0]!.filter((size) => size === HEADING).length);
    }
    // The second heading was on the first page in some of these, and moved to the next one in others.
    expect(ends).toEqual(new Set([1, 2]));
    const name = Array(10).fill('Mary Smith').join('\n');
    for (let lines = 30; lines < 40; lines++) {
      const all = pages(await draw({ sections: [section(lines)], name }));
      expect(all, `after ${lines} lines`).toHaveLength(2);
      expect(all[1]!.slice(-3)).toEqual(CLOSING);
    }
  });
  test('copes with signs that the fonts do not have, very long words and nothing at all', async () => {
    const odd = `🚲 → Łódź 中 \v\t\u2028 **${'x'.repeat(300)} * __`;
    const sections = [{ heading: odd, paragraphs: [odd, '🚲'], visible: true }];
    expect(pages(await draw({ recipient: odd, sections, signature: odd }))).toHaveLength(1);
    const nothing = { date: '', recipient: '', greeting: '', signOff: '', signature: '', name: '' };
    expect(pages(await draw({ ...nothing, sections: [] }))).toHaveLength(1);
  });
  test('gets a file name that works everywhere', () => {
    expect(letterFileName({ name: 'Jackson Horan' })).toBe('Jackson-Horan-Cover-Letter.pdf');
    expect(letterFileName({ name: '"; x=/../ Zoë' })).toBe('x-Zoe-Cover-Letter.pdf');
    expect(letterFileName({ name: '李' })).toBe('Cover-Letter.pdf');
  });
});
