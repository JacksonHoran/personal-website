'use client';

import { useState } from 'react';
import { fieldLabel } from '@/content/changes';
import { useEditor } from './context';

interface Props {
  /** The parts of the draft that are in the document. A mistake in one of them has to be fixed first. */
  from: string[];
  fileName: string;
  hint: string;
  make(): Promise<Blob>;
}

/** Saves a document as a PDF, exactly as it is right now. Nothing has to be published first. */
export function ExportPdf({ from, fileName, hint, make }: Props) {
  const { draft, problems } = useEditor();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const save = async () => {
    const broken = [...problems].find(([path]) => from.includes(path.split('.')[0]!));
    if (broken) {
      const [path, message] = broken;
      return setState({ busy: false, error: `Fix this first. ${fieldLabel(path, draft)}: ${message}` });
    }
    setState({ busy: true });
    try {
      const url = URL.createObjectURL(await make());
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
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
        <p className="hint">{hint}</p>
      )}
    </div>
  );
}
