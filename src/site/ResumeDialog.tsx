'use client';

import { useEffect, useRef } from 'react';
import type { SiteContent } from '@/content/schema';
import { resumePdf } from '@/content/view';
import { useFile, useMark } from './edit-context';
import { ResumeBody } from './Resume';

interface Props {
  content: SiteContent;
  open: boolean;
  onClose(): void;
}

/** The résumé, sliding in over the ride. The browser keeps focus inside it and closes it on Escape. */
export function ResumeDialog({ content, open, onClose }: Props) {
  const mark = useMark();
  const file = useFile();
  const dialog = useRef<HTMLDialogElement>(null);
  const { ui, resume } = content;
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      d.scrollTop = 0;
    } else if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="resume-panel"
      aria-label={ui.resume}
      onClose={onClose}
      // The dialog element itself is only hit when the click lands outside the panel's content.
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="resume-sheet">
        <button className="close" aria-label={ui.close} onClick={onClose} {...mark('ui.close')}>
          <svg viewBox="0 0 12 12" aria-hidden="true">
            <path d="M2 2l8 8M10 2l-8 8" />
          </svg>
        </button>
        <ResumeBody content={content} />
        <p className="actions">
          <a className="btn dark" href={file(resumePdf(resume))} download {...mark('ui.downloadPdf')}>
            {ui.downloadPdf}
          </a>
        </p>
      </div>
    </dialog>
  );
}
