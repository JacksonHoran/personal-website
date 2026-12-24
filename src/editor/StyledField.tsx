'use client';

import { useRef, useState, type KeyboardEvent, type SyntheticEvent } from 'react';
import { flushSync } from 'react-dom';
import { fieldName } from '@/content/changes';
import { hasStyle, toggleStyle, type Style } from '@/content/rich-text';
import { fieldId, useField } from './context';
import { Note, type FieldProps } from './fields';

const BUTTONS = [
  { style: 'bold', name: 'Bold', key: 'b', letter: <strong>B</strong> },
  { style: 'italic', name: 'Italic', key: 'i', letter: <em>I</em> },
  { style: 'underline', name: 'Underline', key: 'u', letter: <u>U</u> },
] as const satisfies readonly { style: Style; name: string; key: string; letter: React.ReactNode }[];

type Box = HTMLTextAreaElement & HTMLInputElement;

interface Props extends FieldProps {
  optional?: boolean;
  long?: boolean;
}

/** A text field whose words can be bold, italic or underlined, with buttons, shortcuts or typed marks. */
export function StyledField({ path, label = fieldName(path), hint, optional, long }: Props) {
  const { value = '', problem, set, onFocus } = useField<string>(path);
  const box = useRef<Box>(null);
  const [selection, setSelection] = useState({ from: 0, to: 0 });
  const id = fieldId(path);
  const change = (text: string, alone?: boolean) => set(optional && text === '' ? undefined : text, alone);

  const toggle = (style: Style) => {
    const field = box.current;
    if (!field) return;
    const { text, from, to } = toggleStyle(
      { text: value, from: field.selectionStart ?? 0, to: field.selectionEnd ?? 0 },
      style,
    );
    // The new text has to be in the box before it can be selected again.
    flushSync(() => change(text, true));
    field.focus();
    field.setSelectionRange(from, to);
    setSelection({ from, to });
  };
  const shared = {
    id,
    value,
    ref: box,
    onFocus,
    'aria-invalid': problem ? true : undefined,
    'aria-describedby': problem || hint ? `${id}-note` : undefined,
    onChange: (e: { target: { value: string } }) => change(e.target.value),
    onSelect: ({ currentTarget }: SyntheticEvent<Box>) =>
      setSelection({ from: currentTarget.selectionStart ?? 0, to: currentTarget.selectionEnd ?? 0 }),
    onKeyDown: (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      const button = BUTTONS.find(({ key }) => key === e.key.toLowerCase());
      if (!button) return;
      e.preventDefault();
      toggle(button.style);
    },
  };
  return (
    <div className="field styled">
      <div className="styled-head">
        <label htmlFor={id}>
          {label}
          {optional && <small> optional</small>}
        </label>
        <div className="styles" role="group" aria-label={`Formatting for ${label}`}>
          {BUTTONS.map(({ style, name, key, letter }) => (
            <button
              type="button"
              key={style}
              aria-label={name}
              title={`${name} (Cmd or Ctrl and ${key.toUpperCase()})`}
              aria-pressed={hasStyle({ text: value, ...selection }, style)}
              // Pressing a button would otherwise take the selection away from the text.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => toggle(style)}
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
      {long ? <textarea rows={3} {...shared} /> : <input type="text" {...shared} />}
      <Note id={`${id}-note`} problem={problem} hint={hint} />
    </div>
  );
}
