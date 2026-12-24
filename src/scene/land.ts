import * as THREE from 'three';
import { toon } from './materials';
import { TAU, clamp, lerp, smooth } from './math';
import { ARC, FAR, FAR_LEVEL, GAP, N, R, RIVER, SHIFT, WATER_LEVEL, direction, wrapU } from './planet';
import type { Stage } from './stage';

/** The planet itself. Shorelines, hills, fields and water change with each stretch of the ride. */
const LAND = {
  // One value per stretch, in riding order.
  shore: [5.2, 13, 14, 14, 2.5, 15, 3.6, 2.6, 4.2, 15, 5.5, 5.2, 14, 6.2, 14],
  sand: [0.3, 0.5, 0.5, 0.5, 5.4, 0.5, 0.35, 0.3, 0.3, 0.5, 0.3, 0.3, 0.5, 1.6, 0.5],
  pave: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0],
  hill: [0.5, 0.6, 0.8, 1.5, 0.5, 0.7, 0.1, 0.3, 0.4, 0.9, 0.1, 0.3, 1, 0.8, 1.5],
  // prettier-ignore
  grass: [
    '#76c56c', '#63bf5b', '#74c95c', '#56a86a', '#c3cf78', '#cfc35c', '#83c27c', '#66bd62',
    '#70c487', '#6cc957', '#83c27c', '#7cc78c', '#93d060', '#86d3a0', '#9bd763',
  ],
};
/** The stretch of farmland, where the ground is ploughed in stripes. */
const FARM = 5;
export const CROP_WIDTH = 4.6;

/** Which two stretches a point lies between, and how far it has blended from the first to the second. */
export function zone(a: number, from: number, to: number): [first: number, second: number, blend: number] {
  const q = (((((a - SHIFT / R) / TAU) * N) % N) + N) % N;
  const i = Math.floor(q);
  return [i, (i + 1) % N, smooth(from, to, q - i)];
}

/** The nearest stretch to a point on the road. */
export function nearestZone(u: number) {
  const [first, second, blend] = zone(u / R, 0.5, 0.5001);
  return blend ? second : first;
}

const blended = (values: number[], a: number) => {
  const [i, j, m] = zone(a, 0.2, 0.8);
  return lerp(values[i]!, values[j]!, m);
};

const LEVELS = Object.values(FAR).map(({ u, v, size }) => ({
  center: direction(u / R, v / R).multiplyScalar(R),
  size,
}));

/** The height of the ground, and how far past the waterline it is. Negative is dry land. */
export function ground(a: number, t: number): [height: number, shore: number] {
  const u = wrapU(a * R);
  const v = t * R;
  const d = direction(a, t).multiplyScalar(R);
  let shore = v - blended(LAND.shore, a) - 0.4 * Math.sin(a * 17) - 0.22 * Math.sin(a * 41 + 1.3);
  shore = Math.max(shore, 1.35 - Math.abs(u - RIVER) - 0.15 * Math.sin(v * 0.9) - smooth(7, 10, -v) * 4);
  const bumps =
    0.5 * Math.sin(0.42 * d.x + 1.3) * Math.cos(0.37 * d.y - 0.4) +
    0.4 * Math.sin(0.5 * d.z + 0.23 * d.x + 1) +
    0.2 * Math.sin(0.8 * d.y + 0.6 * d.z + 2);
  // The road and the ground beside it stay flat. Hills rise behind the landmarks.
  const rise = v < 0 ? smooth(4.5, 10, -v) : smooth(2.6, 7, v) * 0.5;
  let height = (bumps * 0.7 + 0.65) * rise * blended(LAND.hill, a) * 1.1;
  // Far behind the road the land is gentle, and level where something stands.
  if (v < -13) {
    height = lerp(height, bumps * 0.45 + 0.55, smooth(13, 17, -v));
    for (const { center, size } of LEVELS) {
      const far = d.distanceTo(center);
      if (far < size + 2.5) height = lerp(height, FAR_LEVEL, smooth(size + 2.5, size, far));
    }
  }
  return [lerp(-0.95, height, smooth(0.9, -0.5, shore)), shore];
}

const float = (values: ArrayLike<number>, size: number) =>
  new THREE.BufferAttribute(values instanceof Float32Array ? values : new Float32Array(values), size);

const COLUMNS = 600;
const ROWS = 104;

/** Near the poles only every second, fourth or later column goes on. Each step divides the next one. */
const STRIDES = [1, 2, 4, 8, 24, 120];

/** How far a row is from the road, as an angle. Rows sit closer together near it, where the camera looks. */
const latitude = (row: number) => {
  const q = (row / ROWS) * 2 - 1;
  return (Math.sign(q) * Math.abs(q) ** 1.55 * Math.PI) / 2;
};

/**
 * Joins the points of the grid into triangles. All columns meet at the two poles, and there they would be
 * thinner than a pixel, which shows up as loose dots. So most of them end on the way, and the others stay
 * about as wide as they are at the road.
 */
export function joinGrid() {
  const strides = Array.from({ length: ROWS + 1 }, (_, j) => {
    const narrowed = 1 / Math.cos(latitude(j));
    return STRIDES.findLast((stride) => stride <= narrowed * 1.25) ?? 1;
  });
  const point = (j: number, i: number) => j * (COLUMNS + 1) + i;
  const corners: number[] = [];
  for (let j = 0; j < ROWS; j++) {
    const [here, next] = [strides[j]!, strides[j + 1]!];
    // Between two widths, several triangles on the narrow side share one corner on the wide side.
    const [wide, narrow, wideRow, narrowRow] = here > next ? [here, next, j, j + 1] : [next, here, j + 1, j];
    const up = wideRow > narrowRow;
    const add = (a: number, b: number, c: number) => corners.push(...(up ? [a, b, c] : [a, c, b]));
    for (let i = 0; i < COLUMNS; i += wide) {
      for (let c = i; c < i + wide; c += narrow)
        add(point(wideRow, i), point(narrowRow, c), point(narrowRow, c + narrow));
      add(point(wideRow, i + wide), point(wideRow, i), point(narrowRow, i + wide));
    }
  }
  return corners;
}

export function* buildLand(stage: Stage) {
  const { world } = stage;
  const count = (ROWS + 1) * (COLUMNS + 1);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const waterPosition = new Float32Array(count * 3);
  const waterNormal = new Float32Array(count * 3);
  const road = new Float32Array(count * 2);
  const shore = new Float32Array(count);

  const surface = (a: number, t: number) => direction(a, t).multiplyScalar(R + ground(a, t)[0]);
  const step = 0.006;
  let n = 0;
  for (let j = 0; j <= ROWS; j++) {
    const t = latitude(j);
    const inner = clamp(t, -1.54, 1.54);
    for (let i = 0; i <= COLUMNS; i++, n++) {
      const a = (i / COLUMNS) * TAU;
      const [height, edge] = ground(a, t);
      const out = direction(a, t);
      const p = out.clone().multiplyScalar(R + height);
      const across = surface(a + step, inner).sub(surface(a - step, inner));
      const up = across.cross(surface(a, inner + step).sub(surface(a, inner - step))).normalize();
      if (up.dot(p) < 0) up.negate();
      p.toArray(position, n * 3);
      up.toArray(normal, n * 3);
      out.toArray(waterNormal, n * 3);
      out.multiplyScalar(R + WATER_LEVEL).toArray(waterPosition, n * 3);
      road.set([a, t * R], n * 2);
      shore[n] = edge;
    }
    if (j % 4 === 0) yield;
  }

  const index = new Uint32Array(joinGrid());

  const sheet = (p: Float32Array, m: Float32Array) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', float(p, 3));
    g.setAttribute('normal', float(m, 3));
    g.setAttribute('aRoad', float(road, 2));
    g.setAttribute('aShore', float(shore, 1));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    return g;
  };
  const vertexHead =
    'attribute vec2 aRoad; attribute float aShore; varying vec2 vRoad; varying float vShore; varying vec3 vPos;';
  const vertexMain = 'vRoad = aRoad; vShore = aShore; vPos = position;';
  const varyings = 'varying vec2 vRoad; varying float vShore; varying vec3 vPos;';

  const landMaterial = toon(
    {},
    {
      key: 'land',
      uniforms: {
        uSand: { value: LAND.sand },
        uPave: { value: LAND.pave },
        uGrass: { value: LAND.grass.map((c) => new THREE.Color(c)) },
      },
      vertexHead,
      vertexMain,
      fragmentHead: `${varyings}
        uniform float uSand[${N}], uPave[${N}];
        uniform vec3 uGrass[${N}];
        float line(float x, float w) {
          float f = abs(fract(x) - .5), e = fwidth(x) * 1.2;
          return smoothstep(.5 - w - e, .5 - w + e, f);
        }`,
      fragmentMain: `
        float q = mod((vRoad.x - ${(SHIFT / R).toFixed(5)}) / 6.2831853 * ${N}. + ${N}., ${N}.);
        int i = int(floor(q)), j = int(mod(floor(q) + 1., ${N}.));
        float part = fract(q), m = smoothstep(.36, .64, part), u = vRoad.x * ${R.toFixed(2)}, v = vRoad.y;
        // grass in three flat tones
        float blot = sin(vPos.x * 1.9 + sin(vPos.z * 1.3) * 1.4) * sin(vPos.y * 1.7 + vPos.z * 1.5 + 1.);
        vec3 c = mix(uGrass[i], uGrass[j], m);
        // The stretches meet in a point behind the planet. One green keeps that from showing.
        c = mix(c, vec3(.45, .78, .42), smoothstep(13., 18., -v));
        c = mix(c, c * vec3(.88, .95, .86), smoothstep(.2, .26, blot));
        c = mix(c, c * vec3(1.06, 1.05, .98), smoothstep(-.42, -.48, blot));
        // striped fields
        float farm = (i == ${FARM} ? 1. - m : 0.) + (j == ${FARM} ? m : 0.);
        float field = farm * smoothstep(.45, .55, farm) * max(smoothstep(3.6, 3.7, -v) * smoothstep(13.1, 13., -v), smoothstep(6.8, 6.9, v));
        vec3 crop = mix(vec3(.86, .7, .27), vec3(.93, .8, .38), smoothstep(-.1, .1, sin(v * 5.5)));
        crop = mix(crop, vec3(.5, .72, .3), step(.5, fract(floor((u + 60.) / ${CROP_WIDTH.toFixed(1)}) * .5)) * .9);
        c = mix(c, crop, field);
        // city paving
        float paved = mix(uPave[i], uPave[j], m);
        paved = smoothstep(.45, .5, paved) * smoothstep(-6.6, -6.5, v) * smoothstep(-.45, -.55, vShore);
        vec3 stone = vec3(.93, .87, .78) * (1. - .1 * max(line(u / 1.1, .025), line(v / 1.1, .025)));
        c = mix(c, stone, paved);
        // sand along the water
        float width = mix(uSand[i], uSand[j], smoothstep(.2, .8, part)) + blot * .15;
        vec3 sand = mix(vec3(.98, .87, .62), vec3(.94, .8, .54), smoothstep(.1, .16, blot));
        sand = mix(sand, vec3(.8, .66, .45), smoothstep(-.42, -.32, vShore));
        diffuseColor.rgb = mix(c, sand, smoothstep(-width - .02, -width + .02, vShore));`,
    },
  );
  const land = new THREE.Mesh(sheet(position, normal), landMaterial);
  land.receiveShadow = true;
  world.add(land);
  // The ground stops clicks from reaching things behind it.
  stage.picks.push({ object: land, hit: () => {} });
  yield;

  // Water, with foam lines that lap at every shore.
  const waterMaterial = toon(
    {},
    {
      key: 'water',
      uniforms: {},
      vertexHead,
      vertexMain,
      fragmentHead: varyings,
      fragmentMain: `
        float swell = sin(vPos.x * 2.3 + uTime * .5) * .5 + sin(vPos.y * 2.1 - uTime * .4 + vPos.z) * .5;
        float s = vShore + swell * .12;
        vec3 c = mix(vec3(.45, .87, .89), vec3(.2, .7, .87), smoothstep(.7, .85, s));
        c = mix(c, vec3(.13, .56, .8), smoothstep(2., 2.2, s + swell * .2));
        float lap = sin(uTime * .8) * .12;
        float edge = smoothstep(.34 + lap, .3 + lap, s);
        float near = smoothstep(.05, .02, abs(s - .72 - lap * 1.6));
        float far = smoothstep(.035, .01, abs(s - 1.25 - lap * 2.)) * smoothstep(-.2, .3, swell);
        float glint = smoothstep(.955, .975,
          sin(vPos.x * 1.3 + vPos.z * .8 + sin(vPos.z * 3.1 + uTime * .3) * .6)
          * sin(vPos.y * 3.4 + vPos.z * 5.2 + uTime * .25)) * step(1.6, s);
        diffuseColor.rgb = mix(c, vec3(1.), clamp(edge + near * .8 + far * .5 + glint * .55, 0., 1.));`,
    },
  );
  const water = new THREE.Mesh(sheet(waterPosition, waterNormal), waterMaterial);
  water.receiveShadow = true;
  world.add(water, buildRoad());
}

function buildRoad() {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const strip = (
    v0: number,
    v1: number,
    h: number,
    u0: number,
    u1: number,
    pieces: number,
    paint: string,
  ) => {
    const first = position.length / 3;
    const c = new THREE.Color(paint);
    for (let i = 0; i <= pieces; i++)
      for (const v of [v0, v1]) {
        const d = direction(lerp(u0, u1, i / pieces) / R, v / R);
        normal.push(d.x, d.y, d.z);
        d.multiplyScalar(R + h);
        position.push(d.x, d.y, d.z);
        color.push(c.r, c.g, c.b);
      }
    for (let i = 0; i < pieces; i++) {
      const o = first + i * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  };
  strip(-1.12, 1.12, 0.035, 0, ARC, COLUMNS, '#f4ead8');
  strip(-0.92, 0.92, 0.05, 0, ARC, COLUMNS, '#646a86');
  strip(-0.8, -0.74, 0.062, 0, ARC, COLUMNS, '#ffffff');
  strip(0.74, 0.8, 0.062, 0, ARC, COLUMNS, '#ffffff');
  const dashes = 118;
  for (let i = 0; i < dashes; i++)
    strip(-0.035, 0.035, 0.062, (i / dashes) * ARC, ((i + 0.5) / dashes) * ARC, 5, '#ffd23f');
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', float(position, 3));
  g.setAttribute('normal', float(normal, 3));
  g.setAttribute('color', float(color, 3));
  g.setIndex(index);
  const road = new THREE.Mesh(g, toon({ side: THREE.DoubleSide }));
  road.receiveShadow = true;
  return road;
}

/** Where the corn grows, lined up with the striped fields painted on the ground. */
export const CORN_START = FARM * GAP + SHIFT - 4.4;
export const isCornRow = (u: number) => Math.floor((u + 60) / CROP_WIDTH) % 2 === 0;
