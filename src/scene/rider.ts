import * as THREE from 'three';
import { Kit, WHITE, along, cap, cyl, light, lit, rb, sph, tor, type Triple } from './kit';
import { TAU, clamp, lerp } from './math';
import { R } from './planet';

const SKIN = '#efb68d';
const EARS = '#e6a47a';
const JERSEY = '#e8372c';
const BLACK = '#23283d';
const FRAME = '#2f62ff';
const YELLOW = '#ffd23f';
const SIZE = 1.42;
const WHEEL_RADIUS = 0.345;
const THIGH = 0.44;
const SHIN = 0.45;
const HIP = [-0.2, 1] as const;
const CRANK = [-0.05, 0.33] as const;
/** He sits just above the road, a touch in front of the center line. */
const HEIGHT = R + 0.055;

type Flat = readonly [number, number];

interface Leg {
  thigh: THREE.Group;
  shin: THREE.Group;
  shoe: THREE.Group;
  crank: THREE.Group;
  z: number;
}

/** The rider. Big friendly head, real pedalling, always at the top of the world. */
export class Rider {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly headlight = headlight();
  private readonly head: THREE.Group;
  private readonly wheels: THREE.Group[];
  private readonly legs: Leg[];
  private crankAngle = 0.6;
  private hop = 0;
  /** Zero faces east, pi faces west. */
  private heading = Math.PI;

  constructor() {
    this.object.add(this.body);
    this.wheels = [-0.52, 0.52].map((x) => this.attach(wheel(), x, WHEEL_RADIUS));
    this.attach(frame());
    this.attach(torso());
    for (const z of [-0.17, 0.17]) this.attach(arm(z));
    this.head = this.attach(head(), 0.2, 1.77);
    this.head.rotation.y = 0.82;
    this.legs = [-0.095, 0.095].map((z) => ({
      z,
      thigh: this.attach(new Kit().add(cap(0.082, THIGH), BLACK)),
      shin: this.attach(
        new Kit().add(cap(0.056, SHIN), SKIN).add(cap(0.062, 0.1), WHITE, [0, -SHIN / 2 + 0.08, 0]),
      ),
      shoe: this.attach(
        new Kit()
          .add(rb(0.27, 0.105, 0.115, 0.05), YELLOW, [0.045, 0.01, 0])
          .add(rb(0.28, 0.035, 0.12, 0.015), WHITE, [0.045, -0.045, 0]),
      ),
      crank: this.attach(
        new Kit().rod([0, 0, 0], [0.15, 0, 0], 0.018, '#8a93a5'),
        CRANK[0],
        CRANK[1],
        z * 0.85,
      ),
    }));
    this.object.add(this.headlight);
    this.object.scale.setScalar(SIZE);
    this.object.position.set(0, HEIGHT, 0.3);
    this.object.rotation.y = this.heading;
    this.pedal(0);
  }

  faceForward() {
    this.heading = Math.PI;
  }

  get facing() {
    return this.heading ? 'left' : 'right';
  }

  jump() {
    this.hop = 1;
  }

  /** Moves everything for one frame. Speed is positive when he rides west. */
  update(speed: number, dt: number, t: number, calm: boolean) {
    if (Math.abs(speed) > 0.05) this.heading = speed < 0 ? 0 : Math.PI;
    const ease = 1 - Math.exp(-dt * 7);
    this.head.rotation.y = lerp(this.head.rotation.y, this.heading ? 0.82 : -0.82, ease);
    this.head.rotation.x = calm ? 0 : Math.sin(t * 0.9) * 0.05;
    this.hop = Math.max(0, this.hop - dt * 1.6);
    this.object.rotation.y = lerp(this.object.rotation.y, this.heading, ease);
    this.object.rotation.z = Math.sin(this.hop * TAU) * 0.22;
    this.object.position.y = HEIGHT + Math.sin(this.hop * Math.PI) * 1.1;
    // The light on the road cannot jump with him.
    this.headlight.visible = this.hop === 0;
    this.pedal(Math.abs(speed) * dt);
  }

  private attach(kit: Kit, x = 0, y = 0, z = 0) {
    const part = kit.mesh();
    part.position.set(x, y, z);
    this.body.add(part);
    return part;
  }

  private pedal(distance: number) {
    this.crankAngle -= clamp(distance, -0.12, 0.12) * 1.9;
    for (const w of this.wheels) w.rotation.z -= distance / (WHEEL_RADIUS * SIZE);
    this.legs.forEach((leg, i) => {
      const a = this.crankAngle + i * Math.PI;
      const pedal: Flat = [CRANK[0] + Math.cos(a) * 0.15, CRANK[1] + Math.sin(a) * 0.15];
      const ankle: Flat = [pedal[0] - 0.03, pedal[1] + 0.09];
      // Two sides of the leg are known, so the knee follows from the law of cosines.
      const [dx, dy] = [ankle[0] - HIP[0], ankle[1] - HIP[1]];
      const reach = Math.min(THIGH + SHIN - 0.002, Math.hypot(dx, dy));
      const bend = Math.acos(clamp((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach), -1, 1));
      const swing = Math.atan2(dy, dx) + bend;
      const knee: Flat = [HIP[0] + Math.cos(swing) * THIGH, HIP[1] + Math.sin(swing) * THIGH];
      span(leg.thigh, HIP, knee, leg.z);
      span(leg.shin, knee, ankle, leg.z);
      leg.shoe.position.set(pedal[0], pedal[1] + 0.05, leg.z);
      leg.shoe.rotation.z = -0.12 + Math.cos(a) * 0.12;
      leg.crank.rotation.z = a;
    });
    this.body.position.y = Math.abs(Math.sin(this.crankAngle)) * 0.012;
  }
}

/** Lays a limb between two joints. */
function span(limb: THREE.Object3D, from: Flat, to: Flat, z: number) {
  limb.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z);
  limb.rotation.z = Math.atan2(to[1] - from[1], to[0] - from[0]) + Math.PI / 2;
}

/** After dark, a lamp on the handlebar lights the road ahead. */
function headlight() {
  const group = new THREE.Group();
  // The road curves away, so the light on it has to curve too.
  const road = (x: number) => (Math.sqrt(R ** 2 - (x * SIZE) ** 2) - R) / SIZE + 0.02;
  for (const [length, width, strength] of [
    [1.35, 0.5, 0.2],
    [0.95, 0.32, 0.26],
  ] as const) {
    const pool = new THREE.RingGeometry(0.001, 1, 40, 10);
    const p = pool.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = 2.15 + p.getX(i) * length;
      p.setXYZ(i, x, road(x), p.getY(i) * width);
    }
    group.add(light(pool, '#ffe7a0', strength, () => 1));
  }
  const ray = new THREE.BufferGeometry();
  const far = 3.3;
  ray.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([0.4, 1, 0.06, 0.95, road(0.95), 0.06, far, road(far), 0.06], 3),
  );
  ray.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 0, 0.35, 0, 0], 2));
  group.add(light(ray, '#ffe7a0', 0.34, ([, toLamp]) => toLamp));
  return group;
}

function wheel() {
  const k = new Kit()
    .add(tor(0.31, 0.034), BLACK)
    .add(tor(0.275, 0.012), '#f4f6fa')
    .add(cyl(0.04, 0.04, 0.1, 12), '#c9d2de', [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 5; i++) k.add(cyl(0.006, 0.006, 0.54, 5), '#dfe5ee', [0, 0, 0], [0, 0, i * 0.628]);
  return k;
}

function frame() {
  const crank: Triple = [...CRANK, 0];
  const seat: Triple = [-0.24, 0.84, 0];
  const k = new Kit()
    .rod([-0.52, WHEEL_RADIUS, 0], crank, 0.02, FRAME)
    .rod([-0.52, WHEEL_RADIUS, 0], seat, 0.018, FRAME)
    .rod(crank, [-0.27, 0.93, 0], 0.028, FRAME)
    .rod(seat, [0.36, 0.8, 0], 0.028, FRAME)
    .rod(crank, [0.38, 0.74, 0], 0.034, FRAME)
    .rod([0.52, WHEEL_RADIUS, 0], [0.35, 0.9, 0], 0.024, FRAME)
    .rod([0.35, 0.9, 0], [0.44, 0.96, 0], 0.022, BLACK);
  for (const z of [-0.15, 0.15])
    k.rod([0.44, 0.96, 0], [0.46, 0.96, z], 0.02, BLACK).add(
      tor(0.075, 0.02, 3.6, 16),
      BLACK,
      [0.48, 0.885, z],
      [0, 0, -1.7],
    );
  return k
    .add(rb(0.27, 0.06, 0.13, 0.03), BLACK, [-0.28, 0.96, 0])
    .add(tor(0.1, 0.012), '#8a93a5', [...CRANK, 0.06])
    .add(cyl(0.035, 0.035, 0.16, 10), WHITE, [0.12, 0.5, 0], [0, 0, 0.78])
    .add(sph(0.035, 10, 8), lit(YELLOW, '#fff3bd'), [0.38, 1, 0.06]);
}

/** Jersey, backpack, shorts and collar. */
function torso() {
  return new Kit()
    .add(cap(0.17, 0.34), JERSEY, [-0.05, 1.24, 0], [0, 0, -0.62], [1, 1, 0.92])
    .add(rb(0.24, 0.4, 0.28, 0.1), YELLOW, [-0.22, 1.36, 0], [0, 0, -0.62])
    .add(rb(0.09, 0.2, 0.2, 0.04), '#f5a623', [-0.36, 1.36, 0], [0, 0, -0.62])
    .add(cap(0.17, 0.06), BLACK, [-0.2, 1.05, 0], [0, 0, 0.5], [1, 1, 0.95])
    .add(tor(0.13, 0.022), WHITE, [0.1, 1.45, 0], [Math.PI / 2 - 0.1, -0.55, 0]);
}

function arm(z: number) {
  const k = new Kit();
  const limb = (from: Triple, to: Triple, r: number, color: string) => {
    const { length, matrix } = along(from, to);
    k.raw(cap(r, length), color, matrix);
  };
  const sleeve: Triple = [0.16, 1.21, z * 1.1];
  const elbow: Triple = [0.2, 1.12, z * 1.15];
  const hand: Triple = [0.47, 0.99, z * 0.92];
  limb([0.09, 1.37, z], sleeve, 0.066, JERSEY);
  limb(sleeve, elbow, 0.05, SKIN);
  limb(elbow, hand, 0.046, SKIN);
  return k.add(sph(0.062, 14, 10), BLACK, hand);
}

function head() {
  const k = new Kit()
    .add(cap(0.07, 0.08), SKIN, [-0.02, -0.24, 0])
    .add(sph(0.25, 28, 20), SKIN, [0, 0, 0], [0, 0, 0], [1, 1.02, 0.96])
    .add(sph(0.05, 14, 10), EARS, [0.255, -0.02, 0]);
  // eyes, glint, cheeks and brows
  for (const z of [-0.09, 0.09])
    k.add(sph(0.036, 12, 10), '#2a1a18', [0.222, 0.045, z], [0, 0, 0], [0.6, 1.25, 1])
      .add(sph(0.012, 8, 6), WHITE, [0.243, 0.062, z + 0.01])
      .add(sph(0.04, 10, 8), '#f58f7c', [0.2, -0.055, z * 1.75], [0, 0, 0], [0.35, 0.7, 1])
      .add(cap(0.011, 0.05), '#4a2c20', [0.225, 0.115, z], [Math.PI / 2, 0, 0]);
  k.add(tor(0.065, 0.013, 2.2, 14), '#7a2a22', [0.212, -0.075, 0], [0, Math.PI / 2, 0]);
  for (const z of [-0.235, 0.235]) k.add(sph(0.05, 12, 8), EARS, [-0.02, -0.01, z], [0, 0, 0], [1, 1.2, 0.5]);
  // hair under a striped helmet with a visor
  k.add(new THREE.SphereGeometry(0.258, 22, 14, 0, TAU, 0, 2), '#5a3524', [-0.028, 0.012, 0], [0, 0, 0.75]);
  const shell = new THREE.SphereGeometry(0.295, 28, 14, 0, TAU, 0, 1.5);
  k.add(shell, WHITE, [-0.015, 0.045, 0], [0, 0, 0.16], [1.1, 0.98, 0.95]);
  for (const z of [-0.13, 0, 0.13])
    k.add(tor(z ? 0.262 : 0.296, 0.02, 2.5, 26), JERSEY, [-0.015, 0.05, z], [0, 0, 0.48], [1.1, 0.98, 1]);
  return k.add(rb(0.14, 0.03, 0.32, 0.014), '#dfe5ee', [0.29, 0.13, 0], [0, 0, -0.18]);
}
