'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import type { SiteContent } from '@/content/schema';
import { shownSigns } from '@/content/view';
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
            ? `[data-field="${CSS.escape(message.field)}"] { outline: 3px solid var(--focus); outline-offset: 3px; }`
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

  const pressed = useRef({ x: 0, y: 0, onSign: false });
  const select = (field: string) => {
    tell({ type: 'select', field });
    // Autopilot would ride away from the stop being edited.
    const stop = /^stops\.(\d+)\./.exec(field)?.[1];
    if (stop) site.current?.go(Number(stop));
  };
  const onSign = useCallback((field: string) => {
    pressed.current.onSign = true;
    tell({ type: 'select', field });
  }, []);
  const onClick = (e: MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    // Links would leave the editor, and an email button would replace what the owner has copied. The other
    // buttons only drive the ride, so they keep working.
    if (e.target.closest('a, .copy-email')) e.preventDefault();
    let shownAt: Element | undefined = e.target;
    if (e.target instanceof HTMLCanvasElement) {
      // The banner is behind the 3D scene, so look through it. Drags and signs are not clicks on the banner.
      const { x, y, onSign } = pressed.current;
      if (onSign || Math.hypot(e.clientX - x, e.clientY - y) > 6) return;
      shownAt = document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.matches('.banner'));
    }
    const field = shownAt?.closest<HTMLElement>('[data-field]')?.dataset.field;
    if (field) select(field);
  };

  // Everything else about a hidden stop is left out by the site itself.
  const content = useMemo(() => shown && { ...shown.content, ...shownSigns(shown.content) }, [shown]);
  if (!shown || !content) return null;
  return (
    <EditContext value={{ files: shown.files }}>
      <div
        className="editable"
        onPointerDownCapture={(e) => (pressed.current = { x: e.clientX, y: e.clientY, onSign: false })}
        onClickCapture={onClick}
      >
        <Site content={content} onReady={onReady} onSign={onSign} />
      </div>
    </EditContext>
  );
}
