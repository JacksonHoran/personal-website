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

/** Everything the landmarks share: the world they stand in, what moves, and what can be clicked. */
export class Stage {
  readonly world = new THREE.Group();
  /** Turns more slowly than the planet, which makes the clouds feel far away. */
  readonly clouds = new THREE.Group();
  readonly ticks: Tick[] = [];
  readonly picks: Pickable[] = [];
  readonly clearings: Clearing[] = [];
  readonly outlines: THREE.Object3D[] = [];
  private readonly chunks: Chunk[] = [];
  private readonly signs: Sign[] = [];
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
    for (const s of this.signs)
      s.mesh.material.color.setRGB(1 - night * 0.2, 1 - night * 0.19, 1 - night * 0.12);
  }

  addChunk(angle: number, horizon: number, ...objects: THREE.Object3D[]) {
    this.chunks.push({ angle, horizon, objects });
  }

  /** Shows only what can be seen when the planet is turned this far, or everything from space. */
  showNearSide(turn: number, everything: boolean) {
    for (const c of this.chunks) {
      const visible = everything || Math.cos(c.angle + turn) > c.horizon;
      for (const o of c.objects) o.visible = visible;
    }
  }

  /** Shows a few things at a time, so the first drawing of everything is spread over many short steps. */
  *partByPart(draw: () => void) {
    const show = (chunks: Chunk[], visible: boolean) =>
      chunks.forEach((c) => c.objects.forEach((o) => (o.visible = visible)));
    show(this.chunks, false);
    for (let i = 0; i < this.chunks.length; i += 4) {
      const part = this.chunks.slice(i, i + 4);
      show(part, true);
      draw();
      show(part, false);
      yield;
    }
    show(this.chunks, true);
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
    const anchor = new THREE.Group();
    const spring = new THREE.Group();
    spring.add(object);
    anchor.add(spring);
    place(anchor, this.at + du, v, h);
    stage.world.add(anchor);
    stage.addChunk((this.at + du) / R, 0.45, anchor);
    let bounce = 0;
    const hit = () => {
      bounce = 1;
      onHit?.();
    };
    object.traverse((o) => {
      if (isPainted(o)) stage.picks.push({ object: o, hit, stretch: this.stretch });
    });
    stage.ticks.push((dt) => {
      if (bounce <= 0) return;
      bounce = Math.max(0, bounce - dt * 1.7);
      const k = Math.sin(bounce * 13) * bounce * 0.1;
      spring.scale.set(1 - k, 1 + k, 1 - k);
    });
    return anchor;
  }

  /** Keeps trees out of an area around this place. */
  keep(a: number, b: number, c: number, d: number) {
    this.stage.clearings.push([this.at + a, this.at + b, c, d]);
  }
}
