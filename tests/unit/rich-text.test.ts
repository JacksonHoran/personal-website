import { describe, expect, test } from 'vitest';
import { STYLES, hasStyle, parseRuns, plainText, toggleStyle, type Style } from '@/content/rich-text';

/** Runs in a short form: "B:word" is bold, "BIU:word" is all three, and ":word" is neither. */
const read = (source: string) =>
  parseRuns(source).map(
    ({ text, ...styles }) => STYLES.map((s) => (styles[s] ? s[0]!.toUpperCase() : '')).join('') + `:${text}`,
  );

/** Square brackets show the selection, and a single | shows a cursor. */
const select = (marked: string) => {
  const text = marked.replace(/[[\]|]/g, '');
  const from = marked.search(/[[|]/);
  return { text, from, to: marked.includes('|') ? from : marked.indexOf(']') - 1 };
};
const show = ({ text, from, to }: ReturnType<typeof select>) =>
  from === to
    ? `${text.slice(0, from)}|${text.slice(from)}`
    : `${text.slice(0, from)}[${text.slice(from, to)}]${text.slice(to)}`;
const toggle = (marked: string, style: Style) => show(toggleStyle(select(marked), style));

describe('reading marks', () => {
  test.each([
    ['nothing special', [':nothing special']],
    ['', []],
    ['**Dark Mode:** built', ['B:Dark Mode:', ': built']],
    ['*one* _two_ __three__', ['I:one', ': ', 'I:two', ': ', 'U:three']],
    ['***both***', ['BI:both']],
    ['**bold *both***', ['B:bold ', 'BI:both']],
    ['***both* bold**', ['BI:both', 'B: bold']],
    ['**bold***italic*', ['B:bold', 'I:italic']],
    ['__**all**__ of *it*', ['BU:all', ': of ', 'I:it']],
    ['**a __b** c__', ['B:a ', 'BU:b', 'U: c']],
    ['un__believ__able', [':un', 'U:believ', ':able']],
  ])('%s', (source, runs) => expect(read(source)).toEqual(runs));

  test.each([
    '5 * 3 * 2',
    '*footnote',
    '**not closed',
    'closed only**',
    '** spaces **',
    'site_url and snake_case_name',
    '_____',
    '****',
    'C:\\path',
  ])('shows %s as it was typed', (source) => expect(read(source)).toEqual([`:${source}`]));

  test('a backslash keeps a mark as it is', () => {
    expect(plainText('\\*not italic\\* and \\_\\_init\\_\\_')).toBe('*not italic* and __init__');
    expect(read('**5 \\* 3**')).toEqual(['B:5 * 3']);
  });
  test('gives the words alone', () => {
    expect(plainText('**Dark Mode:** built *by* __me__')).toBe('Dark Mode: built by me');
  });
});

describe('the formatting buttons', () => {
  test.each([
    ['[Dark Mode:] built', 'bold', '**[Dark Mode:]** built'],
    ['**[Dark Mode:]** built', 'bold', '[Dark Mode:] built'],
    ['[**Dark Mode:**] built', 'bold', '[Dark Mode:] built'],
    ['a[ word ]b', 'italic', 'a *[word]* b'],
    ['**[word]**', 'italic', '***[word]***'],
    ['***[word]***', 'bold', '*[word]*'],
    ['**one [two] three**', 'bold', '**one** [two] **three**'],
    ['**one** [two **three**]', 'bold', '**one** **[two three]**'],
    ['**a[b]c**', 'bold', '**a**[b]**c**'],
    ['un[believ]able', 'underline', 'un__[believ]__able'],
    ['_[word]_', 'italic', '[word]'],
    ['***[word]***', 'underline', '***__[word]__***'],
  ] as const)('%s, %s', (before, style, after) => expect(toggle(before, style)).toBe(after));

  test('a cursor means the word around it, or a new place to type', () => {
    expect(toggle('Dark Mo|de built', 'bold')).toBe('Dark **Mo|de** built');
    expect(toggle('Dark **Mo|de** built', 'bold')).toBe('Dark Mo|de built');
    expect(toggle('Dark Mode |', 'bold')).toBe('Dark Mode **|**');
    expect(toggle('|', 'underline')).toBe('__|__');
  });
  test('a cursor at the end of a styled stretch steps out of it', () => {
    expect(toggle('**Mode|** built', 'bold')).toBe('**Mode**| built');
    expect(toggle('***Mode|***', 'italic')).toBe('***Mode*|**');
    expect(toggle('***Mode|***', 'bold')).toBe('***Mode**|*');
    expect(toggle('**__Mode|__**', 'underline')).toBe('**__Mode__|**');
  });
  test('nothing but spaces cannot be styled', () => {
    expect(toggle('a[  ]b', 'bold')).toBe('a[  ]b');
  });
  test('stars that were already there stay as they are', () => {
    expect(toggle('[5] * 3', 'bold')).toBe('**[5]** * 3');
    expect(plainText(toggleStyle(select('*[note]'), 'italic').text)).toBe('*note');
  });
  test('knows which styles are on', () => {
    expect(hasStyle(select('**one [two]** three'), 'bold')).toBe(true);
    expect(hasStyle(select('**one [two** three]'), 'bold')).toBe(false);
    expect(hasStyle(select('**on|e** two'), 'bold')).toBe(true);
    expect(hasStyle(select('**one**| two'), 'bold')).toBe(false);
  });
});

test('any mix of clicks styles exactly the letters that were selected, and never changes a word', () => {
  // A small random number generator with a fixed start, so a failure can be repeated.
  let seed = 7;
  const random = (below: number) => {
    seed = (seed * 48271) % 2147483647;
    return seed % below;
  };
  const alphabet = ['a', 'b', 'c', ' ', '*', '_', '\\', '.'];
  /** Every letter with the styles that this click should leave alone. Spaces may lose theirs. */
  const others = (source: string, style: Style) =>
    parseRuns(source).flatMap((run) =>
      [...run.text].map((char) => (char === ' ' ? char : char + STYLES.map((s) => s !== style && run[s]))),
    );
  let changed = 0;
  for (let round = 0; round < 4000; round++) {
    let text = Array.from({ length: 1 + random(12) }, () => alphabet[random(alphabet.length)]).join('');
    for (let click = 0; click < 4; click++) {
      const from = random(text.length);
      const to = from + 1 + random(text.length - from);
      const style = STYLES[random(3)]!;
      const wasOn = hasStyle({ text, from, to }, style);
      const next = toggleStyle({ text, from, to }, style);
      const story = `${JSON.stringify(text)} ${from}-${to} ${style} gave ${JSON.stringify(next.text)}`;
      expect(plainText(next.text), story).toBe(plainText(text));
      expect(others(next.text, style), story).toEqual(others(text, style));
      if (next.text !== text) {
        expect(hasStyle(next, style), story).toBe(!wasOn);
        changed++;
      }
      text = next.text;
    }
  }
  expect(changed).toBeGreaterThan(8000);
});
