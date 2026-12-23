'use client';

import { useEffect, useState } from 'react';
import type { SiteContent } from '@/content/schema';
import type { HistoryEntry } from '@/server/store';
import { readHistory, readOldVersion } from './api';
import { Dialog } from './Dialog';

interface Props {
  local: boolean;
  onRestore(content: SiteContent): void;
  onClose(): void;
}

const when = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');

/** The last 20 publishes. Restoring one loads it as a draft, so it can be checked before it goes live. */
export function HistoryDialog({ local, onRestore, onClose }: Props) {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (local) return;
    readHistory().then(setEntries, (error: unknown) => setProblem(messageOf(error)));
  }, [local]);
  const restore = async (id: string) => {
    setBusy(id);
    setProblem('');
    try {
      onRestore((await readOldVersion(id)).content);
    } catch (error) {
      setProblem(messageOf(error));
      setBusy('');
    }
  };
  return (
    <Dialog
      title="History"
      wide
      onClose={onClose}
      actions={
        <button type="button" onClick={onClose}>
          Close
        </button>
      }
    >
      {local && <p>History comes from GitHub, so it only works on the live site.</p>}
      {problem && (
        <p className="warning" role="alert">
          {problem}
        </p>
      )}
      {!local && !entries && !problem && <p role="status">Loading your last publishes</p>}
      {entries && (
        <>
          <p>Restoring a version loads it as your draft. Nothing goes live until you publish it.</p>
          <ol className="history">
            {entries.map(({ id, date, message }, i) => (
              <li key={id}>
                <span>
                  <b>{when.format(new Date(date))}</b>
                  <small>{message}</small>
                </span>
                {i === 0 ? (
                  <span className="hint">Newest</span>
                ) : (
                  <button type="button" disabled={busy !== ''} onClick={() => void restore(id)}>
                    {busy === id ? 'Loading' : 'Restore'}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </Dialog>
  );
}
