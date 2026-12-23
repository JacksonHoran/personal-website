'use client';

import { useEffect, useRef, useState } from 'react';
import type { SiteContent } from '@/content/schema';
import { usedUploads } from '@/content/uploads';
import { EditorError, publish, uploadFile, waitUntilLive } from './api';
import type { Published } from './state';

export type PublishStep =
  | { name: 'idle' }
  | { name: 'working'; steps: string[]; at: number }
  | { name: 'live' }
  | { name: 'slow' }
  | { name: 'failed'; message: string };

interface Options {
  local: boolean;
  onPublished(base: Published, files: string[]): void;
  onConflict(current: Published): void;
}

/** Uploads files, saves the content, then waits for the new version to go live. */
export function usePublish({ local, onPublished, onConflict }: Options) {
  const [step, setStep] = useState<PublishStep>({ name: 'idle' });
  const leaving = useRef<AbortController | null>(null);
  useEffect(() => {
    leaving.current = new AbortController();
    return () => leaving.current?.abort();
  }, []);

  const run = async (content: SiteContent, base: string, files: Map<string, Blob>) => {
    const pending = usedUploads(content).filter((path) => files.has(path));
    const steps = [
      ...(pending.length
        ? [pending.length === 1 ? 'Uploading one file' : `Uploading ${pending.length} files`]
        : []),
      local ? 'Writing the files' : 'Saving to GitHub',
      ...(local ? [] : ['Waiting for the new version to go live, usually about a minute']),
    ];
    let at = 0;
    const next = () => setStep({ name: 'working', steps, at: at++ });
    try {
      const receipts = [];
      if (pending.length) next();
      for (const path of pending) receipts.push(await uploadFile(path, files.get(path)!));
      next();
      const { version } = await publish(content, base, receipts);
      onPublished({ content, version }, pending);
      if (local) return setStep({ name: 'live' });
      next();
      const live = await waitUntilLive(version, leaving.current!.signal);
      setStep(live ? { name: 'live' } : { name: 'slow' });
    } catch (error) {
      if (error instanceof EditorError && error.current) {
        setStep({ name: 'idle' });
        onConflict(error.current);
      } else
        setStep({
          name: 'failed',
          message: error instanceof Error ? error.message : 'Something went wrong. Try again.',
        });
    }
  };
  return { step, run, reset: () => setStep({ name: 'idle' }) };
}
