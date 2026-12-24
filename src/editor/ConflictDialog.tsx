'use client';

import { useMemo, useState } from 'react';
import { findConflicts, same, valueText, type Change } from '@/content/changes';
import { getAt, setAt } from '@/content/paths';
import type { SiteContent } from '@/content/schema';
import { Dialog } from './Dialog';
import type { Published } from './state';

interface Props {
  base: SiteContent;
  draft: SiteContent;
  current: Published;
  onChoose(draft: SiteContent): void;
  onClose(): void;
}

/** Shows my draft next to what someone or something else published, and lets me pick field by field. */
export function ConflictDialog({ base, draft, current, onChoose, onClose }: Props) {
  const rows = useMemo(() => findConflicts(base, current.content, draft), [base, current, draft]);
  const [picked, setPicked] = useState<ReadonlyMap<string, boolean>>(new Map());
  // A field I never touched keeps the published text. Anything I typed starts out as mine.
  const isMine = ({ path, to }: Change) => picked.get(path) ?? !same(getAt(base, path), to);
  const pick = (paths: string[], mine: boolean) =>
    setPicked(new Map([...picked, ...paths.map((path) => [path, mine] as const)]));
  const everything = rows.map((r) => r.path);
  const choose = () => {
    const chosen = rows.filter(isMine);
    onChoose(chosen.reduce((content, r) => setAt(content, r.path, r.to), current.content));
  };
  return (
    <Dialog
      title="The site changed somewhere else"
      wide
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={() => pick(everything, true)}>
            Use all of mine
          </button>
          <button type="button" onClick={() => pick(everything, false)}>
            Use all published
          </button>
          <button type="button" className="go" onClick={choose}>
            Continue with these
          </button>
        </>
      }
    >
      <p>
        A newer version was published after you started this draft. Nothing has been overwritten. Pick what to
        keep for each difference, then publish as usual.
      </p>
      <ul className="versions">
        {rows.map((row) => (
          <li key={row.path}>
            <fieldset>
              <legend>{row.label}</legend>
              <label>
                <input
                  type="radio"
                  name={row.path}
                  checked={!isMine(row)}
                  onChange={() => pick([row.path], false)}
                />
                <span>
                  <small>Published</small>
                  {valueText(row.from)}
                </span>
              </label>
              <label>
                <input
                  type="radio"
                  name={row.path}
                  checked={isMine(row)}
                  onChange={() => pick([row.path], true)}
                />
                <span>
                  <small>Your draft</small>
                  {valueText(row.to)}
                </span>
              </label>
            </fieldset>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
