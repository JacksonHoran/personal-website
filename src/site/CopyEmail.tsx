'use client';

import { useEffect, useState, type ComponentProps, type MouseEvent } from 'react';
import type { SiteContent } from '@/content/schema';
import { copyText } from './copy-text';

interface Props extends Pick<SiteContent, 'ui'>, ComponentProps<'button'> {
  address: string;
}

/** How long the message stays. An address the visitor has to copy by hand stays longer. */
const COPIED_MS = 3500;
const BY_HAND_MS = 15_000;

const TICK = <path d="M4.5 12.5l5 5 10-11" />;
const COPY = <path d="M9 9h11v11H9zM5.5 15H4V4h11v1.5" />;
const ENVELOPE = (
  <path
    className="envelope"
    d="M4 4.5h16a2.5 2.5 0 0 1 2.4 1.8L12 12.9 1.6 6.3A2.5 2.5 0 0 1 4 4.5ZM1.5 8.7 12 15.3 22.5 8.7V17a2.5 2.5 0 0 1-2.5 2.5H4A2.5 2.5 0 0 1 1.5 17Z"
  />
);

/**
 * Copies an email address and says so. A mailto link does nothing for people who read their mail in a browser.
 * Without words it is a square button with an envelope, and needs an aria-label.
 */
export function CopyEmail({ address, ui, className = '', children, ...button }: Props) {
  const [result, setResult] = useState<{ at: number; copied: boolean } | null>(null);
  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), result.copied ? COPIED_MS : BY_HAND_MS);
    return () => clearTimeout(timer);
  }, [result]);
  const onClick = async (e: MouseEvent) => {
    // In the editor a click only opens the field.
    if (e.defaultPrevented) return;
    const at = e.timeStamp;
    setResult({ at, copied: await copyText(address) });
  };
  return (
    <>
      <button
        {...button}
        type="button"
        className={`copy-email ${children ? '' : 'envelope-only'} ${className}`}
        title={address}
        onClick={onClick}
      >
        {children}
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {result?.copied ? TICK : children ? COPY : ENVELOPE}
        </svg>
      </button>
      <span className="copied" aria-live="polite">
        {result && (
          // A new key for every press, so a second press shows the message from the start.
          <span key={result.at}>
            {result.copied && <b>{ui.emailCopied}</b>} <span className="address">{address}</span>
          </span>
        )}
      </span>
    </>
  );
}
