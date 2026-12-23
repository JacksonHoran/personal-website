'use client';

import type { CSSProperties, Ref } from 'react';
import type { SiteContent } from '@/content/schema';
import { careerStops, fillIn, stopLabel } from '@/content/view';
import { useMark } from './edit-context';

interface Props {
  content: SiteContent;
  stop: number;
  riding: boolean;
  onGo(stop: number): void;
  onMap(): void;
  onToggle(): void;
  fillRef: Ref<HTMLDivElement>;
  playRef: Ref<HTMLButtonElement>;
}

/** The bar at the bottom. It runs right to left, the way he rides. */
export function Timeline({ content, stop, riding, onGo, onMap, onToggle, fillRef, playRef }: Props) {
  const mark = useMark();
  const { ui, stops } = content;
  const career = careerStops(content);
  return (
    <div className="bar">
      <button className="map" onClick={onMap} aria-label={ui.map}>
        <span className="long" {...mark('ui.map')}>
          {ui.map}
        </span>
        <span className="short" {...mark('ui.mapShort')}>
          {ui.mapShort}
        </span>
      </button>
      <div className="track">
        <div className="fill" ref={fillRef} />
        {career.map((index, k) => {
          const label = stopLabel(stops[index]!);
          // On phones only the current label shows. Near an end it shifts inward to stay on the screen.
          const nudge = k < 2 ? '-16px' : k > career.length - 3 ? '16px' : '0px';
          return (
            <button
              key={stops[index]!.id}
              className={index <= stop ? 'past' : undefined}
              aria-current={index === stop ? 'step' : undefined}
              aria-label={fillIn(ui.rideTo, label)}
              style={{ '--nudge': nudge } as CSSProperties}
              onClick={() => onGo(index)}
              {...mark(`stops.${index}.timelineLabel`)}
            >
              <span>{label}</span>
            </button>
          );
        })}
      </div>
      <button className="go" ref={playRef} onClick={onToggle} {...mark(riding ? 'ui.pause' : 'ui.play')}>
        {riding ? ui.pause : ui.play}
      </button>
    </div>
  );
}
