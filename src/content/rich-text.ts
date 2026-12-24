/**
 * Bold, italic and underlined words, written with marks inside an ordinary string, as in Markdown:
 * **bold**, *italic* or _italic_, and __underlined__. A mark without a partner is shown as it was typed,
 * and a backslash in front of a mark keeps it from counting as one.
 */

export const STYLES = ['bold', 'italic', 'underline'] as const;
export type Style = (typeof STYLES)[number];
type Styles = Record<Style, boolean>;

/** Text that looks the same from its first letter to its last. */
export interface Run extends Styles {
  text: string;
}

/** A piece of text and what is selected in it. An empty selection is a cursor. */
export interface Selected {
  text: string;
  from: number;
  to: number;
}

/** The marks the editor writes. */
const MARK: Record<Style, string> = { bold: '**', italic: '*', underline: '__' };
/** The marks that are understood. */
const STYLE_OF: Record<string, Style> = { '**': 'bold', '*': 'italic', __: 'underline', _: 'italic' };
const ESCAPABLE = /[*_\\]/;
const PLAIN: Styles = { bold: false, italic: false, underline: false };

const isWord = (char: string | undefined) => char !== undefined && /[\p{L}\p{N}]/u.test(char);
const isSolid = (char: string | undefined) => char !== undefined && /\S/.test(char);

interface Pair {
  style: Style;
  mark: string;
  /** Where the opening and the closing mark start. */
  open: number;
  close: number;
}

/** Each kind of mark finds its partner on its own, so styles may overlap in any way. */
function findPairs(source: string): Pair[] {
  const pairs: Pair[] = [];
  const waiting = new Map<string, number>();
  for (const { 0: run, index } of source.matchAll(/\\[*_\\]|\*+|_+/g)) {
    if (run.startsWith('\\') || run.length > 3) continue;
    const before = source[index - 1];
    const after = source[index + run.length];
    let at = index;
    for (const mark of run.length === 3 ? [run.slice(0, 2), run.slice(2)] : [run]) {
      // One underscore inside a word is part of a name, such as site_url.
      const closes = isSolid(before) && !(mark === '_' && isWord(after));
      const opens = isSolid(after) && !(mark === '_' && isWord(before));
      const open = waiting.get(mark);
      if (open !== undefined && closes) {
        pairs.push({ style: STYLE_OF[mark]!, mark, open, close: at });
        waiting.delete(mark);
      } else if (opens) waiting.set(mark, at);
      at += mark.length;
    }
  }
  return pairs;
}

interface Letter extends Styles {
  char: string;
  /** How it is written in the source, which may include a backslash. */
  raw: string;
  at: number;
}
const endOf = (letter: Letter) => letter.at + letter.raw.length;

/** Every letter a reader sees, with its styles and its place in the source. */
function readLetters(source: string): Letter[] {
  const pairs = findPairs(source);
  const marks = new Set(
    pairs.flatMap(({ mark, open, close }) => [...mark].flatMap((_, i) => [open + i, close + i])),
  );
  const letters: Letter[] = [];
  for (let at = 0; at < source.length; at++) {
    if (marks.has(at)) continue;
    const next = source[at + 1];
    const raw = source[at] === '\\' && next && ESCAPABLE.test(next) ? source.slice(at, at + 2) : source[at]!;
    const letter: Letter = { ...PLAIN, char: raw.at(-1)!, raw, at };
    for (const { style, open, close } of pairs) if (open < at && at < close) letter[style] = true;
    letters.push(letter);
    at += raw.length - 1;
  }
  return letters;
}

const sameStyles = (a: Styles, b: Styles) => STYLES.every((style) => a[style] === b[style]);

/** Text that has no marks in it, or where a mark is just a character. */
export const plainRuns = (text: string): Run[] => (text ? [{ ...PLAIN, text }] : []);

export function parseRuns(source: string): Run[] {
  if (!ESCAPABLE.test(source)) return plainRuns(source);
  const runs: Run[] = [];
  for (const { char, bold, italic, underline } of readLetters(source)) {
    const last = runs.at(-1);
    if (last && sameStyles(last, { bold, italic, underline })) last.text += char;
    else runs.push({ text: char, bold, italic, underline });
  }
  return runs;
}

/** The words alone, for places that cannot show formatting. */
export const plainText = (source: string) =>
  parseRuns(source)
    .map((run) => run.text)
    .join('');

// --- changing the formatting

/** Writes letters back as a source. The places say where each letter ended up. */
function write(letters: Letter[], escape: boolean) {
  let source = '';
  let on = PLAIN;
  const places: { from: number; to: number }[] = [];
  const switchTo = (next: Styles) => {
    const marks = (wanted: boolean) =>
      STYLES.filter((style) => on[style] !== next[style] && next[style] === wanted).map((s) => MARK[s]);
    // The mark that opened last closes first.
    source += [...marks(false).reverse(), ...marks(true)].join('');
    on = next;
  };
  for (const letter of letters) {
    switchTo(letter);
    const from = source.length;
    source += !escape ? letter.raw : ESCAPABLE.test(letter.char) ? `\\${letter.char}` : letter.char;
    places.push({ from, to: source.length });
  }
  switchTo(PLAIN);
  return { source, places };
}

/** Marks only work right next to a word, so spaces at either end of a styled stretch lose the style. */
function trimStyles(letters: Letter[]) {
  for (const style of STYLES)
    for (const inOrder of [letters, letters.toReversed()]) {
      let inside = false;
      for (const letter of inOrder) {
        if (letter[style] && !inside && !isSolid(letter.char)) letter[style] = false;
        inside = letter[style];
      }
    }
}

const isIn = ({ from, to }: Selected, letter: Letter) => letter.at < to && endOf(letter) > from;

/** Whether all of the selection has a style, or whether typing at the cursor would get it. */
export function hasStyle(selected: Selected, style: Style): boolean {
  const { text, from, to } = selected;
  if (from === to)
    return findPairs(text).some(
      (pair) => pair.style === style && pair.open + pair.mark.length <= from && from <= pair.close,
    );
  const letters = readLetters(text).filter((letter) => isIn(selected, letter) && isSolid(letter.char));
  return letters.length > 0 && letters.every((letter) => letter[style]);
}

/**
 * Turns a style on or off for the selection. A cursor inside a word means that word. Anywhere else it gets a
 * new pair of marks to type between, and at the end of a styled stretch it steps out of it.
 */
export function toggleStyle(selected: Selected, style: Style): Selected {
  const { text, from, to } = selected;
  if (from !== to) return toggleRange(selected, style);
  const mark = MARK[style];
  const letters = readLetters(text);
  const next = letters.findIndex((letter) => letter.at >= from);
  const after = next < 0 ? letters.length : next;
  if (hasStyle(selected, style) && !letters[after]?.[style]) {
    const place = text.slice(from, letters[after]?.at).indexOf(mark);
    const outside = from + place + mark.length;
    if (place >= 0) return { text, from: outside, to: outside };
  }
  let start = after;
  let end = after;
  while (isWord(letters[start - 1]?.char)) start--;
  while (isWord(letters[end]?.char)) end++;
  if (start < end) {
    const word = { text, from: letters[start]!.at, to: endOf(letters[end - 1]!) };
    const toggled = toggleRange(word, style);
    // The cursor stays between the same two letters.
    const cursor = toggled.from + Math.max(0, Math.min(from, word.to) - word.from);
    return { ...toggled, from: cursor, to: cursor };
  }
  const between = from + mark.length;
  return { text: text.slice(0, from) + mark + mark + text.slice(from), from: between, to: between };
}

function toggleRange(selected: Selected, style: Style): Selected {
  const letters = readLetters(selected.text);
  const on = !hasStyle(selected, style);
  for (const letter of letters) if (isIn(selected, letter)) letter[style] = on;
  const solid = letters.flatMap((letter, i) => (isIn(selected, letter) && isSolid(letter.char) ? [i] : []));
  if (!solid.length) return selected;
  trimStyles(letters);
  // A lone * or _ is left as it was typed, unless it would now pair up with one of the new marks.
  let written = write(letters, false);
  const read = readLetters(written.source);
  const isRight =
    read.length === letters.length &&
    read.every((letter, i) => letter.char === letters[i]!.char && sameStyles(letter, letters[i]!));
  if (!isRight) written = write(letters, true);
  return {
    text: written.source,
    from: written.places[solid[0]!]!.from,
    to: written.places[solid.at(-1)!]!.to,
  };
}
