'use client';

import { useState } from 'react';
import { fieldLabel } from '@/content/changes';
import { resumeFileName } from '@/content/view';
import { makeResumePdf } from './api';
import { useEditor } from './context';

/** Saves the draft résumé as a PDF, exactly as it is right now. Nothing has to be published first. */
export function ExportPdf() {
  const { draft, problems } = useEditor();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const save = async () => {
    const broken = [...problems].find(([path]) => /^(?:person|ui|resume)\./.test(path));
    if (broken) {
      const [path, message] = broken;
      return setState({ busy: false, error: `Fix this first. ${fieldLabel(path, draft)}: ${message}` });
    }
    setState({ busy: true });
    try {
      const url = URL.createObjectURL(await makeResumePdf(draft));
      const link = document.createElement('a');
      link.href = url;
      link.download = resumeFileName(draft);
      link.click();
      // Safari reads the file a moment after the click.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setState({ busy: false });
    } catch (error) {
      setState({
        busy: false,
        error: error instanceof Error ? error.message : 'The PDF could not be made. Try again.',
      });
    }
  };
  return (
    <div className="export">
      <button type="button" disabled={state.busy} onClick={() => void save()}>
        {state.busy ? 'Making the PDF' : 'Download as PDF'}
      </button>
      {state.error ? (
        <p className="problem" role="alert">
          {state.error}
        </p>
      ) : (
        <p className="hint">Your draft as it is now, even if you have not published it.</p>
      )}
    </div>
  );
}
