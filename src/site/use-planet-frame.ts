'use client';

import { useEffect, type RefObject } from 'react';
import type { Frame, Ride } from '@/scene/ride';

/** Where an element is on the page, or nothing while it takes no room. */
export function frameOf(el: HTMLElement | null): Frame | null {
  if (!el) return null;
  const { x, y, width, height } = el.getBoundingClientRect();
  return width && height ? { x, y, width, height } : null;
}

/**
 * Keeps telling the ride which part of the page is free for the whole planet. The styles decide where that is,
 * and leave an empty box there. The ride hears about it for the first time before it shows up (see use-ride.ts).
 */
export function usePlanetFrame(
  box: RefObject<HTMLElement | null>,
  ride: RefObject<Ride | null>,
  ready: boolean,
) {
  useEffect(() => {
    const el = box.current;
    if (!ready || !el) return;
    const measure = () => {
      const frame = frameOf(el);
      if (frame) ride.current?.setPlanetFrame(frame);
    };
    // Longer words can move the box without changing its size, so its neighbors are watched too.
    const watching = new ResizeObserver(measure);
    for (const part of [el.parentElement!, ...el.parentElement!.children]) watching.observe(part);
    return () => watching.disconnect();
  }, [box, ride, ready]);
}
