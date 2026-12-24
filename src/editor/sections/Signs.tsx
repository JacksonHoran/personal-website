import { SIGN_LABELS, type SignKey } from '@/content/schema';
import { BILLBOARD_PLACE, PLACE_NAMES, SIGN_PLACES, type StopId } from '@/content/stops';
import { hasBlankSigns } from '@/content/view';
import { useEditor } from '../context';
import { Group, TextField } from '../fields';
import { ListField } from '../ListField';

export function Signs() {
  const { draft } = useEditor();
  const blankNote = (place: StopId) =>
    hasBlankSigns(draft, place) ? `Blank for now, because ${PLACE_NAMES[place]} is switched off.` : undefined;
  return (
    <>
      <p className="hint">Text painted in the 3D world. Long text shrinks to fit its sign.</p>
      {draft.billboards.map((_, i) => (
        <Group key={i} title={`Billboard ${i + 1}`} note={blankNote(BILLBOARD_PLACE)}>
          <TextField path={`billboards.${i}.heading`} />
          <ListField path={`billboards.${i}.lines`} item="line" blank="" max={5}>
            {(path, line) => <TextField path={path} label={`Line ${line + 1}`} />}
          </ListField>
        </Group>
      ))}
      <Group title="Signs">
        {Object.entries(SIGN_LABELS).map(([key, label]) => (
          <TextField
            key={key}
            path={`signs.${key}`}
            label={label}
            hint={blankNote(SIGN_PLACES[key as SignKey])}
          />
        ))}
      </Group>
    </>
  );
}
