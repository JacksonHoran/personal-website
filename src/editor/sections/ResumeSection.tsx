import type { Entry } from '@/content/schema';
import { useEditor } from '../context';
import { Group, Switch, TextField } from '../fields';
import { ListField } from '../ListField';

const SECTIONS = [
  ['education', 'Education', 'education entry'],
  ['experience', 'Experience', 'job'],
  ['projects', 'Projects', 'project'],
  ['leadership', 'Leadership', 'role'],
] as const;

const NEW_ENTRY: Entry = { title: '', organization: '', bullets: [], visible: true };

export function ResumeSection() {
  const { draft, open } = useEditor();
  return (
    <>
      {SECTIONS.map(([key, title, item]) => (
        <Group key={key} title={title}>
          <ListField path={`resume.${key}`} item={item} blank={NEW_ENTRY}>
            {(path, i) => <EntryForm path={path} entry={draft.resume[key][i]!} />}
          </ListField>
        </Group>
      ))}
      <Group title="Skills">
        <ListField path="resume.skills" item="skill" blank="">
          {(path, i) => <TextField path={path} label={`Skill ${i + 1}`} />}
        </ListField>
      </Group>
      <Group title="Interests">
        <TextField path="resume.interests" label="Interests, in one line" long />
      </Group>
      <p className="hint">
        Section headings are under Buttons and labels. The PDF is under Files.{' '}
        <button type="button" className="plain" onClick={() => open('resume.pdf')}>
          Go to the PDF
        </button>
      </p>
    </>
  );
}

function EntryForm({ path, entry }: { path: string; entry: Entry }) {
  return (
    <details>
      <summary>
        <b>{entry.title || 'New entry'}</b>
        <small>{entry.visible ? entry.organization : 'Hidden'}</small>
      </summary>
      <Switch path={`${path}.visible`} label="Show on the résumé" />
      <TextField path={`${path}.title`} />
      <TextField path={`${path}.organization`} label="Organization and place" />
      <TextField path={`${path}.dates`} optional />
      <h4>Bullets</h4>
      <ListField path={`${path}.bullets`} item="bullet" blank="" max={15}>
        {(bullet, i) => <TextField path={bullet} label={`Bullet ${i + 1}`} long />}
      </ListField>
    </details>
  );
}
