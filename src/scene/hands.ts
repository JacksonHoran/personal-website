import * as THREE from 'three';
import { vec } from './math';

/** Only the last moments before letting go say how hard someone pushed. */
const RECENT_MS = 100;
/** A swipe changes from sideways to upright, or back, once it leans this far the other way. */
const LEAN = 1.6;

/**
 * Reads a swipe as one number: how far along the road it asks to go, in pixels. Right is forward, because
 * the scene follows the finger and he rides to the left. Up is forward too, as on any page.
 */
export class Swipe {
  private across = 0;
  private down = 0;
  private upright: boolean | null = null;

  read(dx: number, dy: number) {
    // Older movement fades, so a swipe may turn a corner. One stray pixel does not count as a corner.
    this.across = this.across * 0.8 + Math.abs(dx);
    this.down = this.down * 0.8 + Math.abs(dy);
    const { across, down } = this;
    if (this.upright === null) this.upright = down > across;
    else if (this.upright ? across > down * LEAN : down > across * LEAN) this.upright = !this.upright;
    return this.upright ? -dy : dx;
  }
}

/** Remembers the last moments of a movement, to tell how fast it was going when the hand let go. */
export class Trail {
  private readonly total = vec();
  private marks: { at: THREE.Vector3; time: number }[];

  constructor(time: number) {
    this.marks = [{ at: vec(), time }];
  }

  add(step: THREE.Vector3, time: number) {
    this.total.add(step);
    this.marks.push({ at: this.total.clone(), time });
    this.forget(time);
  }

  /** Per second. A hand that rested before letting go did not push. */
  speed(now: number) {
    this.forget(now);
    const [first] = this.marks;
    if (!first) return vec();
    // Events can share a time stamp, and nothing is infinitely fast.
    return this.total
      .clone()
      .sub(first.at)
      .multiplyScalar(1000 / Math.max(16, now - first.time));
  }

  private forget(now: number) {
    this.marks = this.marks.filter((m) => now - m.time <= RECENT_MS);
  }
}
