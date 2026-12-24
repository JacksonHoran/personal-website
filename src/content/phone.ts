/** Finds phone numbers, which stay off the site. */

// Word processors and web pages use many kinds of dashes and spaces, and some characters that take up no room.
const DASHES = /[\u2010-\u2015\u2212\u{fe58}\u{fe63}\u{ff0d}]/gu;
const INVISIBLE = /[\u00ad\u200b-\u200f\u2060\u{feff}]/gu;

/** Ten digits written in one go or in groups. Area codes and exchanges never start with 0 or 1. */
const NUMBER = /(?<!\d)(?:\+?1[ .-]{0,3})?\(?[2-9]\d{2}\)?[ .-]{0,3}[2-9]\d{2}[ .-]{0,3}\d{4}(?!\d)/;
/** Any digits in the groups of a phone number. They look like one even when nobody could call it. */
const GROUPED = /(?<!\d)\(?\d{3}\)?[ .-]{0,3}\d{3}[ .-]{1,3}\d{4}(?!\d)/;

/** Whether a text has a North American phone number in it, in any common spelling. */
export function hasPhoneNumber(text: string): boolean {
  const plain = text.normalize('NFKC').replace(INVISIBLE, '').replace(DASHES, '-').replace(/\s/g, ' ');
  return NUMBER.test(plain) || GROUPED.test(plain);
}
