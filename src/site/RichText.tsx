import { Fragment, type ReactNode } from 'react';
import { parseRuns } from '@/content/rich-text';

/** A field that may have bold, italic or underlined words in it. */
export function RichText({ text }: { text: string }) {
  return parseRuns(text).map((run, i) => {
    let words: ReactNode = run.text;
    if (run.underline) words = <u>{words}</u>;
    if (run.italic) words = <em>{words}</em>;
    if (run.bold) words = <strong>{words}</strong>;
    return <Fragment key={i}>{words}</Fragment>;
  });
}
