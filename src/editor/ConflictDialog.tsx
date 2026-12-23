'use client';

import { useMemo, useState } from 'react';
import { findChanges, same, valueText } from '@/content/changes';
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
  const rows = useMemo(() => findChanges(current.content, draft), [current, draft]);
  // A field I never touched keeps the published text. Anything I typed starts out as mine.
  const [mine, setMine] = useState(
    () => new Set(rows.filter((r) => !same(getAt(base, r.path), r.to)).map((r) => r.path)),
  );
  const pick = (path: string, isMine: boolean) => {
    const next = new Set(mine);
    if (isMine) next.add(path);
    else next.delete(path);
    setMine(next);
  };
  const choose = () => {
    const chosen = rows.filter((r) => mine.has(r.path));
    onChoose(chosen.reduce((content, r) => setAt(content, r.path, r.to), current.content));
  };
  return (
    <Dialog
      title="The site changed somewhere else"
      wide
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={() => setMine(new Set(rows.map((r) => r.path)))}>
            Use all of mine
          </button>
          <button type="button" onClick={() => setMine(new Set())}>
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
        {rows.map(({ path, label, from, to }) => (
          <li key={path}>
            <fieldset>
              <legend>{label}</legend>
              <label>
                <input
                  type="radio"
                  name={path}
                  checked={!mine.has(path)}
                  onChange={() => pick(path, false)}
                />
                <span>
                  <small>Published</small>
                  {valueText(from)}
                </span>
              </label>
              <label>
                <input type="radio" name={path} checked={mine.has(path)} onChange={() => pick(path, true)} />
                <span>
                  <small>Your draft</small>
                  {valueText(to)}
                </span>
              </label>
            </fieldset>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
