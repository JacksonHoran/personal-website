'use client';

import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react';
import type { SiteContent } from '@/content/schema';
import type { Paint, Ride, Zoom } from '@/scene/ride';
import { frameOf } from './use-planet-frame';

/** While it is growing, the planet is on show, and the landmarks on it are still being built. */
export type RideState = 'loading' | 'growing' | 'ready' | 'failed';

interface Options {
  canvas: RefObject<HTMLCanvasElement | null>;
  /** The empty box on the page that the whole planet has to fit into. */
  planet: RefObject<HTMLElement | null>;
  content: SiteContent;
  night: boolean;
  onPaint(paint: Paint): void;
  onSign?(field: string): void;
  onTurning(turning: boolean): void;
  onTap(): void;
}

const FONT_WAIT_MS = 2500;

/** The signs are painted with the page's own fonts, so those have to arrive first. */
async function loadFonts() {
  const css = getComputedStyle(document.documentElement);
  const fonts = {
    display: css.getPropertyValue('--font-display'),
    body: css.getPropertyValue('--font-body'),
  };
  const wanted = [`800 20px ${fonts.display}`, `600 20px ${fonts.body}`, `700 20px ${fonts.body}`];
  const late = new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS));
  await Promise.race([Promise.allSettled(wanted.map((f) => document.fonts.load(f))), late]);
  return fonts;
}

/**
 * The scene is large, so the page is drawn once before it starts. After that it works in short steps and has no
 * reason to wait for anything else.
 */
async function afterFirstView() {
  // A tab in the background is not drawn at all. Its planet can be ready by the time someone looks.
  if (document.hidden) return;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
}

/** Loads the 3D ride after the page is on screen, keeps its content current and cleans up after it. */
export function useRide({ canvas, planet, content, night, onPaint, onSign, onTurning, onTap }: Options) {
  const ride = useRef<Ride | null>(null);
  const [state, setState] = useState<RideState>('loading');
  const [stop, setStop] = useState<number | null>(null);
  const [riding, setRiding] = useState(false);
  const [fromSpace, setFromSpace] = useState(true);
  const [zoom, setZoom] = useState<Zoom>('whole');
  const [home, setHome] = useState(true);
  const paint = useEffectEvent(onPaint);
  const turning = useEffectEvent(onTurning);
  const tapped = useEffectEvent(onTap);
  const sign = useEffectEvent((field: string) => onSign?.(field));
  const current = useEffectEvent(() => ({ content, night }));

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;
    const leaving = new AbortController();
    let finished: Ride | null = null;
    const load = async () => {
      await afterFirstView();
      leaving.signal.throwIfAborted();
      const [{ Ride }, fonts] = await Promise.all([import('@/scene/ride'), loadFonts()]);
      leaving.signal.throwIfAborted();
      finished = await Ride.create({
        canvas: target,
        ...current(),
        fonts,
        calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        signal: leaving.signal,
        onStop: setStop,
        onAutoChange: setRiding,
        onView: setFromSpace,
        onTurning: (now) => turning(now),
        onTap: () => tapped(),
        onZoom: setZoom,
        onHome: setHome,
        onPaint: (p) => paint(p),
        onSign: (field) => sign(field),
        onFirstLook: (created) => {
          // The content or the time of day may have changed since it started.
          created.setContent(current().content);
          created.setNight(current().night);
          // Later would be too late. The planet would show up at the wrong size and then jump.
          const frame = frameOf(planet.current);
          if (frame) created.setPlanetFrame(frame);
          ride.current = created;
          Object.assign(window, { __ride: created });
          setState('growing');
        },
      });
      setState('ready');
    };
    load().catch((error: unknown) => {
      if (leaving.signal.aborted) return;
      ride.current = null;
      console.warn('The 3D ride could not start.', error);
      setState('failed');
    });
    return () => {
      leaving.abort();
      // One that is still being built cleans up after itself.
      finished?.dispose();
      ride.current = null;
    };
  }, [canvas, planet]);

  useEffect(() => ride.current?.setContent(content), [content]);
  useEffect(() => ride.current?.setNight(night), [night]);

  return { ride, state, stop, riding, fromSpace, zoom, home };
}
