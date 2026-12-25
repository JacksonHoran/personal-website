'use client';

import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { STEADY } from './use-hands';

interface Slider {
  /** Where the finger is on the line, from 0 at its right end to 1 at its left end. Null once it lets go. */
  onSlide(at: number | null): void;
  /** A click on the bare line, in between the dots. */
  onPick(at: number): void;
}

/**
 * Lets a finger or the mouse slide along the timeline. The dots stay ordinary buttons, so a tap on one of
 * them and the keyboard work as before. Only a real slide takes over, and then no dot counts as pressed.
 */
export function useSlider({ onSlide, onPick }: Slider) {
  const hold = useRef<{ id: number; x: number; sliding: boolean } | null>(null);
  const slid = useRef(false);

  const placeOf = (e: MouseEvent<HTMLElement>) => {
    const { right, width } = e.currentTarget.getBoundingClientRect();
    return Math.min(1, Math.max(0, (right - e.clientX) / Math.max(1, width)));
  };
  const letGo = (e: PointerEvent) => {
    if (hold.current?.id !== e.pointerId) return;
    if (hold.current.sliding) onSlide(null);
    hold.current = null;
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return;
      slid.current = false;
      hold.current = { id: e.pointerId, x: e.clientX, sliding: false };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const held = hold.current;
      if (held?.id !== e.pointerId) return;
      // The button came up outside the bar, where nobody could tell.
      if (!e.buttons) return letGo(e);
      if (!held.sliding) {
        if (Math.abs(e.clientX - held.x) < (e.pointerType === 'mouse' ? STEADY.mouse : STEADY.touch)) return;
        held.sliding = slid.current = true;
        // From here on the finger may leave the bar.
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      onSlide(placeOf(e));
    },
    onPointerUp: letGo,
    onPointerCancel: letGo,
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (!slid.current || !e.detail) return;
      e.preventDefault();
      e.stopPropagation();
    },
    onClick(e: MouseEvent<HTMLElement>) {
      if (e.target === e.currentTarget) onPick(placeOf(e));
    },
  };
}
