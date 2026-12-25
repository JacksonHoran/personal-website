import * as THREE from 'three';
import { outline } from './kit';
import { uNight, uTime } from './materials';
import { TAU, clamp, lerp, seeded, smooth, vec } from './math';

const STARS = 900;
/** Stars fill a round patch of sky this wide, which is more than the widest window shows. */
const PATCH = Math.PI / 3;
/** How far away the stars are. In a small window the camera is far from the planet, and they are behind it still. */
export const SKY = 6000;
/** How far the sun and the moon travel to leave the picture, in half heights of the window. */
const TRAVEL = 1.9;

interface View {
  camera: THREE.PerspectiveCamera;
  /** 1 shows the whole planet, 0 is down on the road. */
  distance: number;
  /** A phone held upright. */
  tall: boolean;
  /** Where the sun hangs beside the whole planet, from -1 to 1 across the picture and up it. */
  beside: { x: number; y: number };
  /** How far the planet has turned. The stars turn with it. */
  turn: number;
}

/** The sun by day, the moon and the stars by night. The sun sinks out of the picture as the moon comes down. */
export class Heavens {
  readonly object = new THREE.Group();
  private readonly sun = flat(1, new THREE.Color('#ffffff').lerp(new THREE.Color('#fff0a8'), 0.35));
  private readonly moon = moon();
  private readonly stars = stars();

  constructor() {
    this.object.add(this.sun, this.moon, this.stars);
  }

  setPixelRatio(ratio: number) {
    this.stars.material.uniforms.uRatio!.value = ratio;
  }

  update({ camera, distance, tall, beside, turn }: View) {
    const night = uNight.value;
    this.sun.visible = night < 1;
    this.moon.visible = this.stars.visible = night > 0;
    this.stars.position.copy(camera.position);
    this.stars.rotation.z = turn;
    // They stay in the same corner of the picture wherever the camera goes.
    const x = lerp(tall ? 0.6 : 0.74, beside.x, distance);
    const y = lerp(tall ? 0.42 : 0.3, beside.y, distance);
    // Always behind the planet, and in front of the stars.
    const reach = Math.max(lerp(70, 190, distance), camera.position.z + 30);
    const hang = (body: THREE.Object3D, height: number, size: number) => {
      spare.set(x, height, 0.5).unproject(camera).sub(camera.position).normalize();
      body.position.copy(camera.position).addScaledVector(spare, reach);
      body.quaternion.copy(camera.quaternion);
      body.scale.setScalar(reach * size * clamp(camera.aspect, 0.55, 1));
    };
    hang(this.sun, y - TRAVEL * smooth(0, 0.75, night), 0.062);
    hang(this.moon, y + TRAVEL * (1 - smooth(0.25, 1, night)), 0.048);
  }
}

const flat = (radius: number, color: THREE.ColorRepresentation, opacity = 1) =>
  new THREE.Mesh(
    new THREE.CircleGeometry(radius, 64),
    new THREE.MeshBasicMaterial({ color, opacity, transparent: opacity < 1, depthWrite: opacity === 1 }),
  );

function moon() {
  const group = new THREE.Group();
  for (const [radius, opacity] of [
    [1.75, 0.07],
    [1.35, 0.12],
  ] as const) {
    const halo = flat(radius, '#dbe4ff', opacity);
    halo.position.z = -0.1;
    group.add(halo);
  }
  group.add(flat(1, '#f6f2df'));
  for (const [x, y, radius] of [
    [-0.34, 0.3, 0.24],
    [0.36, -0.06, 0.17],
    [-0.12, -0.46, 0.2],
    [0.3, 0.52, 0.1],
    [-0.62, -0.18, 0.09],
  ] as const) {
    const crater = flat(radius, '#dcd7c3');
    crater.position.set(x, y, 0.05);
    group.add(crater);
  }
  return group;
}

function stars() {
  const random = seeded(4);
  const position: number[] = [];
  const look: number[] = [];
  for (let i = 0; i < STARS; i++) {
    // An even spread over the patch, straight ahead of the camera.
    const z = lerp(1, Math.cos(PATCH), random());
    const a = random() * TAU;
    const r = Math.sqrt(1 - z * z);
    position.push(Math.cos(a) * r * SKY, Math.sin(a) * r * SKY, -z * SKY);
    look.push(1.5 + random() ** 4 * 3.2, random() * TAU);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('look', new THREE.Float32BufferAttribute(look, 2));
  const points = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uNight, uTime, uRatio: { value: 1 } },
      vertexShader: `
        attribute vec2 look;
        uniform float uNight, uTime, uRatio;
        varying float shine;
        void main() {
          shine = smoothstep( .45, 1., uNight ) * ( .68 + .32 * sin( uTime * 1.4 + look.y ) );
          gl_PointSize = look.x * uRatio;
          gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. );
        }`,
      fragmentShader: `
        varying float shine;
        void main() {
          float edge = smoothstep( .5, .3, length( gl_PointCoord - .5 ) );
          gl_FragColor = vec4( .95, .96, 1., edge * shine );
        }`,
    }),
  );
  points.frustumCulled = false;
  return outline(points);
}

const spare = vec();
