import { letterFileName, newLetter, type LetterSection as Section } from '@/content/letter';
import { plainText } from '@/content/rich-text';
import { makeLetterPdf } from '../api';
import { useEditor } from '../context';
import { ExportPdf } from '../ExportPdf';
import { Group, Switch, TextField } from '../fields';
import { ListField } from '../ListField';
import { StyledField } from '../StyledField';

const NEW_SECTION: Section = { heading: '', paragraphs: [''], visible: true };

export function LetterSection() {
  const { draft, letter, edit, open } = useEditor();
  const { person } = draft;
  return (
    <>
      <ExportPdf
        from={['person']}
        fileName={letterFileName(person)}
        hint="Your letter is kept only in this browser. It is never published, so download it when it is done."
        make={() => makeLetterPdf({ person, letter })}
      />
      <Group title="Opening">
        <StyledField path="letter.date" />
        <StyledField
          path="letter.recipient"
          label="Company"
          hint="One thing on each line, such as the company, a name and an address."
          long
        />
        <StyledField path="letter.greeting" />
      </Group>
      <Group title="Body">
        <ListField path="letter.sections" item="section" blank={NEW_SECTION}>
          {(path, i) => <SectionForm path={path} section={letter.sections[i]!} />}
        </ListField>
      </Group>
      <Group title="Closing">
        <StyledField path="letter.signOff" label="Sign-off" />
        <TextField path="letter.signature" hint="Shown in handwriting, like a name signed by hand." />
        <StyledField path="letter.name" label="Name under the signature" />
      </Group>
      <p className="hint">
        The name and contact details at the top come from your profile, as they do on the résumé.{' '}
        <button type="button" className="plain" onClick={() => open('person.name')}>
          Go to Profile
        </button>
      </p>
      <Group
        title="Another letter"
        note="Puts the starter letter back. Undo brings this one back, until you close the page."
      >
        <button type="button" className="add" onClick={() => edit('letter', newLetter(person.name), true)}>
          Start over
        </button>
      </Group>
    </>
  );
}

function SectionForm({ path, section }: { path: string; section: Section }) {
  const { heading, paragraphs, visible } = section;
  return (
    <details className="paragraphs">
      <summary>
        <b>{heading || 'No heading'}</b>
        <small className="start">{visible ? plainText(paragraphs[0] ?? '') : 'Hidden'}</small>
      </summary>
      <Switch path={`${path}.visible`} label="Show in the letter" />
      <TextField path={`${path}.heading`} hint="Leave it empty for paragraphs without a heading." />
      <h4>Paragraphs</h4>
      <ListField path={`${path}.paragraphs`} item="paragraph" blank="">
        {(paragraph, i) => <StyledField path={paragraph} label={`Paragraph ${i + 1}`} long />}
      </ListField>
    </details>
  );
}
