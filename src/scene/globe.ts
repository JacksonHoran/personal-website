import * as THREE from 'three';
import { Trail } from './hands';
import { TAU, smooth, vec } from './math';
import { R } from './planet';

/** Beyond this part of the radius a grip slides toward the rim. On the bare sphere it would jump there. */
const EDGE = 0.9;
const EDGE_DEPTH = Math.sqrt(1 - EDGE ** 2);
const FASTEST = 6;
/** How quickly a push wears off, how quickly scrolling is caught up with, and how quickly it stands up again. */
const FRICTION = 1.9;
const GLIDE = 12;
const RIGHTING = 2.6;
/** The little turn that shows it can be turned, in radians, and how long that takes. */
const SWAY = vec(0.09, 0.34, 0);
const SWAY_SECONDS = 2.4;
/** Slower than this, in turns of one radian per second, nobody sees it move. */
const STILL = 0.12;

/**
 * The planet as something to hold. The spot under the finger stays under the finger, so a swipe across the
 * middle rolls the planet that way, and a swipe round the edge or in the sky beside it turns it like a dial.
 */
export class Globe {
  /** Everything that turns with the planet. */
  readonly object = new THREE.Group();
  /** The spot being held, as a direction from the center. */
  private grip: THREE.Vector3 | null = null;
  private trail: Trail | null = null;
  /** The axis to turn around. Its length is the speed, in radians per second. */
  private readonly push = vec();
  /** Turns asked for by the wheel and not made yet. */
  private readonly owed = vec();

  /** What is left of the sway, from 1 to 0. */
  private sway = 0;

  constructor(private readonly calm: boolean) {}

  get held() {
    return this.grip !== null;
  }

  /** Whether the visitor's last move is still being carried out. */
  get turning() {
    return this.held || this.push.length() > STILL || this.owed.length() > STILL / GLIDE;
  }

  /** How far it is from standing upright, in radians. */
  get tilt() {
    return this.object.quaternion.angleTo(UPRIGHT);
  }

  /** Stops it under a finger. */
  stop() {
    this.sway = 0;
    this.push.set(0, 0, 0);
    this.owed.set(0, 0, 0);
  }

  /** Takes hold of the spot under a finger. */
  grab(ray: THREE.Ray, time: number) {
    this.stop();
    this.trail = new Trail(time);
    this.grip = gripAt(ray);
  }

  /** Follows the finger. Two fingers can also twist it, in radians clockwise. */
  pull(ray: THREE.Ray, time: number, twist = 0) {
    if (!this.grip || !this.trail) return;
    if (twist) {
      const viewer = ray.origin.clone().normalize();
      this.turn(spare.copy(viewer).multiplyScalar(-twist));
      this.grip.applyAxisAngle(viewer, -twist);
    }
    const spot = gripAt(ray);
    this.trail.add(this.bring(this.grip, spot), time);
    this.grip = spot;
  }

  /** Lets it roll on as fast as the hand was going. */
  letGo(time: number) {
    if (this.trail && !this.calm) this.push.copy(this.trail.speed(time)).clampLength(0, FASTEST);
    this.grip = this.trail = null;
  }

  /** Turns it the short way, until one direction from the center points where another did. Returns that turn. */
  bring(from: THREE.Vector3, to: THREE.Vector3) {
    const turn = from.clone().cross(to).setLength(from.angleTo(to));
    this.turn(turn);
    return turn;
  }

  /** Turns a little and comes back, to show that it can be turned. */
  beckon() {
    if (!this.calm && !this.turning) this.sway = 1;
  }

  /** Rolls the side facing the viewer by a distance, in planet radii to the right and down. */
  roll(right: number, down: number) {
    this.sway = 0;
    this.push.set(0, 0, 0);
    this.owed.x += down;
    this.owed.y += right;
  }

  /** Puts it upright at once. */
  reset() {
    this.stop();
    this.grip = this.trail = null;
    this.object.quaternion.identity();
  }

  /** Upright, the road runs over the top, which is where the ride needs it. */
  update(dt: number, upright: boolean) {
    if (upright) {
      if (this.calm) return this.reset();
      this.stop();
      this.grip = this.trail = null;
      this.object.quaternion.slerp(UPRIGHT, 1 - Math.exp(-dt * RIGHTING));
      return;
    }
    if (this.sway) {
      const before = swayed(this.sway);
      this.sway = Math.max(0, this.sway - dt / SWAY_SECONDS);
      this.turn(spare.copy(SWAY).multiplyScalar(swayed(this.sway) - before));
    }
    const step = spare.copy(this.owed).multiplyScalar(this.calm ? 1 : 1 - Math.exp(-dt * GLIDE));
    this.owed.sub(step);
    this.turn(step.addScaledVector(this.push, dt));
    this.push.multiplyScalar(Math.exp(-dt * FRICTION));
  }

  /** Turns around an axis, as far as the axis is long. */
  private turn(by: THREE.Vector3) {
    const angle = by.length();
    if (angle < 1e-6) return;
    const { quaternion } = this.object;
    quaternion.premultiply(turned.setFromAxisAngle(axis.copy(by).divideScalar(angle), angle)).normalize();
  }
}

/** The spot on the planet under a ray from the camera. Beside the planet it is the nearest part of the rim. */
export function gripAt(ray: THREE.Ray) {
  const spot = ray.closestPointToPoint(CENTER, vec()).divideScalar(R);
  const out = spot.length();
  const depth = out < EDGE ? Math.sqrt(1 - out ** 2) : Math.max(0, (1 - EDGE * out) / EDGE_DEPTH);
  spot.addScaledVector(ray.direction, -depth);
  // Beside the planet the finger turns a dial that faces the viewer. Any lean would make the planet wobble.
  const viewer = axis.copy(ray.origin).normalize();
  const beside = smooth(EDGE, 1 / EDGE, out);
  return spot.addScaledVector(viewer, -beside * spot.dot(viewer)).normalize();
}

/** Out and back again, starting and ending gently. */
const swayed = (left: number) => (1 - Math.cos(left * TAU)) / 2;

const CENTER = vec();
const UPRIGHT = new THREE.Quaternion();
// Scratch objects, reused every frame.
const turned = new THREE.Quaternion();
const axis = vec();
const spare = vec();
