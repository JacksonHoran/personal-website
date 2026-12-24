'use client';

import { useEffect, useEffectEvent, useState, type RefObject } from 'react';
import type { SiteContent } from '@/content/schema';
import type { Ride } from '@/scene/ride';
import { useMark } from './edit-context';

/** What a visitor can do with the whole planet, in the order they hear about it. */
const STEPS = ['hintSpin', 'hintTap'] as const;
type Step = (typeof STEPS)[number];

/** How long the page is left alone before each hint, and how long the hint waits to be followed. */
const PAUSE_MS: Record<Step, number> = { hintSpin: 1600, hintTap: 700 };
const LINGER_MS = 7000;
const SHOW_OFF_MS = 2300;

/** Keeps track of what the visitor has found out already. Whoever turns the planet needs no hint about it. */
export function useHints() {
  const [step, setStep] = useState(0);
  const [turning, setTurning] = useState(false);
  return {
    step,
    turning,
    next: () => setStep(step + 1),
    onTurning(now: boolean) {
      setTurning(now);
      if (now) setStep((s) => Math.max(s, 1));
    },
    onTap: () => setStep(STEPS.length),
  };
}

interface Props {
  ui: SiteContent['ui'];
  ride: RefObject<Ride | null>;
  hints: ReturnType<typeof useHints>;
  /** The whole planet is in view and nothing covers it. */
  active: boolean;
}

/** A small note by the planet. It comes up for a moment, and the planet itself shows what it means. */
export function Hint({ ui, ride, hints, active }: Props) {
  const mark = useMark();
  const { step, turning } = hints;
  const next = useEffectEvent(hints.next);
  const [shown, setShown] = useState(false);
  const [ripple, setRipple] = useState<{ x: number; y: number; id: number } | null>(null);
  const now = STEPS[step];
  const waiting = active && !turning && now !== undefined;

  useEffect(() => {
    if (!waiting) return;
    let showing: ReturnType<typeof setInterval>;
    const showOff = () => {
      const at = ride.current?.showOff();
      if (at) setRipple({ ...at, id: performance.now() });
    };
    const start = setTimeout(() => {
      setShown(true);
      if (now === 'hintSpin') return ride.current?.sway();
      showOff();
      showing = setInterval(showOff, SHOW_OFF_MS);
    }, PAUSE_MS[now]);
    const end = setTimeout(() => {
      setShown(false);
      next();
    }, PAUSE_MS[now] + LINGER_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
      clearInterval(showing);
      setShown(false);
      setRipple(null);
    };
  }, [waiting, now, ride]);

  return (
    <div className="hints" aria-hidden="true">
      {ripple && <i key={ripple.id} className="ripple" style={{ left: ripple.x, top: ripple.y }} />}
      <div className="notes">
        {STEPS.map((key) => (
          <p key={key} className={`hint ${key} ${shown && key === now ? '' : 'out'}`} {...mark(`ui.${key}`)}>
            <svg viewBox="0 0 24 24">
              <path d="M8.6 13.4V4.2a1.8 1.8 0 0 1 3.6 0v6.2l5 1a3 3 0 0 1 2.4 3.4l-.6 3.9a3.6 3.6 0 0 1-3.6 3.1h-3.6a4 4 0 0 1-3-1.4l-4.3-5a1.75 1.75 0 0 1 2.5-2.4Z" />
            </svg>
            {ui[key]}
          </p>
        ))}
      </div>
    </div>
  );
}
