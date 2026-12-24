'use client';

import { useSyncExternalStore } from 'react';
import type { SiteContent } from '@/content/schema';
import { useMark } from './edit-context';
import { isNight, onThemeChange, setNight } from './theme';

/** The server cannot know what the visitor's system prefers. The page corrects this as soon as it runs. */
const onServer = () => false;

export const useNight = () => useSyncExternalStore(onThemeChange, isNight, onServer);

/** Switches between day and night. Its picture shows what a press will bring. */
export function ThemeToggle({ ui }: Pick<SiteContent, 'ui'>) {
  const mark = useMark();
  const night = useNight();
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={ui.night}
      aria-pressed={night}
      title={ui.night}
      onClick={() => setNight(!night)}
      {...mark('ui.night')}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path className="moon" d="M20 14.6A8.4 8.4 0 0 1 9.4 4 8.4 8.4 0 1 0 20 14.6Z" />
        <g className="sun">
          <circle cx="12" cy="12" r="4.4" />
          <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6" />
        </g>
      </svg>
    </button>
  );
}
