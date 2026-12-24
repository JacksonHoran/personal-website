'use client';

import { useEffect, type RefObject } from 'react';
import type { Ride } from '@/scene/ride';

/** Wheel events closer together than this are one turn of the wheel, or one swipe on a trackpad. */
const WHEEL_PAUSE_MS = 200;
/** Movement up to this many pixels is a click, a tap, or a finger resting on the mouse. */
const STEADY = { mouse: 6, touch: 10, wheel: 4 };

/**
 * Passes the wheel, the mouse and fingers on to the ride. A swipe may start on anything that lies over the
 * scene, because on a phone the card is right under the thumb. The styles tell the browser to leave swipes
 * alone, and to keep zooming with two fingers.
 */
export function useHands(root: RefObject<HTMLElement | null>, ride: RefObject<Ride | null>, ready: boolean) {
  useEffect(() => {
    const el = root.current;
    const canvas = el?.querySelector('canvas');
    if (!ready || !el || !canvas) return;
    const leaving = new AbortController();
    const { signal } = leaving;
    let hand: { id: number; x: number; y: number; card: Element | null; moving: boolean } | null = null;
    let swiped = false;

    const onDown = (e: PointerEvent) => {
      // Fingers that join the first one are for zooming, or are there by accident.
      if (!e.isPrimary) return;
      if (hand?.moving) ride.current?.letGo(e.timeStamp);
      hand = null;
      swiped = false;
      const target = e.target as Element;
      if (e.button !== 0 || target.closest('dialog')) return;
      // With a mouse, people select words on the card.
      const mouse = e.pointerType === 'mouse';
      if (mouse && target !== canvas) return;
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY, card: target.closest('.card'), moving: false };
      ride.current?.press();
    };
    const onMove = (e: PointerEvent) => {
      const { clientX: x, clientY: y, timeStamp } = e;
      if (e.pointerType === 'mouse' && e.target === canvas) ride.current?.look(x);
      if (hand?.id !== e.pointerId) return;
      if (hand.moving) return ride.current?.pull(x, y, timeStamp);
      // The button came up outside the window, where nobody could tell.
      if (!e.buttons) {
        hand = null;
        return;
      }
      const [dx, dy] = [Math.abs(x - hand.x), Math.abs(y - hand.y)];
      if (Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? STEADY.mouse : STEADY.touch)) return;
      // The browser scrolls a tall card by itself.
      if (dy > dx && isTall(hand.card)) {
        hand = null;
        return;
      }
      hand.moving = swiped = true;
      // The card may change under the finger, and the swipe has to go on.
      canvas.setPointerCapture(e.pointerId);
      ride.current?.grab(x, y, timeStamp);
    };
    const onUp = (e: PointerEvent) => {
      if (hand?.id !== e.pointerId) return;
      if (hand.moving) ride.current?.letGo(e.timeStamp);
      else if (e.target === canvas) ride.current?.tap(e.clientX, e.clientY);
      hand = null;
    };
    const onCancel = (e: PointerEvent) => {
      if (hand?.id !== e.pointerId) return;
      ride.current?.letGo(e.timeStamp);
      hand = null;
    };
    // A swipe that starts and ends on the same button does not press it. The keyboard still can.
    const onClick = (e: MouseEvent) => {
      if (!swiped || !e.detail || e.target === canvas) return;
      e.preventDefault();
      e.stopPropagation();
    };

    let last = -Infinity;
    let sum = 0;
    let started = false;
    let inCard = false;
    const onWheel = (e: WheelEvent) => {
      // A pinch on a trackpad arrives as a wheel with Ctrl held down. Both are for making the page larger.
      if (e.ctrlKey) return;
      const target = e.target as Element;
      if (target.closest('dialog')) return;
      const { deltaX, deltaY, timeStamp } = e;
      if (timeStamp - last > WHEEL_PAUSE_MS) {
        sum = 0;
        started = false;
        // A turn that starts in a tall card stays there, so he does not ride off when the card reaches its end.
        inCard = Math.abs(deltaY) >= Math.abs(deltaX) && canScroll(target.closest('.card'), deltaY);
      }
      last = timeStamp;
      if (inCard) return;
      // Also stops the browser from going back a page on a sideways swipe.
      e.preventDefault();
      sum += Math.abs(deltaX) + Math.abs(deltaY);
      if (sum < STEADY.wheel) return;
      ride.current?.scroll(deltaX, deltaY, !started);
      started = true;
    };

    el.addEventListener('pointerdown', onDown, { signal });
    el.addEventListener('pointermove', onMove, { signal });
    el.addEventListener('pointerup', onUp, { signal });
    el.addEventListener('pointercancel', onCancel, { signal });
    el.addEventListener('click', onClick, { signal, capture: true });
    // React listens for wheel events passively, and a passive listener cannot stop the page from moving.
    el.addEventListener('wheel', onWheel, { signal, passive: false });

    // Only a card with more to show keeps upright swipes for itself. The browser has to know before a swipe
    // starts.
    const card = el.querySelector<HTMLElement>('.card');
    const watching = new ResizeObserver(() => card?.toggleAttribute('data-tall', isTall(card)));
    if (card) watching.observe(card);
    return () => {
      leaving.abort();
      watching.disconnect();
    };
  }, [root, ride, ready]);
}

// Browsers round these numbers, so the end may be a pixel away.
const isTall = (el: Element | null) => !!el && el.scrollHeight > el.clientHeight + 1;

/** Whether there is more to see in the direction of the wheel. */
function canScroll(el: Element | null, deltaY: number) {
  if (!el || !deltaY) return false;
  return deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
}
