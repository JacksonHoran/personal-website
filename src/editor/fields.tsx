'use client';

import { useId, useState, type ReactNode } from 'react';
import { fieldName } from '@/content/changes';
import { HEX } from '@/content/color';
import { MAX_UPLOAD_TEXT } from '@/content/uploads';
import { fieldId, useEditor, useField } from './context';
import { prepareImage, preparePdf, type PreparedFile } from './prepare-file';

export interface FieldProps {
  path: string;
  label?: string;
  hint?: string;
}

interface TextProps extends FieldProps {
  /** An empty optional field is removed from the content and takes up no space on the site. */
  optional?: boolean;
  long?: boolean;
  type?: 'text' | 'email' | 'url';
}

export function TextField({ path, label = fieldName(path), hint, optional, long, type = 'text' }: TextProps) {
  const { value = '', problem, set, onFocus } = useField<string>(path);
  const id = fieldId(path);
  const shared = {
    id,
    value,
    onFocus,
    'aria-invalid': problem ? true : undefined,
    'aria-describedby': problem || hint ? `${id}-note` : undefined,
    onChange: (e: { target: { value: string } }) =>
      set(optional && e.target.value === '' ? undefined : e.target.value),
  };
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <small> optional</small>}
      </label>
      {long ? (
        <textarea rows={3} {...shared} />
      ) : (
        <input type={type} spellCheck={type === 'text'} {...shared} />
      )}
      <Note id={`${id}-note`} problem={problem} hint={hint} />
    </div>
  );
}

export function Note({ id, problem, hint }: { id: string; problem?: string; hint?: string }) {
  if (problem)
    return (
      <p className="problem" id={id}>
        {problem}
      </p>
    );
  return hint ? (
    <p className="hint" id={id}>
      {hint}
    </p>
  ) : null;
}

/** A switch. The label says what it controls, and can be hidden where the row already says it. */
export function Switch({ path, label, quiet }: { path: string; label: string; quiet?: boolean }) {
  const { value, set, onFocus } = useField<boolean>(path);
  return (
    <label className="switch" id={`${fieldId(path)}-switch`}>
      <input
        id={fieldId(path)}
        type="checkbox"
        role="switch"
        checked={value ?? false}
        onFocus={onFocus}
        onChange={(e) => set(e.target.checked)}
        aria-label={quiet ? label : undefined}
      />
      {!quiet && <span>{label}</span>}
    </label>
  );
}

export function ColorField({ path, label }: { path: string; label: string }) {
  const { value = '#ffffff', problem, set, onFocus } = useField<string>(path);
  const [typed, setTyped] = useState<string | null>(null);
  const id = fieldId(path);
  return (
    <div className="field color">
      <label htmlFor={id}>{label}</label>
      <span>
        <input type="color" id={id} value={value} onFocus={onFocus} onChange={(e) => set(e.target.value)} />
        <input
          type="text"
          aria-label={`${label}, as a code`}
          value={typed ?? value}
          spellCheck={false}
          onFocus={onFocus}
          onChange={(e) => {
            setTyped(e.target.value);
            // Half-typed codes stay in this box. The site only ever gets a complete color.
            if (HEX.test(e.target.value)) set(e.target.value.toLowerCase());
          }}
          onBlur={() => setTyped(null)}
        />
      </span>
      <Note id={`${id}-note`} problem={problem} />
    </div>
  );
}

interface FileFieldProps extends FieldProps {
  accept: string;
  prepare(file: File): Promise<PreparedFile>;
  onDone(path: string): void;
  current: string | undefined;
  onRemove(): void;
  children?: ReactNode;
}

function FileField({
  path,
  label,
  hint,
  accept,
  prepare,
  onDone,
  current,
  onRemove,
  children,
}: FileFieldProps) {
  const { keep, focus, problems } = useEditor();
  const [state, setState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const id = fieldId(path);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    setState({ busy: true });
    try {
      const prepared = await prepare(file);
      await keep(prepared);
      onDone(prepared.path);
      setState({ busy: false });
    } catch (error) {
      setState({
        busy: false,
        error: error instanceof Error ? error.message : 'This file could not be used.',
      });
    }
  };
  return (
    <div className="field file">
      <label htmlFor={id}>{label}</label>
      {children}
      <input
        type="file"
        id={id}
        accept={accept}
        disabled={state.busy}
        aria-describedby={`${id}-note`}
        onFocus={() => focus(path)}
        onChange={(e) => {
          void choose(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {current && (
        <button type="button" className="plain" onClick={onRemove}>
          Remove {current.endsWith('.pdf') ? 'PDF' : 'image'}
        </button>
      )}
      <Note
        id={`${id}-note`}
        problem={state.error ?? problems.get(path)}
        hint={state.busy ? 'Preparing the file' : hint}
      />
    </div>
  );
}

const IMAGE_TYPES = 'image/png,image/jpeg,image/webp,image/avif,image/gif';
const IMAGE_HINT = `PNG, JPEG or WebP. Large images are resized for you, and must end up under ${MAX_UPLOAD_TEXT}.`;

/** A card image. It cannot be published without a description for people who cannot see it. */
export function CardImageField({ path }: { path: string }) {
  const { fileUrl } = useEditor();
  const { value, set, update } = useField<{ src: string; alt: string }>(path);
  return (
    <>
      <FileField
        path={path}
        label="Image"
        hint={IMAGE_HINT}
        accept={IMAGE_TYPES}
        prepare={(file) => prepareImage(file)}
        current={value?.src}
        onDone={(src) => update((image) => ({ src, alt: image?.alt ?? '' }))}
        onRemove={() => set(undefined)}
      >
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fileUrl(value.src)} alt={value.alt} />
        )}
      </FileField>
      {value && (
        <TextField
          path={`${path}.alt`}
          label="What the image shows"
          hint="Read aloud to people who cannot see it. Required."
        />
      )}
    </>
  );
}

export function ShareImageField({ path }: { path: string }) {
  const { fileUrl } = useEditor();
  const { value, set } = useField<string>(path);
  return (
    <FileField
      path={path}
      label="Share image"
      hint={`${IMAGE_HINT} It is cropped to 1200 by 630. Without one, the site draws the planet with your name.`}
      accept={IMAGE_TYPES}
      prepare={(file) => prepareImage(file, { width: 1200, height: 630 })}
      current={value}
      onDone={set}
      onRemove={() => set(undefined)}
    >
      {value && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fileUrl(value)} alt="The current share image" />
      )}
    </FileField>
  );
}

export function PdfField({ path }: { path: string }) {
  const { fileUrl } = useEditor();
  const { value, set } = useField<string>(path);
  return (
    <FileField
      path={path}
      label="Résumé PDF"
      hint={`One PDF, up to ${MAX_UPLOAD_TEXT}. Anyone can download it, so check that it has no phone number or street address.`}
      accept="application/pdf"
      prepare={preparePdf}
      current={value}
      onDone={set}
      onRemove={() => set(undefined)}
    >
      {value && (
        <a href={fileUrl(value)} target="_blank" rel="noreferrer">
          {value.split('/').pop()}
        </a>
      )}
    </FileField>
  );
}

/** A titled group of fields. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="group" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {note && <p className="hint">{note}</p>}
      {children}
    </section>
  );
}
