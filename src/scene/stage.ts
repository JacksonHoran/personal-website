import * as THREE from 'three';
import type { SceneText, SignKey } from '@/content/schema';
import { isPainted } from './kit';
import { GAP, R, SHIFT, place } from './planet';
import { Sign, type Brush, type Fonts } from './signs';

export type Tick = (dt: number, t: number) => void;

export interface Pickable {
  object: THREE.Object3D;
  hit: () => void;
  /** The stretch of road this belongs to, so a click on the whole planet can ride there. */
  stretch?: number;
}

/** An area kept free of trees, in road units: along the road from a to b, and beside it from c to d. */
export type Clearing = readonly [a: number, b: number, c: number, d: number];

/** Things that can be skipped while they are on the far side of the planet. */
interface Chunk {
  angle: number;
  /** How far past the top it stays visible, as a cosine. Tall things show over the horizon for longer. */
  horizon: number;
  objects: THREE.Object3D[];
}

/** A place away from the road. The ride never sees it, so it is drawn only from space, on the near side. */
interface Region {
  toward: THREE.Vector3;
  /** How far behind the edge of the planet it still shows, as a cosine. */
  horizon: number;
  object: THREE.Object3D;
  /** Not drawn yet. The first time takes longest, so it happens at once and not in the middle of a swipe. */
  fresh: boolean;
}

/** Something on its way up from the ground. */
interface Sprout {
  object: THREE.Object3D;
  /** Its size when it is done, and the part of that it starts with. */
  full: THREE.Vector3;
  from: number;
  /** From 0 to 1. */
  grown: number;
}
const GROW_SECONDS = 0.55;
/** Goes a little past the end and comes back. */
const settle = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Everything the landmarks share: the world they stand in, what moves, and what can be clicked. */
export class Stage {
  readonly world = new THREE.Group();
  /** Turns more slowly than the planet, which makes the clouds feel far away. */
  readonly clouds = new THREE.Group();
  readonly ticks: Tick[] = [];
  readonly picks: Pickable[] = [];
  readonly clearings: Clearing[] = [];
  /** Things away from the road that do something when they are tapped. */
  readonly tricks: { object: THREE.Object3D; hit: () => void }[] = [];
  private readonly outlines: THREE.Object3D[] = [];
  private outlined = true;
  private readonly chunks: Chunk[] = [];
  private readonly regions: Region[] = [];
  private readonly signs: Sign[] = [];
  private readonly sprouts: Sprout[] = [];
  /** The planet is on show while it is being built, so whatever is new grows out of the ground. */
  opening = false;
  private night = 0;
  /** True while the plane is flying its loop. */
  looping = false;

  constructor(
    private text: SceneText,
    private readonly fonts: Fonts,
    /** The visitor asked for less motion, so nothing in the background moves. */
    readonly calm: boolean,
  ) {}

  sign<const T extends readonly string[]>(
    w: number,
    h: number,
    field: string,
    read: (text: SceneText) => T,
    draw: (brush: Brush, words: T) => void,
  ) {
    const sign = new Sign(w, h, field, read, draw, this.fonts);
    sign.update(this.text);
    this.signs.push(sign as unknown as Sign);
    this.dim(sign as unknown as Sign);
    return sign.mesh;
  }

  /** A sign that shows a single line. */
  label(w: number, h: number, key: SignKey, draw: (brush: Brush, words: readonly [string]) => void) {
    return this.sign(w, h, `signs.${key}`, (t) => [t.signs[key]] as const, draw);
  }

  setText(text: SceneText) {
    this.text = text;
    for (const s of this.signs) s.update(text);
  }

  /** Signs have lamps of their own, so they stay easy to read. They only get a little softer. */
  setNight(night: number) {
    this.night = night;
    for (const s of this.signs) this.dim(s);
  }

  private dim({ mesh }: Sign) {
    const { night } = this;
    mesh.material.color.setRGB(1 - night * 0.2, 1 - night * 0.19, 1 - night * 0.12);
  }

  /**
   * Lets something new grow instead of being there all at once. What is centered on the planet itself, such as
   * the trees, starts at a size that only just hides it under the ground.
   */
  grow(object: THREE.Object3D, from = 0.01) {
    if (!this.opening || this.calm) return;
    this.sprouts.push({ object, full: object.scale.clone(), from, grown: 0 });
    object.scale.multiplyScalar(from);
  }

  /** Whatever is new grows a little. Without a time it is all grown up at once. */
  growUp(dt = Infinity) {
    for (const sprout of this.sprouts) {
      const { object, full, from } = sprout;
      sprout.grown = Math.min(1, sprout.grown + dt / GROW_SECONDS);
      object.scale.copy(full).multiplyScalar(from + (1 - from) * settle(sprout.grown));
    }
    const left = this.sprouts.filter((s) => s.grown < 1);
    this.sprouts.splice(0, this.sprouts.length, ...left);
  }

  addChunk(angle: number, horizon: number, ...objects: THREE.Object3D[]) {
    this.chunks.push({ angle, horizon, objects });
  }

  /** The radius is how far it reaches along the ground, and the height is that of its tallest thing. */
  addRegion(object: THREE.Object3D, toward: THREE.Vector3, radius: number, height: number) {
    const horizon = -Math.sin(radius / R + Math.acos(R / (R + height)));
    this.regions.push({ toward, horizon, object, fresh: true });
  }

  /**
   * Shows only what can be seen when the planet is turned this far. From space that is all of the road, and
   * the places away from it that face the viewer.
   */
  showNearSide(turn: number, viewer: THREE.Vector3 | null) {
    for (const c of this.chunks) {
      const visible = !!viewer || Math.cos(c.angle + turn) > c.horizon;
      for (const o of c.objects) o.visible = visible;
    }
    for (const r of this.regions) {
      r.object.visible = !!viewer && (r.fresh || r.toward.dot(viewer) > r.horizon);
      if (viewer) r.fresh = false;
    }
  }

  /** An outline that slower phones do without. */
  addOutline(outline: THREE.Object3D) {
    this.outlines.push(outline);
    this.showOutline(outline);
  }

  showOutlines(outlined: boolean) {
    this.outlined = outlined;
    for (const o of this.outlines) this.showOutline(o);
  }

  private showOutline(outline: THREE.Object3D) {
    // Moving outlines to an empty layer hides them without touching the far-side skipping.
    outline.layers.set(this.outlined ? 0 : 31);
  }

  /** Makes an object bounce when it is clicked, and perhaps do something more. */
  springy(object: THREE.Object3D, onHit?: () => void, stretch?: number) {
    const spring = new THREE.Group().add(object);
    let bounce = 0;
    const hit = () => {
      bounce = 1;
      onHit?.();
    };
    object.traverse((o) => {
      if (isPainted(o)) this.picks.push({ object: o, hit, stretch });
    });
    if (onHit && stretch === undefined) this.tricks.push({ object: spring, hit });
    this.ticks.push((dt) => {
      if (bounce <= 0) return;
      bounce = Math.max(0, bounce - dt * 1.7);
      const k = Math.sin(bounce * 13) * bounce * 0.1;
      spring.scale.set(1 - k, 1 + k, 1 - k);
    });
    return spring;
  }

  /** The place at one stretch of the road. Landmarks are positioned relative to its center. */
  spot(stretch: number) {
    return new Spot(this, stretch);
  }
}

export class Spot {
  /** The center of this place along the road. */
  readonly at: number;

  constructor(
    readonly stage: Stage,
    private readonly stretch: number,
  ) {
    this.at = stretch * GAP + SHIFT;
  }

  /** Stands an object here. It bounces when clicked, and may do something more. */
  put(object: THREE.Object3D, du: number, v: number, h = 0, onHit?: () => void) {
    const { stage } = this;
    const anchor = new THREE.Group().add(stage.springy(object, onHit, this.stretch));
    place(anchor, this.at + du, v, h);
    stage.world.add(anchor);
    stage.addChunk((this.at + du) / R, 0.45, anchor);
    stage.grow(anchor);
    return anchor;
  }

  /** Keeps trees out of an area around this place. */
  keep(a: number, b: number, c: number, d: number) {
    this.stage.clearings.push([this.at + a, this.at + b, c, d]);
  }
}
