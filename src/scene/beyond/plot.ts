import * as THREE from 'three';
import { Kit, type Point } from '../kit';
import { ground } from '../land';
import { TAU, vec } from '../math';
import { R, anglesOf, place } from '../planet';
import type { Stage } from '../stage';

interface Patch {
  /** Above the ground. */
  h?: number;
  /** How much higher the middle is than the edge. */
  rise?: number;
  turn?: number;
  /** How uneven the edge is, from 0 for an oval. */
  wobble?: number;
  seed?: number;
}

/**
 * A piece of the planet away from the road, with a map of its own. x runs to the right and z toward the
 * viewer, for someone who looks at this side of the planet from space. Everything on it bends with the planet.
 */
export class Plot {
  readonly object = new THREE.Group();
  /** Flat things on the ground. They have no outlines. */
  private readonly floor = new Kit();

  constructor(
    readonly stage: Stage,
    private readonly site: { u: number; v: number; size: number },
    private readonly tallest: number,
    /** The height of the ground, if it is not the land. Islands stand on water. */
    private readonly level?: number,
  ) {
    // At the center of the planet, turned so that y points at this place.
    place(this.object, site.u, site.v, -R);
    if (site.v < 0) this.object.rotateY(Math.PI);
  }

  /** Straight up from a spot on the map. */
  up(x: number, z: number) {
    const far = Math.hypot(x, z);
    const angle = far / R;
    const out = far ? Math.sin(angle) / far : 0;
    return vec(x * out, Math.cos(angle), z * out);
  }

  /** A spot on the map, at a height above the ground. */
  at(x: number, z: number, h = 0) {
    const up = this.up(x, z);
    const level = this.level ?? ground(...anglesOf(up.clone().applyQuaternion(this.object.quaternion)))[0];
    return up.multiplyScalar(R + level + h);
  }

  /** Stands an object on the map. */
  pose(object: THREE.Object3D, x: number, z: number, turn = 0, h = 0) {
    object.position.copy(this.at(x, z, h));
    object.quaternion.setFromUnitVectors(UP, this.up(x, z)).multiply(spin.setFromAxisAngle(UP, turn));
    return object;
  }

  /** Stands an object on the map for good. It bounces when it is clicked, and may do something more. */
  put(object: THREE.Object3D, x: number, z: number, turn = 0, h = 0, onHit?: () => void) {
    const anchor = this.pose(new THREE.Group(), x, z, turn, h);
    anchor.add(this.stage.springy(object, onHit));
    this.object.add(anchor);
    return anchor;
  }

  /** A round patch of color on the ground. */
  patch(
    color: string,
    x: number,
    z: number,
    rx: number,
    rz = rx,
    { h = 0.05, rise = 0, turn = 0, wobble = 0, seed = 0 }: Patch = {},
  ) {
    const rings = Math.max(2, Math.ceil(Math.max(rx, rz) / 0.9));
    const sides = 44;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return this.sheet(color, sides, rings, (i, j) => {
      const a = (i / sides) * TAU;
      const uneven =
        Math.sin(a * 2 + seed) * 0.5 + Math.sin(a * 3 + seed * 2.3) * 0.35 + Math.sin(a * 5 + seed * 4) * 0.2;
      const out = 1 - j / rings;
      const r = out * (1 + wobble * uneven);
      const [px, pz] = [Math.cos(a) * r * rx, Math.sin(a) * r * rz];
      return this.at(x + px * cos + pz * sin, z - px * sin + pz * cos, h + rise * (1 - out ** 2.4));
    });
  }

  /** A ribbon along a line on the ground, such as a path. Closed lines join up. */
  path(color: string, line: readonly Point[], width: number, { h = 0.05, closed = false } = {}) {
    const curve = new THREE.CatmullRomCurve3(
      line.map(([x, z]) => vec(x, 0, z)),
      closed,
    );
    const steps = Math.max(8, Math.ceil(curve.getLength() / 0.4));
    const across = vec();
    // Wide ribbons bend with the planet too, or their middle would sink into the ground.
    const lanes = Math.ceil(width / 0.7);
    return this.sheet(color, steps, lanes, (i, j) => {
      const p = curve.getPointAt(i / steps);
      const t = curve.getTangentAt(i / steps);
      across.set(-t.z, 0, t.x).multiplyScalar((j / lanes - 0.5) * width);
      return this.at(p.x + across.x, p.z + across.z, h);
    });
  }

  /** A surface through a grid of points. It faces up whichever way the points run. */
  sheet(
    color: string,
    columns: number,
    rows: number,
    point: (i: number, j: number) => THREE.Vector3,
    kit = this.floor,
  ) {
    const position: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) position.push(...point(i, j).toArray());
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < columns; i++) {
        const a = j * (columns + 1) + i;
        const b = a + columns + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const p = g.attributes.position!;
    const n = g.attributes.normal!;
    let up = 0;
    for (let i = 0; i < p.count; i++)
      up += p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i);
    if (up < 0) {
      for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1]!, index[i]!];
      g.setIndex(index);
      g.computeVertexNormals();
    }
    kit.raw(g, color);
    return this;
  }

  /** Lays the ground and shows the place. Call it once everything is on the map. */
  finish() {
    const floor = this.floor.mesh(false);
    floor.children[0]!.castShadow = false;
    this.object.add(floor);
    this.stage.world.add(this.object);
    const up = vec(0, 1, 0).applyQuaternion(this.object.quaternion);
    this.stage.addRegion(this.object, up, this.site.size, this.tallest);
    this.stage.grow(this.object, 1 - (this.tallest + 0.5) / (R + this.tallest));
  }
}

/** Points around a circle on a map. */
export const ring = (n: number, r: number, rz = r, x = 0, z = 0): Point[] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * rz]);

const UP = vec(0, 1, 0);
const spin = new THREE.Quaternion();
