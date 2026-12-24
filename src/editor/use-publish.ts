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
  onPublished(base: Published): void;
  onConflict(current: Published): void;
}

/** Uploads files, saves the content, then waits for the new version to go live. */
export function usePublish({ local, onPublished, onConflict }: Options) {
  const [step, setStep] = useState<PublishStep>({ name: 'idle' });
  // Only the newest publish may say how it is going. An older one still finishes, but quietly.
  const latest = useRef<AbortController | null>(null);
  const stopFollowing = () => latest.current?.abort();
  useEffect(() => stopFollowing, []);
  /** The save that is on its way, and the version it ends with. */
  const saving = useRef<Promise<string | undefined> | null>(null);

  const run = async (content: SiteContent, base: string, files: Map<string, Blob>) => {
    stopFollowing();
    const { signal } = (latest.current = new AbortController());
    const show = (next: PublishStep) => {
      if (!signal.aborted) setStep(next);
    };
    const pending = usedUploads(content).filter((path) => files.has(path));
    const steps = [
      ...(pending.length
        ? [pending.length === 1 ? 'Uploading one file' : `Uploading ${pending.length} files`]
        : []),
      local ? 'Writing the files' : 'Saving to GitHub',
      ...(local ? [] : ['Waiting for the new version to go live, usually about a minute']),
    ];
    let at = 0;
    const next = () => show({ name: 'working', steps, at: at++ });
    const before = saving.current;
    const save = async () => {
      next();
      // A save that is already on its way finishes first, and this one builds on it.
      const start = (await before) ?? base;
      const receipts = [];
      for (const path of pending) receipts.push(await uploadFile(path, files.get(path)!));
      if (pending.length) next();
      return (await publish(content, start, receipts)).version;
    };
    try {
      const saved = save();
      const ending = saved.catch(() => undefined);
      saving.current = ending;
      const version = await saved.finally(() => {
        if (saving.current === ending) saving.current = null;
      });
      onPublished({ content, version });
      if (local) return show({ name: 'live' });
      next();
      const live = await waitUntilLive(version, signal);
      show(live ? { name: 'live' } : { name: 'slow' });
    } catch (error) {
      if (signal.aborted) return;
      if (error instanceof EditorError && error.current) {
        show({ name: 'idle' });
        onConflict(error.current);
      } else
        show({
          name: 'failed',
          message: error instanceof Error ? error.message : 'Something went wrong. Try again.',
        });
    }
  };
  const reset = () => {
    stopFollowing();
    setStep({ name: 'idle' });
  };
  return { step, run, reset };
}
