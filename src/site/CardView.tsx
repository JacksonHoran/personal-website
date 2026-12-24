'use client';

import type { MouseEvent } from 'react';
import type { SiteContent } from '@/content/schema';
import { filled, isCareerStop, mailAddress } from '@/content/view';
import { CopyEmail } from './CopyEmail';
import { useFile, useMark } from './edit-context';
import { RichText } from './RichText';

interface Props {
  content: SiteContent;
  stop: number;
  onResume(event: MouseEvent): void;
}

/** The white panel at a career stop. Every field is optional, and an empty one takes up no space. */
export function CardView({ content, stop, onResume }: Props) {
  const mark = useMark();
  const file = useFile();
  const { person, stops, ui } = content;
  const place = stops[stop];
  if (!place || !isCareerStop(place)) return null;
  const { card } = place;
  const field = `stops.${stop}.card`;
  const stats = card.stats?.filter((s) => filled(s.value)) ?? [];
  const links = card.links?.filter((l) => filled(l.label)) ?? [];
  return (
    <>
      <h2 {...mark(`${field}.heading`)}>{card.heading}</h2>
      {filled(card.organization) && (
        <p className="organization" {...mark(`${field}.organization`)}>
          <RichText text={card.organization} />
        </p>
      )}
      {filled(card.dates) && (
        <p className="when" {...mark(`${field}.dates`)}>
          <RichText text={card.dates} />
        </p>
      )}
      {stats.length > 0 && (
        <dl className="stats">
          {stats.map((s, i) => (
            <div key={i}>
              <dt {...mark(`${field}.stats.${i}.value`)}>{s.value}</dt>
              <dd {...mark(`${field}.stats.${i}.label`)}>{s.label}</dd>
            </div>
          ))}
        </dl>
      )}
      {filled(card.body) && (
        <p className="body" {...mark(`${field}.body`)}>
          <RichText text={card.body} />
        </p>
      )}
      {card.list && card.list.length > 0 && (
        <ul className="list">
          {card.list.map((row, i) => (
            <li key={i}>
              <b {...mark(`${field}.list.${i}.label`)}>{row.label}</b>
              <span {...mark(`${field}.list.${i}.text`)}>
                <RichText text={row.text} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {card.image?.src && (
        // Uploads are already resized in the editor, so they need no image service.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={file(card.image.src)} alt={card.image.alt} {...mark(`${field}.image`)} />
      )}
      {(links.length > 0 || card.contact) && (
        <div className="actions">
          {links.map((l, i) => {
            const address = mailAddress(l.url);
            const label = mark(`${field}.links.${i}.label`);
            return address ? (
              <CopyEmail key={i} className="btn" address={address} ui={ui} {...label}>
                {l.label}
              </CopyEmail>
            ) : (
              <a key={i} className="btn" href={l.url} {...label}>
                {l.label}
              </a>
            );
          })}
          {card.contact && (
            <>
              <CopyEmail className="btn go" address={person.email} ui={ui} {...mark('ui.emailMe')}>
                {ui.emailMe}
              </CopyEmail>
              <a className="btn dark" href="/resume" onClick={onResume} {...mark('ui.readResume')}>
                {ui.readResume}
              </a>
            </>
          )}
        </div>
      )}
      {card.contact && (
        <p className="body" {...mark('person.email')}>
          {person.email}
        </p>
      )}
    </>
  );
}
