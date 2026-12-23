'use client';

import { useEffect, useRef, type ReactNode } from 'react';

interface Props {
  title: string;
  wide?: boolean;
  onClose(): void;
  children: ReactNode;
  actions: ReactNode;
}

export function Dialog({ title, wide, onClose, children, actions }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog
      ref={dialog}
      className={`editor-dialog ${wide ? 'wide' : ''}`}
      aria-label={title}
      onClose={onClose}
    >
      <h2>{title}</h2>
      <div className="dialog-body">{children}</div>
      <div className="dialog-actions">{actions}</div>
    </dialog>
  );
}
