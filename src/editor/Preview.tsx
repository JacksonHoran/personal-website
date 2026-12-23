'use client';

import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import type { SiteContent } from '@/content/schema';
import { EditContext } from '@/site/edit-context';
import { Site, type SiteHandle } from '@/site/Site';
import { undoKey, type FromPreview, type ToPreview, type View } from './messages';
import './editor.css';

const tell = (message: FromPreview) => window.parent.postMessage(message, window.location.origin);

/** The real site, running live inside the editor. Its content comes from the editor, letter by letter. */
export function Preview() {
  const [shown, setShown] = useState<{ content: SiteContent; files: Record<string, string> } | null>(null);
  const site = useRef<SiteHandle | null>(null);
  const view = useRef<View>({ kind: 'planet' });

  const applyView = useCallback(() => {
    const target = view.current;
    site.current?.showResume(target.kind === 'resume');
    if (target.kind === 'stop') site.current?.go(target.stop);
    if (target.kind === 'planet') site.current?.showPlanet();
  }, []);
  const onReady = useCallback(
    (handle: SiteHandle) => {
      site.current = handle;
      applyView();
    },
    [applyView],
  );

  useEffect(() => {
    const outline = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, outline];
    const onMessage = (e: MessageEvent<ToPreview>) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      const message = e.data;
      if (message.type === 'content') setShown({ content: message.content, files: message.files });
      else if (message.type === 'view') {
        view.current = message.view;
        applyView();
      } else if (message.type === 'highlight')
        outline.replaceSync(
          message.field
            ? `[data-field="${CSS.escape(message.field)}"] { outline: 3px solid #1d6fe0; outline-offset: 3px; }`
            : '',
        );
    };
    const onKey = (e: KeyboardEvent) => {
      const step = undoKey(e);
      if (!step) return;
      e.preventDefault();
      tell({ type: step });
    };
    const onFocus = (e: FocusEvent) => {
      const { target } = e;
      if (target instanceof Element && target.closest('dialog') && !target.matches(':active'))
        tell({ type: 'took-focus' });
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocus);
    tell({ type: 'ready' });
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocus);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== outline);
    };
  }, [applyView]);

  const onSign = useCallback((field: string) => tell({ type: 'select', field }), []);
  const onClick = (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    // Links would leave the editor. Buttons only drive the ride, so they keep working.
    if (e.target.closest('a')) e.preventDefault();
    const field = e.target.closest<HTMLElement>('[data-field]')?.dataset.field;
    if (field) tell({ type: 'select', field });
  };

  if (!shown) return null;
  return (
    <EditContext value={{ files: shown.files }}>
      <div className="editable" onClickCapture={onClick}>
        <Site content={shown.content} onReady={onReady} onSign={onSign} />
      </div>
    </EditContext>
  );
}
