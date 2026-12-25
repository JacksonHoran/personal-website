'use client';

import { useEffect, type RefObject } from 'react';
import type { Ride } from '@/scene/ride';

/** Wheel events closer together than this are one turn of the wheel, or one swipe on a trackpad. */
const WHEEL_PAUSE_MS = 200;
/** Movement up to this many pixels is a click, a tap, or a finger resting on the mouse. */
export const STEADY = { mouse: 6, touch: 10, wheel: 4 };
/** How much a pinch on a trackpad zooms for each unit it sends. A mouse sends far more of them at once. */
const PINCH = { speed: 0.012, most: 40 };

/** Safari on a Mac sends these for a pinch on the trackpad. No other browser knows them. */
type GestureEvent = MouseEvent & { scale: number; rotation: number };

/**
 * Passes the wheel, the mouse and fingers on to the ride. A swipe may start on anything that lies over the
 * scene, because on a phone the card is right under the thumb. The styles tell the browser to leave swipes
 * alone. Two fingers zoom the planet while it is in view, and down on the road they enlarge the words.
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
    /** The finger came down to stop the planet, so it is not a tap as well. */
    let stopping = false;
    /** Every finger on the glass, and what two of them looked like when they last moved. */
    const fingers = new Map<number, { x: number; y: number }>();
    let pair: ReturnType<typeof between> | null = null;

    const startPinch = (time: number) => {
      const [a, b] = [...fingers.values()];
      if (!a || !b) return;
      if (hand?.moving) ride.current?.letGo(time);
      hand = null;
      swiped = true;
      pair = between(a, b);
      ride.current?.grab(pair.x, pair.y, time);
    };
    /** The finger that stays may go on turning the planet, once it moves far enough to mean it. */
    const endPinch = (time: number) => {
      pair = null;
      ride.current?.letGo(time);
      ride.current?.press();
      const [left] = fingers;
      if (left) hand = { id: left[0], ...left[1], card: null, moving: false };
    };
    const lift = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return;
      if (fingers.size < 2 || !ride.current?.onPlanet) return endPinch(e.timeStamp);
      // Of three fingers two are left, and they need not be the ones that held the planet until now.
      startPinch(e.timeStamp);
    };
    /** On a page that was made larger, one finger moves the page. Only the scene itself still follows it. */
    const enlarged = () => (window.visualViewport?.scale ?? 1) > 1.01;

    const onDown = (e: PointerEvent) => {
      spent = true;
      if (e.pointerType === 'touch') {
        // A finger that left without a word must not count as one of two.
        if (e.isPrimary) fingers.clear();
        if (!(e.target as Element).closest('dialog'))
          fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (fingers.size === 2 && ride.current?.onPlanet) return startPinch(e.timeStamp);
      }
      // On the road, fingers that join the first one are for enlarging the words, or are there by accident.
      if (!e.isPrimary) return;
      if (pair || hand?.moving) ride.current?.letGo(e.timeStamp);
      pair = hand = null;
      swiped = false;
      const target = e.target as Element;
      // The timeline reads its own slides (see use-slider.ts), and the globe in the corner is only ever pressed.
      if (e.button !== 0 || target.closest('dialog, .track, .home')) return;
      // With a mouse, people select words on the card.
      const mouse = e.pointerType === 'mouse';
      if ((mouse || enlarged()) && target !== canvas) return;
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY, card: target.closest('.card'), moving: false };
      stopping = ride.current?.press() ?? false;
    };
    const onMove = (e: PointerEvent) => {
      const { clientX: x, clientY: y, timeStamp } = e;
      if (e.pointerType === 'mouse' && e.target === canvas) ride.current?.look(x);
      const finger = fingers.get(e.pointerId);
      if (finger) Object.assign(finger, { x, y });
      if (pair) {
        const [a, b] = [...fingers.values()];
        if (!finger || !a || !b) return;
        const now = between(a, b);
        ride.current?.pinch(now.x, now.y, now.apart / pair.apart, turnOf(pair.angle, now.angle), timeStamp);
        pair = now;
        return;
      }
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
      if (pair) return lift(e);
      fingers.delete(e.pointerId);
      if (hand?.id !== e.pointerId) return;
      if (hand.moving) ride.current?.letGo(e.timeStamp);
      else if (e.target === canvas && !swiped && !stopping) ride.current?.tap(e.clientX, e.clientY);
      hand = null;
    };
    const onCancel = (e: PointerEvent) => {
      if (pair) return lift(e);
      fingers.delete(e.pointerId);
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
    /** Someone pressed something since the wheel began to turn. What still comes from it moves nothing. */
    let spent = false;
    let sum = 0;
    let started = false;
    let inCard = false;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as Element;
      if (target.closest('dialog')) return;
      // A pinch on a trackpad arrives as a wheel with Ctrl held down. It zooms the planet, and on the road it
      // makes the page larger.
      if (e.ctrlKey) {
        if (!ride.current?.onPlanet) return;
        e.preventDefault();
        if (e.timeStamp - last > WHEEL_PAUSE_MS) spent = false;
        last = e.timeStamp;
        if (spent) return;
        const amount = Math.max(-PINCH.most, Math.min(PINCH.most, e.deltaY));
        if (!gesture) ride.current.zoomBy(Math.exp(-amount * PINCH.speed), { x: e.clientX, y: e.clientY });
        return;
      }
      const { deltaX, deltaY, timeStamp } = e;
      if (timeStamp - last > WHEEL_PAUSE_MS) {
        sum = 0;
        started = spent = false;
        // A turn that starts in a tall card stays there, so he does not ride off when the card reaches its end.
        inCard = Math.abs(deltaY) >= Math.abs(deltaX) && canScroll(target.closest('.card'), deltaY);
      }
      last = timeStamp;
      if (inCard) return;
      // Also stops the browser from going back a page on a sideways swipe.
      e.preventDefault();
      if (spent) return;
      sum += Math.abs(deltaX) + Math.abs(deltaY);
      if (sum < STEADY.wheel) return;
      ride.current?.scroll(deltaX, deltaY, !started);
      started = true;
    };

    let gesture: { scale: number; rotation: number } | null = null;
    const onGesture = (event: Event) => {
      const e = event as GestureEvent;
      // The ride may have started in the middle of a pinch. Nobody holds the planet from then on.
      if (gesture && !ride.current?.onPlanet) {
        gesture = null;
        ride.current?.letGo(e.timeStamp);
      }
      // Fingers on glass send these as well, and those are followed above.
      if (fingers.size || !ride.current?.onPlanet || (e.target as Element).closest('dialog')) return;
      e.preventDefault();
      const { clientX: x, clientY: y, scale, rotation, timeStamp } = e;
      if (e.type === 'gesturestart') {
        ride.current.grab(x, y, timeStamp);
      } else if (gesture) {
        const twist = ((rotation - gesture.rotation) * Math.PI) / 180;
        ride.current.pinch(x, y, scale / gesture.scale, twist, timeStamp);
      }
      gesture = { scale, rotation };
      if (e.type !== 'gestureend') return;
      gesture = null;
      ride.current.letGo(timeStamp);
      ride.current.press();
    };

    el.addEventListener('pointerdown', onDown, { signal });
    el.addEventListener('pointermove', onMove, { signal });
    el.addEventListener('pointerup', onUp, { signal });
    el.addEventListener('pointercancel', onCancel, { signal });
    el.addEventListener('click', onClick, { signal, capture: true });
    // React listens for wheel events passively, and a passive listener cannot stop the page from moving.
    el.addEventListener('wheel', onWheel, { signal, passive: false });
    for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
      el.addEventListener(type, onGesture, { signal, passive: false });

    // Only a card with more to show keeps upright swipes for itself. The browser has to know before a swipe
    // starts.
    const card = el.querySelector<HTMLElement>('.card');
    const watching = new ResizeObserver(() => card?.toggleAttribute('data-tall', isTall(card)));
    if (card) watching.observe(card);
    // The styles let go of single fingers as well, as long as the page is enlarged.
    const measure = () => el.toggleAttribute('data-enlarged', enlarged());
    window.visualViewport?.addEventListener('resize', measure, { signal });
    measure();
    return () => {
      leaving.abort();
      watching.disconnect();
    };
  }, [root, ride, ready]);
}

/** Two fingers as one thing, with the spot between them, how far apart they are, and which way they point. */
function between(a: { x: number; y: number }, b: { x: number; y: number }) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    // Fingers have a width. Closer than this, one pixel would make a huge difference.
    apart: Math.max(24, Math.hypot(dx, dy)),
    angle: Math.atan2(dy, dx),
  };
}

/** The short way round from one angle to another. */
const turnOf = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Browsers round these numbers, so the end may be a pixel away.
const isTall = (el: Element | null) => !!el && el.scrollHeight > el.clientHeight + 1;

/** Whether there is more to see in the direction of the wheel. */
function canScroll(el: Element | null, deltaY: number) {
  if (!el || !deltaY) return false;
  return deltaY < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1;
}
