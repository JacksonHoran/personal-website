import { LARGE_TEXT_CONTRAST, skyContrast } from '@/content/color';
import type { Card } from '@/content/schema';
import { PLACE_NAMES } from '@/content/stops';
import { filled } from '@/content/view';
import { fieldId, useEditor } from '../context';
import { CardImageField, ColorField, Group, Switch, TextField } from '../fields';
import { ListField } from '../ListField';
import { StyledField } from '../StyledField';

interface Props {
  /** The stop being edited, or null for the list of all of them. */
  stop: number | null;
  onPick(stop: number | null): void;
}

const NEW_CARD: Card = { heading: 'New card' };

export function Stops({ stop, onPick }: Props) {
  return stop === null ? <StopList onPick={onPick} /> : <StopForm key={stop} stop={stop} onPick={onPick} />;
}

function StopList({ onPick }: Pick<Props, 'onPick'>) {
  const { draft } = useEditor();
  return (
    <>
      <p className="hint">
        Pick a stop to ride there and edit it. Switching a stop off hides its words and empties its signs. The
        landmark stays. A stop without a card is scenery, so it keeps its signs.
      </p>
      <ol className="stop-list">
        {draft.stops.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(i)}>
              <b>{PLACE_NAMES[s.id]}</b>
              <small>{[s.banner, s.card?.heading].filter(filled).join(', ') || 'Scenery only'}</small>
            </button>
            <Switch path={`stops.${i}.visible`} label={`Show ${PLACE_NAMES[s.id]}`} quiet />
          </li>
        ))}
      </ol>
    </>
  );
}

function StopForm({ stop, onPick }: { stop: number; onPick: Props['onPick'] }) {
  const { draft, edit } = useEditor();
  const { id, sky, card } = draft.stops[stop]!;
  const at = `stops.${stop}`;
  const contrast = skyContrast(sky);
  return (
    <>
      <nav className="stop-nav" aria-label="Stops">
        <button type="button" className="plain" onClick={() => onPick(null)}>
          All stops
        </button>
        <button type="button" className="plain" disabled={stop === 0} onClick={() => onPick(stop - 1)}>
          Previous
        </button>
        <button
          type="button"
          className="plain"
          disabled={stop === draft.stops.length - 1}
          onClick={() => onPick(stop + 1)}
        >
          Next
        </button>
      </nav>
      <div className="stop-title">
        <h3>{PLACE_NAMES[id]}</h3>
        <Switch path={`${at}.visible`} label="Show this stop" />
      </div>
      <TextField path={`${at}.banner`} label="Banner" optional hint="The giant word in the sky." />
      <Group title="Colors">
        <ColorField path={`${at}.sky.top`} label="Sky at the top" />
        <ColorField path={`${at}.sky.bottom`} label="Sky at the bottom" />
        <ColorField path={`${at}.sky.text`} label="Banner" />
        {contrast < LARGE_TEXT_CONTRAST && (
          <p className="warning" role="status">
            The banner is hard to read on this sky. Its contrast is {contrast.toFixed(1)} and should be at
            least {LARGE_TEXT_CONTRAST}. Make the banner color darker or the sky lighter.
          </p>
        )}
      </Group>
      {card ? (
        <CardForm at={`${at}.card`} timeline={`${at}.timelineLabel`} />
      ) : (
        <Group title="Card" note="This stop is scenery. A card gives it a dot on the timeline.">
          <button
            type="button"
            className="add"
            id={fieldId(`${at}.card`)}
            onClick={() => edit(`${at}.card`, NEW_CARD)}
          >
            Add a card
          </button>
        </Group>
      )}
    </>
  );
}

function CardForm({ at, timeline }: { at: string; timeline: string }) {
  const { edit } = useEditor();
  return (
    <>
      <Group title="Card">
        <TextField path={`${at}.heading`} />
        <TextField path={timeline} label="Name on the timeline" optional />
        <StyledField path={`${at}.organization`} optional />
        <StyledField path={`${at}.dates`} optional />
        <StyledField path={`${at}.body`} optional long />
        <Switch path={`${at}.contact`} label="Show the email and résumé buttons" />
      </Group>
      <Group title="Stats" note="Up to three large numbers.">
        <ListField path={`${at}.stats`} item="stat" blank={{ value: '', label: '' }} max={3} optional>
          {(path) => (
            <div className="pair">
              <TextField path={`${path}.value`} label="Number" />
              <TextField path={`${path}.label`} label="What it counts" />
            </div>
          )}
        </ListField>
      </Group>
      <Group title="List">
        <ListField path={`${at}.list`} item="row" blank={{ label: '', text: '' }} max={6} optional>
          {(path) => (
            <>
              <TextField path={`${path}.label`} label="Label" />
              <StyledField path={`${path}.text`} label="Text" />
            </>
          )}
        </ListField>
      </Group>
      <Group title="Image">
        <CardImageField path={`${at}.image`} />
      </Group>
      <Group
        title="Links"
        note="For example a live demo or the code. A mailto: address becomes a button that copies the email address."
      >
        <ListField path={`${at}.links`} item="link" blank={{ label: '', url: 'https://' }} max={4} optional>
          {(path) => (
            <>
              <TextField path={`${path}.label`} label="Button text" />
              <TextField path={`${path}.url`} label="Address" type="url" />
            </>
          )}
        </ListField>
      </Group>
      <button type="button" className="plain danger" onClick={() => edit(at, undefined)}>
        Remove this card
      </button>
    </>
  );
}
