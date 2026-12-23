import { UI_LABELS } from '@/content/schema';
import { TextField } from '../fields';

export function Labels() {
  return (
    <>
      <p className="hint">Every button, heading and message on the site.</p>
      {Object.entries(UI_LABELS).map(([key, label]) => (
        <TextField key={key} path={`ui.${key}`} label={label} />
      ))}
    </>
  );
}
