'use client';

import { useState, type CSSProperties, type Ref } from 'react';
import type { SiteContent } from '@/content/schema';
import { careerStops, fillIn, stopLabel } from '@/content/view';
import { useMark } from './edit-context';
import { useSlider } from './use-slider';

interface Props {
  content: SiteContent;
  stop: number;
  riding: boolean;
  onGo(stop: number): void;
  /** Someone slides along the line, from 0 at the first dot to 1 at the last. Null once they let go. */
  onSlide(at: number | null): void;
  onMap(): void;
  onToggle(): void;
  /** How far he is goes into --at on this element. */
  trackRef: Ref<HTMLDivElement>;
  playRef: Ref<HTMLButtonElement>;
}

/** The bar at the bottom. It runs right to left, the way he rides. */
export function Timeline({
  content,
  stop,
  riding,
  onGo,
  onSlide,
  onMap,
  onToggle,
  trackRef,
  playRef,
}: Props) {
  const mark = useMark();
  const { ui, stops } = content;
  const career = careerStops(content);
  const labels = career.map((index) => stopLabel(stops[index]!));
  /** The dot closest to the finger, which is where he ends up. */
  const [aim, setAim] = useState<number | null>(null);
  const closest = (at: number) => Math.round(at * (career.length - 1));
  const slider = useSlider({
    onSlide(at) {
      setAim(at === null ? null : closest(at));
      onSlide(at);
    },
    onPick: (at) => career.length && onGo(career[closest(at)]!),
  });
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
      <div className={`track ${aim === null ? '' : 'sliding'}`} ref={trackRef} {...slider}>
        <div className="fill" />
        {career.map((index, k) => {
          const label = labels[k]!;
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
        {/* The finger hides the labels, so the name of the stop comes up above it. */}
        <div className="knob" aria-hidden="true">
          {aim !== null && <span>{labels[aim]}</span>}
        </div>
      </div>
      <button className="go" ref={playRef} onClick={onToggle} {...mark(riding ? 'ui.pause' : 'ui.play')}>
        {riding ? ui.pause : ui.play}
      </button>
    </div>
  );
}
