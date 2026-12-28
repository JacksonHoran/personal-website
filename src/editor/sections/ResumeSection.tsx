import { plainText } from '@/content/rich-text';
import type { Entry } from '@/content/schema';
import { resumeFileName } from '@/content/view';
import { makeResumePdf } from '../api';
import { useEditor } from '../context';
import { ExportPdf } from '../ExportPdf';
import { Group, Switch, TextField } from '../fields';
import { ListField } from '../ListField';
import { StyledField } from '../StyledField';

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
      <ExportPdf
        from={['person', 'ui', 'resume']}
        fileName={resumeFileName(draft)}
        hint="Your draft as it is now, even if you have not published it."
        make={() => makeResumePdf(draft)}
      />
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
        <StyledField path="resume.interests" label="Interests, in one line" long />
      </Group>
      <p className="hint">
        Section headings are under Buttons and labels. To give visitors a PDF of your own, go to Files.{' '}
        <button type="button" className="plain" onClick={() => open('resume.pdf')}>
          Go to Files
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
        <small>{entry.visible ? plainText(entry.organization) : 'Hidden'}</small>
      </summary>
      <Switch path={`${path}.visible`} label="Show on the résumé" />
      <TextField path={`${path}.title`} />
      <StyledField path={`${path}.organization`} label="Organization and place" />
      <StyledField path={`${path}.dates`} optional />
      <TextField
        path={`${path}.link`}
        type="url"
        optional
        hint="For example the code or a live demo. Start it with https://."
      />
      <h4>Bullets</h4>
      <ListField path={`${path}.bullets`} item="bullet" blank="" max={15}>
        {(bullet, i) => <StyledField path={bullet} label={`Bullet ${i + 1}`} long />}
      </ListField>
    </details>
  );
}
