'use client';

import { useEffect, type RefObject } from 'react';
import type { Ride } from '@/scene/ride';

/**
 * Tells the ride which part of the page is free for the whole planet. The styles decide where that is, and
 * leave an empty box there.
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
      const { x, y, width, height } = el.getBoundingClientRect();
      if (width && height) ride.current?.setPlanetFrame({ x, y, width, height });
    };
    // Longer words can move the box without changing its size, so its neighbors are watched too.
    const watching = new ResizeObserver(measure);
    for (const part of [el.parentElement!, ...el.parentElement!.children]) watching.observe(part);
    return () => watching.disconnect();
  }, [box, ride, ready]);
}
