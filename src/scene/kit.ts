import * as THREE from 'three';
import { INK, PAINT, beam } from './materials';
import { TAU, clamp, vec } from './math';

/** Shapes and the Kit that glues them into one painted, outlined mesh. */

export type Triple = readonly [number, number, number];
export type Point = readonly [number, number];
/** One color by day, and another that shines by itself at night. */
interface Lit {
  day: string;
  night: string;
}
type Paint = string | Lit | ((x: number, y: number, z: number) => THREE.Color);

export const WHITE = '#ffffff';
export const GLASS = '#9ed8ee';
export const lit = (day: string, night = day): Lit => ({ day, night });

/** The colors of a lamp behind a window. */
const WINDOWS = ['#ffd27a', '#ffe3a1', '#ffc163', '#ffecc4'];
/** Whether someone is home behind a window, and with which lamp. It is the same every night. */
export function windowPaint(glass: string, x: number, y: number, busy: number): Paint {
  const chance = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
  return chance < busy ? lit(glass, WINDOWS[Math.floor((chance / busy) * WINDOWS.length)]) : glass;
}

const attribute = (g: THREE.BufferGeometry, name: string) => g.attributes[name] as THREE.BufferAttribute;

/** A box with rounded edges. */
export function rb(w: number, h: number, d: number, r = 0.06) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const big = Math.max(w, h, d) > 1.15;
  const cuts = big ? 5 : 3;
  const g = new THREE.BoxGeometry(1, 1, 1, cuts, cuts, cuts);
  const p = attribute(g, 'position');
  const n = attribute(g, 'normal');
  const [hw, hh, hd] = [w / 2, h / 2, d / 2];
  const v = vec();
  const inner = vec();
  const out = vec();
  const slide = (u: number, k: number) => {
    const i = Math.round((u + 0.5) * cuts);
    return (big ? [-k, -k + r * 0.3, -k + r, k - r, k - r * 0.3, k] : [-k, -k + r, k - r, k])[i]!;
  };
  for (let i = 0; i < p.count; i++) {
    v.set(slide(p.getX(i), hw), slide(p.getY(i), hh), slide(p.getZ(i), hd));
    inner.set(clamp(v.x, -hw + r, hw - r), clamp(v.y, -hh + r, hh - r), clamp(v.z, -hd + r, hd - r));
    out.copy(v).sub(inner);
    if (out.lengthSq() < 1e-9) out.fromBufferAttribute(n, i);
    out.normalize();
    p.setXYZ(i, inner.x + out.x * r, inner.y + out.y * r, inner.z + out.z * r);
    n.setXYZ(i, out.x, out.y, out.z);
  }
  return g;
}

// Small parts get fewer sides.
const roundSides = (r: number) => (r < 0.1 ? 10 : r < 0.4 ? 18 : 26);
const ballSides = (r: number) => (r < 0.12 ? 12 : r < 0.3 ? 16 : 22);
const ballRings = (r: number) => (r < 0.12 ? 8 : r < 0.3 ? 11 : 15);

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (top: number, bottom: number, h: number, n = roundSides(Math.max(top, bottom))) =>
  new THREE.CylinderGeometry(top, bottom, h, n);
export const sph = (r: number, a = ballSides(r), b = ballRings(r)) => new THREE.SphereGeometry(r, a, b);
export const cone = (r: number, h: number, n = 24) => new THREE.ConeGeometry(r, h, n);
export const tor = (r: number, tube: number, arc = TAU, n = 40) =>
  new THREE.TorusGeometry(r, tube, 10, n, arc);
export const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
export const dome = (r: number) => new THREE.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2);
export const disc = (r: number, n = 32) => new THREE.CircleGeometry(r, n);

const toVector = ([x, y]: Point) => new THREE.Vector2(x, y);

/** A profile spun round an axis, always facing outward whichever way the profile was drawn. */
export function lathe(points: readonly Point[], n = 24, from = 0, sweep = TAU) {
  const g = new THREE.LatheGeometry(points.map(toVector), n, from, sweep);
  const p = attribute(g, 'position');
  const m = attribute(g, 'normal');
  let outward = 0;
  for (let i = 0; i < p.count; i++) outward += p.getX(i) * m.getX(i) + p.getZ(i) * m.getZ(i);
  if (outward < 0) {
    const x = g.index!.array;
    for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1]!, x[i]!];
    for (let i = 0; i < m.count; i++) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i));
  }
  return g;
}

/** A capsule standing on end. */
export function cap(r: number, l: number) {
  const profile: Point[] = [];
  for (const [from, y] of [
    [-Math.PI / 2, -l / 2],
    [0, l / 2],
  ] as const)
    for (let i = 0; i <= 6; i++) {
      const a = from + ((i / 6) * Math.PI) / 2;
      profile.push([Math.max(0.0005, Math.cos(a) * r), y + Math.sin(a) * r]);
    }
  return lathe(profile, r < 0.06 ? 10 : 16);
}

export function extrude(points: readonly Point[], depth: number) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(toVector)), { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** Turns the y axis to point from a to b. */
export function along(a: Triple, b: Triple, scale: Triple = [1, 1, 1]) {
  const from = vec(...a);
  const to = vec(...b);
  const d = to.clone().sub(from);
  const length = d.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return {
    length,
    matrix: new THREE.Matrix4().compose(from.add(to).multiplyScalar(0.5), turn, vec(...scale)),
  };
}

const UP = vec(0, 1, 0);
const pose = new THREE.Object3D();
/** Packs a position, rounded to 1/500, into one number so matching corners can be found quickly. */
const corner = (x: number, y: number, z: number) =>
  (((x * 500) | 0) + 32768) * 4294967296 + (((y * 500) | 0) + 32768) * 65536 + ((z * 500) | 0) + 32768;

export class Kit {
  readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly smoothNormal: number[] = [];
  private readonly color: number[] = [];
  private readonly glow: number[] = [];
  private shines = false;
  /** Triangles share their corners, which keeps the scene small enough for phones. */
  private readonly index: number[] = [];

  add(
    geo: THREE.BufferGeometry,
    color: Paint,
    at: Triple = [0, 0, 0],
    turn: Triple = [0, 0, 0],
    scale: number | Triple = 1,
  ) {
    pose.position.set(...at);
    pose.rotation.set(...turn);
    if (typeof scale === 'number') pose.scale.setScalar(scale);
    else pose.scale.set(...scale);
    pose.updateMatrix();
    return this.raw(geo, color, pose.matrix);
  }

  raw(geo: THREE.BufferGeometry, color: Paint, matrix?: THREE.Matrix4) {
    const g = matrix ? geo.clone().applyMatrix4(matrix) : geo;
    const p = attribute(g, 'position').array;
    const n = attribute(g, 'normal').array;
    const count = p.length / 3;
    const corners = g.index?.array ?? Uint32Array.from({ length: count }, (_, i) => i);
    // Outlines push along the average normal of each corner, so hard edges do not split open.
    const slot = new Map<number, number>();
    const slots = new Uint32Array(count);
    for (let i = 0; i < count; i++) {
      const key = corner(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
      let s = slot.get(key);
      if (s === undefined) slot.set(key, (s = slot.size * 3));
      slots[i] = s;
    }
    const sums = new Float64Array(slot.size * 3);
    const first = this.position.length / 3;
    for (const i of corners) {
      const s = slots[i]!;
      for (let k = 0; k < 3; k++) sums[s + k]! += n[i * 3 + k]!;
      this.index.push(first + i);
    }
    const flat =
      typeof color === 'function' ? null : new THREE.Color(typeof color === 'string' ? color : color.day);
    const shine = typeof color === 'object' ? new THREE.Color(color.night) : null;
    if (shine) this.shines = true;
    for (let i = 0; i < count; i++) {
      const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
      const s = slots[i]!;
      const [sx, sy, sz] = [sums[s]!, sums[s + 1]!, sums[s + 2]!];
      const l = Math.hypot(sx, sy, sz) || 1;
      const c = flat ?? (color as Exclude<Paint, string | Lit>)(x, y, z);
      this.position.push(x, y, z);
      this.normal.push(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!);
      this.smoothNormal.push(sx / l, sy / l, sz / l);
      this.color.push(c.r, c.g, c.b);
      if (shine) this.glow.push(shine.r * 255, shine.g * 255, shine.b * 255, 0);
      else this.glow.push(0, 0, 0, 0);
    }
    return this;
  }

  /** A round bar between two points. */
  rod(a: Triple, b: Triple, r: number, color: Paint, sides = 10) {
    const { length, matrix } = along(a, b);
    return this.raw(cyl(r, r, length, sides), color, matrix);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'smoothNormal', 'color'] as const)
      g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], 3));
    if (this.shines) g.setAttribute('glow', new THREE.Uint8BufferAttribute(this.glow, 4, true));
    g.setIndex(this.index);
    return g;
  }

  mesh(ink = true, material: THREE.Material = PAINT) {
    const o = new THREE.Group();
    const g = this.geometry();
    const body = new THREE.Mesh(g, material);
    body.castShadow = body.receiveShadow = true;
    o.add(body);
    if (ink) o.add(outline(new THREE.Mesh(g, INK)));
    return o;
  }
}

/** A shape made of light. Each corner says how bright it is there, from 0 to 1. */
export function light(
  geo: THREE.BufferGeometry,
  color: string,
  strength: number,
  fade: (uv: Point) => number,
) {
  const uv = attribute(geo, 'uv');
  const values = Array.from({ length: uv.count }, (_, i) => fade([uv.getX(i), uv.getY(i)]));
  geo.setAttribute('fade', new THREE.Float32BufferAttribute(values, 1));
  return outline(new THREE.Mesh(geo, beam(color, strength)));
}

/** Marks a mesh as an ink outline or a light, which clicks pass through. */
export function outline<T extends THREE.Object3D>(mesh: T): T {
  mesh.raycast = () => {};
  return mesh;
}

export const isPainted = (o: THREE.Object3D): o is THREE.Mesh =>
  o instanceof THREE.Mesh && o.material !== INK;

// --- parts used by several landmarks

export function person(
  k: Kit,
  x: number,
  y: number,
  z: number,
  top: string,
  { skin = '#e8b48c', hair = '#4a2c20', legs = '#2c3a66', s = 1, up = false } = {},
) {
  const part = (
    g: THREE.BufferGeometry,
    color: string,
    p: Triple,
    turn?: Triple,
    scale: Triple = [1, 1, 1],
  ) =>
    k.add(g, color, [x + p[0] * s, y + p[1] * s, z + p[2] * s], turn, [
      scale[0] * s,
      scale[1] * s,
      scale[2] * s,
    ]);
  for (const o of [-0.07, 0.07]) part(cap(0.05, 0.24), legs, [o, 0.17, 0]);
  part(cap(0.12, 0.2), top, [0, 0.52, 0], [0, 0, 0], [1, 1, 0.8]);
  part(sph(0.15), skin, [0, 0.87, 0]);
  part(new THREE.SphereGeometry(0.163, 18, 10, 0, TAU, 0, 1.55), hair, [0, 0.89, -0.02], [-0.3, 0, 0]);
  for (const o of [-0.055, 0.055]) part(sph(0.019, 8, 6), '#2a1a18', [o, 0.87, 0.145]);
  part(cap(0.038, 0.2), top, [-0.17, 0.5, 0], [0, 0, -0.3]);
  if (up) part(cap(0.038, 0.22), skin, [0.2, 0.74, 0], [0, 0, -0.5]);
  else part(cap(0.038, 0.2), top, [0.17, 0.5, 0], [0, 0, 0.3]);
}

/** A window with a white frame. */
export function pane(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  turn = 0,
  glass: Paint = windowPaint(GLASS, x + z, y, 0.72),
) {
  k.add(rb(w + 0.09, h + 0.09, 0.05, 0.02), WHITE, [x, y, z], [0, turn, 0]);
  k.add(plane(w, h), glass, [x + Math.sin(turn) * 0.032, y, z + Math.cos(turn) * 0.032], [0, turn, 0]);
}

/** An office tower with a grid of windows on the three sides that can be seen. */
export function tower(
  k: Kit,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  color: string,
  glass: string,
  across: number,
  up: number,
) {
  const [low, high] = [0.25, h - 0.12];
  const windows = (cx: number, cz: number, width: number, columns: number, turn: number) => {
    const dx = width / columns;
    const dy = (high - low) / up;
    for (let i = 0; i < columns; i++)
      for (let j = 0; j < up; j++) {
        const o = (i + 0.5) * dx - width / 2;
        const at: Triple = [cx + o * Math.cos(turn), low + (j + 0.5) * dy, cz - o * Math.sin(turn)];
        k.add(plane(dx * 0.62, dy * 0.62), windowPaint(glass, at[0] + at[2] + w, at[1], 0.5), at, [
          0,
          turn,
          0,
        ]);
      }
  };
  k.add(rb(w, h, d, 0.07), color, [x, h / 2, z]);
  windows(x, z + d / 2 + 0.012, w * 0.88, across, 0);
  for (const s of [1, -1])
    windows(x + s * (w / 2 + 0.012), z, d * 0.86, Math.max(1, across - 1), (s * Math.PI) / 2);
}

export const lampPost = (k: Kit, x: number, z: number, color = '#2c3a55') =>
  k
    .rod([x, 0, z], [x, 1.35, z], 0.03, color)
    .add(sph(0.1), lit('#fff3cf', '#ffe9a3'), [x, 1.44, z])
    .add(cone(0.12, 0.09), color, [x, 1.55, z]);
