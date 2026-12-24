import { PLACE_NAMES } from '@/content/stops';
import { useEditor } from '../context';
import { Group, PdfField } from '../fields';

export function Files() {
  const { draft, open, fileUrl } = useEditor();
  const images = draft.stops.flatMap((stop, i) =>
    stop.card?.image
      ? [{ ...stop.card.image, place: PLACE_NAMES[stop.id], path: `stops.${i}.card.image` }]
      : [],
  );
  const project = draft.stops.findIndex((stop) => stop.id === 'pennygate');
  return (
    <>
      <Group
        title="Résumé PDF"
        note="The site makes a PDF of your résumé by itself, so you can leave this empty. A file here replaces it for visitors, and does not change when you edit your résumé."
      >
        <PdfField path="resume.pdf" />
      </Group>
      <Group title="Images on cards" note="Each image belongs to a card, so it is chosen on that card.">
        {images.map(({ src, alt, place, path }) => (
          <button type="button" key={path} className="used-image" onClick={() => open(path)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={fileUrl(src)} alt="" />
            <span>
              <b>{place}</b>
              <small>{alt || 'Needs a description'}</small>
            </span>
          </button>
        ))}
        {!images.length && <p className="hint">No card has an image yet.</p>}
        <button type="button" className="plain" onClick={() => open(`stops.${project}.card.image`)}>
          Choose a project image
        </button>
      </Group>
    </>
  );
}
