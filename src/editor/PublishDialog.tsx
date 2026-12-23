'use client';

import type { Change } from '@/content/changes';
import { ChangeList } from './ChangeList';
import { Dialog } from './Dialog';
import type { PublishStep } from './use-publish';

interface Props {
  local: boolean;
  changes: Change[];
  problems: { path: string; label: string; message: string }[];
  step: PublishStep;
  onPublish(): void;
  onFix(path: string): void;
  onDiscard(): void;
  onClose(): void;
}

/** Lists what changed, then follows the publish until visitors can see it. */
export function PublishDialog(props: Props) {
  const { local, changes, problems, step, onPublish, onFix, onDiscard, onClose } = props;
  const close = (
    <button type="button" onClick={onClose}>
      Close
    </button>
  );
  if (step.name === 'live')
    return (
      <Dialog title={local ? 'Saved' : 'Your changes are live'} onClose={onClose} actions={close}>
        <p>
          {local
            ? 'The files on this computer are up to date.'
            : 'Everyone who opens the site sees them now.'}
        </p>
      </Dialog>
    );
  if (step.name === 'slow')
    return (
      <Dialog title="Published, but not live yet" onClose={onClose} actions={close}>
        <p>
          Your changes are safely saved in GitHub, but the new version is taking longer than usual to go live.
          Open your project on vercel.com and look at the newest deployment. If it failed, the page there says
          why.
        </p>
      </Dialog>
    );
  if (step.name === 'working')
    return (
      <Dialog title={local ? 'Saving' : 'Publishing'} onClose={onClose} actions={close}>
        <ol className="steps" role="status">
          {step.steps.map((text, i) => (
            <li key={text} className={i < step.at ? 'done' : i === step.at ? 'now' : ''}>
              {text}
            </li>
          ))}
        </ol>
        {!local && <p className="hint">You can close this and keep editing. Publishing carries on.</p>}
      </Dialog>
    );
  return (
    <Dialog
      title={local ? 'Review and save' : 'Review and publish'}
      wide
      onClose={onClose}
      actions={
        <>
          <button type="button" className="plain danger" onClick={onDiscard} disabled={!changes.length}>
            Discard all changes
          </button>
          <button type="button" onClick={onClose}>
            Keep editing
          </button>
          <button
            type="button"
            className="go"
            onClick={onPublish}
            disabled={!changes.length || problems.length > 0}
          >
            {local ? 'Save to this computer' : 'Publish'}
          </button>
        </>
      }
    >
      {step.name === 'failed' && (
        <p className="warning" role="alert">
          {step.message} Your draft is safe in this browser.
        </p>
      )}
      {problems.length > 0 && (
        <div className="warning">
          <p>Fix these first.</p>
          <ul>
            {problems.map(({ path, label, message }) => (
              <li key={path}>
                <button type="button" className="plain" onClick={() => onFix(path)}>
                  {label}
                </button>{' '}
                {message}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p>
        {changes.length === 0
          ? 'Nothing has changed since the last publish.'
          : changes.length === 1
            ? 'One change since the last publish.'
            : `${changes.length} changes since the last publish.`}
      </p>
      <ChangeList changes={changes} />
    </Dialog>
  );
}
