import { SIGN_LABELS } from '@/content/schema';
import { useEditor } from '../context';
import { Group, TextField } from '../fields';
import { ListField } from '../ListField';

export function Signs() {
  const { draft } = useEditor();
  return (
    <>
      <p className="hint">Text painted in the 3D world. Long text shrinks to fit its sign.</p>
      {draft.billboards.map((_, i) => (
        <Group key={i} title={`Billboard ${i + 1}`}>
          <TextField path={`billboards.${i}.heading`} />
          <ListField path={`billboards.${i}.lines`} item="line" blank="" max={5}>
            {(path, line) => <TextField path={path} label={`Line ${line + 1}`} />}
          </ListField>
        </Group>
      ))}
      <Group title="Signs">
        {Object.entries(SIGN_LABELS).map(([key, label]) => (
          <TextField key={key} path={`signs.${key}`} label={label} />
        ))}
      </Group>
    </>
  );
}
