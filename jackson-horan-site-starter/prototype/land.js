// The planet itself. Shorelines, hills, fields and water change with each chapter of the ride.
const LAND = { //        one value per stop, in order
  shore: [5.2, 13, 14, 14, 2.5, 15, 3.6, 2.6, 4.2, 15, 5.5, 5.2, 14, 6.2, 14], sand: [.3, .5, .5, .5, 5.4, .5, .35, .3, .3, .5, .3, .3, .5, 1.6, .5], pave: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0], hill: [.5, .6, .8, 1.5, .5, .7, .1, .3, .4, .9, .1, .3, 1, .8, 1.5],
  grass: ['#76c56c', '#63bf5b', '#74c95c', '#56a86a', '#c3cf78', '#cfc35c', '#83c27c', '#66bd62', '#70c487', '#6cc957', '#83c27c', '#7cc78c', '#93d060', '#86d3a0', '#9bd763']
};
const SHIFT = 2.3, RIVER = SHIFT + 4.7; // landmarks sit a little ahead of the rider at each stop
const zone = (a, lo, hi) => { let q = ((a - SHIFT / R) / TAU * N % N + N) % N, i = Math.floor(q); return [i, (i + 1) % N, smooth(lo, hi, q - i)]; };
const zmix = (k, a, lo = .2, hi = .8) => { const [i, j, m] = zone(a, lo, hi); return lerp(LAND[k][i], LAND[k][j], m); };
const wrapU = u => { u = (u % ARC + ARC) % ARC; return u > ARC / 2 ? u - ARC : u; };
function ground(a, t) { // returns height and signed distance past the waterline
  const u = wrapU(a * R), v = t * R, d = dir(a, t); let sd = v - zmix('shore', a) - .4 * Math.sin(a * 17) - .22 * Math.sin(a * 41 + 1.3);
  sd = Math.max(sd, 1.35 - Math.abs(u - RIVER) - .15 * Math.sin(v * .9) - smooth(7, 10, -v) * 4);
  const x = d.x * R, y = d.y * R, z = d.z * R, b = .5 * Math.sin(.42 * x + 1.3) * Math.cos(.37 * y - .4) + .4 * Math.sin(.5 * z + .23 * x + 1) + .2 * Math.sin(.8 * y + .6 * z + 2);
  const back = v < 0 ? smooth(4.5, 10, -v) : smooth(2.6, 7, v) * .5, h = (b * .7 + .65) * back * zmix('hill', a) * 1.1;
  return [lerp(-.95, h, smooth(.9, -.5, sd)), sd];
}

function buildLand(world) {
  const NA = 600, ts = []; for (let i = 0; i <= 104; i++) { const q = i / 104 * 2 - 1; ts.push(Math.sign(q) * Math.abs(q) ** 1.55 * Math.PI / 2 * .9995); }
  const NT = ts.length, pos = [], nor = [], aA = [], sd = [], hh = [], idx = [];
  for (let j = 0; j < NT; j++) for (let i = 0; i <= NA; i++) {
    const a = i / NA * TAU, t = ts[j], [h, s] = ground(a, t), e = .006, P = (a, t) => { const [h] = ground(a, t); return dir(a, t).multiplyScalar(R + h); }, p = dir(a, t).multiplyScalar(R + h), tt = clamp(t, -1.54, 1.54);
    const n = P(a + e, tt).sub(P(a - e, tt)).cross(P(a, tt + e).sub(P(a, tt - e))).normalize(); if (n.dot(p) < 0) n.negate();
    pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); aA.push(a, t * R); sd.push(s); hh.push(h);
  }
  for (let j = 0; j < NT - 1; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new T.BufferGeometry(), f = (g, k, a, n) => g.setAttribute(k, new T.Float32BufferAttribute(a, n)); f(g, 'position', pos, 3); f(g, 'normal', nor, 3); f(g, 'aA', aA, 2); f(g, 'sd', sd, 1); g.setIndex(idx);
  { const p = V(...pos.slice(3 * 5000, 3 * 5000 + 3)), i = g.index.array, k = 5000 * 6, q = n => V(pos[i[k + n] * 3], pos[i[k + n] * 3 + 1], pos[i[k + n] * 3 + 2]), a = q(0), c = q(1).sub(a).cross(q(2).sub(a)); if (c.dot(a) < 0) for (let n = 0; n < i.length; n += 3) { const t = i[n]; i[n] = i[n + 1]; i[n + 1] = t; } }
  const cols = LAND.grass.map(c => new T.Color(c));
  const mat = toon({}, {
    key: 'land', uniforms: { uSand: { value: LAND.sand }, uPave: { value: LAND.pave }, uGr: { value: cols } },
    vHead: 'attribute vec2 aA; attribute float sd; varying vec2 vA; varying float vSd; varying vec3 vP;', vMain: 'vA = aA; vSd = sd; vP = position;',
    fHead: `varying vec2 vA; varying float vSd; varying vec3 vP; uniform float uSand[${N}], uPave[${N}]; uniform vec3 uGr[${N}];
      float ln(float x, float w) { float f = abs(fract(x) - .5), e = fwidth(x) * 1.2; return smoothstep(.5 - w - e, .5 - w + e, f); }`,
    fMain: `float q = mod((vA.x - ${(SHIFT / R).toFixed(5)}) / 6.2831853 * ${N}. + ${N}., ${N}.); int i = int(floor(q)), j = int(mod(floor(q) + 1., ${N}.)); float fq = fract(q), m = smoothstep(.36, .64, fq), u = vA.x * ${R.toFixed(2)}, v = vA.y;
      float wob = sin(vP.x * 1.9 + sin(vP.z * 1.3) * 1.4) * sin(vP.y * 1.7 + vP.z * 1.5 + 1.) ;
      vec3 c = mix(uGr[i], uGr[j], m); c = mix(c, c * vec3(.88, .95, .86), smoothstep(.2, .26, wob)); c = mix(c, c * vec3(1.06, 1.05, .98), smoothstep(-.42, -.48, wob));
      float w4 = (i == 5 ? 1. - m : 0.) + (j == 5 ? m : 0.);
      float field = w4 * smoothstep(.45, .55, w4) * max(smoothstep(3.6, 3.7, -v), smoothstep(6.8, 6.9, v)); vec3 crop = mix(vec3(.86, .7, .27), vec3(.93, .8, .38), smoothstep(-.1, .1, sin(v * 5.5))); crop = mix(crop, vec3(.5, .72, .3), step(.5, fract(floor((u + 60.) / 4.6) * .5)) * .9); c = mix(c, crop, field);
      float pv = mix(uPave[i], uPave[j], m); pv = smoothstep(.45, .5, pv) * smoothstep(-6.6, -6.5, v) * smoothstep(-.45, -.55, vSd); vec3 stone = vec3(.93, .87, .78); stone *= 1. - .1 * max(ln(u / 1.1, .025), ln(v / 1.1, .025)); c = mix(c, stone, pv);
      float sw = mix(uSand[i], uSand[j], smoothstep(.2, .8, fq)) + wob * .15; vec3 sand = mix(vec3(.98, .87, .62), vec3(.94, .8, .54), smoothstep(.1, .16, wob)); sand = mix(sand, vec3(.8, .66, .45), smoothstep(-.42, -.32, vSd)); c = mix(c, sand, smoothstep(-sw - .02, -sw + .02, vSd));
      diffuseColor.rgb = c;`
  });
  const land = new T.Mesh(g, mat); land.receiveShadow = true; world.add(land);

  // water with foam lines that lap at every shore
  const w = new T.BufferGeometry(), wp = [], wn = []; for (let i = 0; i < pos.length; i += 3) { const p = V(pos[i], pos[i + 1], pos[i + 2]).normalize(); wn.push(p.x, p.y, p.z); p.multiplyScalar(R - .28); wp.push(p.x, p.y, p.z); }
  f(w, 'position', wp, 3); f(w, 'normal', wn, 3); f(w, 'aA', aA, 2); f(w, 'sd', sd, 1); w.setIndex(g.index);
  const wm = toon({}, {
    key: 'water', uniforms: {}, vHead: 'attribute vec2 aA; attribute float sd; varying vec2 vA; varying float vSd; varying vec3 vP;', vMain: 'vA = aA; vSd = sd; vP = position;', fHead: 'varying vec2 vA; varying float vSd; varying vec3 vP;',
    fMain: `float wob = sin(vP.x * 2.3 + uTime * .5) * .5 + sin(vP.y * 2.1 - uTime * .4 + vP.z) * .5, s = vSd + wob * .12; vec3 c = mix(vec3(.45, .87, .89), vec3(.2, .7, .87), smoothstep(.7, .85, s)); c = mix(c, vec3(.13, .56, .8), smoothstep(2., 2.2, s + wob * .2));
      float lap = sin(uTime * .8) * .12, f1 = smoothstep(.34 + lap, .3 + lap, s), f2 = smoothstep(.05, .02, abs(s - .72 - lap * 1.6)), f3 = smoothstep(.035, .01, abs(s - 1.25 - lap * 2.)) * smoothstep(-.2, .3, wob);
      float gl = smoothstep(.955, .975, sin(vP.x * 1.3 + vP.z * .8 + sin(vP.z * 3.1 + uTime * .3) * .6) * sin(vP.y * 3.4 + vP.z * 5.2 + uTime * .25)) * step(1.6, s); c = mix(c, vec3(1.), clamp(f1 + f2 * .8 + f3 * .5 + gl * .55, 0., 1.)); diffuseColor.rgb = c;`
  });
  const water = new T.Mesh(w, wm); water.receiveShadow = true; world.add(water);

  // the road
  const strip = (v0, v1, h, u0, u1, n, color) => { const p = [], q = [], x = []; for (let i = 0; i <= n; i++) for (const v of [v0, v1]) { const d = dir(lerp(u0, u1, i / n) / R, v / R); q.push(d.x, d.y, d.z); d.multiplyScalar(R + h); p.push(d.x, d.y, d.z); } for (let i = 0; i < n; i++) x.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); return [p, q, x, color]; };
  const S = [strip(-1.12, 1.12, .035, 0, ARC, 600, '#f4ead8'), strip(-.92, .92, .05, 0, ARC, 600, '#646a86'), strip(-.8, -.74, .062, 0, ARC, 600, '#ffffff'), strip(.74, .8, .062, 0, ARC, 600, '#ffffff')]; for (let i = 0; i < 118; i++) S.push(strip(-.035, .035, .062, i / 118 * ARC, (i + .5) / 118 * ARC, 5, '#ffd23f'));
  const rp = [], rn = [], rc = [], rx = []; for (const [p, q, x, c] of S) { const o = rp.length / 3, k = new T.Color(c); rp.push(...p); rn.push(...q); for (let i = 0; i < p.length / 3; i++) rc.push(k.r, k.g, k.b); rx.push(...x.map(i => i + o)); }
  const rg = new T.BufferGeometry(); f(rg, 'position', rp, 3); f(rg, 'normal', rn, 3); f(rg, 'color', rc, 3); rg.setIndex(rx); const road = new T.Mesh(rg, toon({ side: T.DoubleSide })); road.receiveShadow = true; world.add(road);
  return { land, water };
}

// --- plants. "keep" holds areas the landmarks need clear
const KEEP = [], CHUNKS = []; // chunks on the far side are skipped while riding
function plant(world) {
  const leaf = (k, c, x, y, z, r) => k.add(sph(r, 14, 9), c, [x, y, z]);
  const G = {
    pine: (() => { const k = new Kit().add(cyl(.07, .1, .4, 10), '#8a5636', [0, .2, 0]); [[.52, .28, .95], [.42, .72, .85], [.29, 1.14, .75]].forEach(([r, y, h], i) => k.add(lathe([[.001, .04], [r * .55, .0], [r * .94, .02], [r, .07], [r * .72, h * .36], [r * .4, h * .7], [.04, h], [.001, h + .01]], 16), ['#2a8f68', '#33a173', '#41b380'][i], [0, y, 0])); return k; })(),
    oak: (() => { const k = new Kit().add(cyl(.07, .11, .7, 10), '#8a5636', [0, .35, 0]).rod([0, .5, 0], [.22, .85, .05], .04, '#8a5636'); leaf(k, '#ffffff', 0, 1.12, 0, .47); leaf(k, '#ffffff', .36, .98, .1, .32); leaf(k, '#ffffff', -.35, .95, .06, .33); leaf(k, '#ffffff', .1, 1.46, .02, .3); leaf(k, '#ffffff', -.06, .92, .3, .28); return k; })(),
    bush: (() => { const k = new Kit(); leaf(k, '#ffffff', 0, .14, 0, .25); leaf(k, '#ffffff', .24, .1, .05, .18); leaf(k, '#ffffff', -.22, .1, .03, .19); return k; })(),
    corn: new Kit().add(cap(.05, .5), '#6fae3f', [0, .3, 0]).add(cap(.055, .12), '#ffd23f', [.03, .5, .03]).add(sph(.1, 8, 6), '#5d9c36', [.1, .3, 0], [0, 0, .7], [1.4, .25, .5]).add(sph(.1, 8, 6), '#5d9c36', [-.1, .24, 0], [0, 0, -.7], [1.4, .25, .5]),
    palm: (() => { const k = new Kit(); for (let i = 0; i < 6; i++) k.add(cyl(.065, .085, .3, 12), i % 2 ? '#b98352' : '#a87445', [Math.sin(i * .24) * .22, .14 + i * .27, 0], [0, 0, -.14 - i * .03]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; for (let j = 0; j < 4; j++) k.add(sph(.15, 10, 8), j % 2 ? '#37ab6a' : '#46bd78', [.27 + Math.cos(a) * (.16 + j * .19), 1.78 - (j - .6) ** 2 * .055, Math.sin(a) * (.16 + j * .19)], [0, -a, -.12 - j * .24], [1.25, .28, .72 - j * .12]); } for (const a of [0, 2, 4]) k.add(sph(.07, 10, 8), '#8a5636', [.27 + Math.cos(a) * .09, 1.68, Math.sin(a) * .09]); return k; })()
  };
  const r = rng(77), sets = { pine: [], oak: [], bush: [], corn: [], palm: [] }, used = [];
  const ok = (u, v, gap) => { const [h, sd] = ground(u / R, v / R); if (sd > -.55 || Math.abs(v) < 1.55) return null; for (const [a, b, c, d] of KEEP) { const x = wrapU(u - (a + b) / 2); if (Math.abs(x) < (b - a) / 2 && v > c && v < d) return null; } if (used.some(q => Math.hypot(wrapU(q[0] - u), q[1] - v) < gap)) return null; return h; };
  const DENS = ['oak', 'oak', 'oak', 'pine', 0, 'corn', 0, 'oak', 'oak', 'mix', 'oak', 'oak', 'mix', 'palm', 'mix'];
  for (let i = 0; i < 3800; i++) {
    const u = r() * ARC, v = r() < .66 ? -1.6 - r() * 12 : 1.6 + r() * 9, z = zone(u / R, .5, .5001), k = DENS[z[2] ? z[1] : z[0]]; if (!k || k === 'corn') continue; const kind = k === 'mix' ? (r() < .5 ? 'pine' : 'oak') : k === 'oak' && r() < .12 ? 'pine' : k;
    const b = v > 0 && v < 6 || r() < .2; if (v > 0 && (r() < .5 || v < 2.3)) continue; const h = ok(u, v, k === 'pine' ? .85 : 1.35); if (h === null) continue; used.push([u, v]); sets[b ? 'bush' : kind].push([u, v, h, (b ? .9 : .82) + r() * .65, r() * 6]); if (used.length > 430) break;
  }
  for (let i = 0; i < 26; i++) for (let j = 0; j < 6; j++) { const u = 5 * GAP + SHIFT - 4.4 + i * .34, v = -3.95 - j * .42; if (Math.floor((u + 60) / 4.6) % 2) continue; const h = ok(u, v, .1); if (h !== null) sets.corn.push([u + (r() - .5) * .08, v, h, .95 + r() * .3, r() * 6]); }
  const LEAF = ['#5cc05a', '#6fce62', '#4fb35c', '#8ad465'], RED = ['#f59a3c', '#f0703a', '#ffc23f'];
  for (const [k, all] of Object.entries(sets)) { const g = G[k].geo(); for (let part = 0; part < N; part++) {
    const list = all.filter(q => Math.floor(((q[0] % ARC + ARC) % ARC) / GAP) % N === part); if (!list.length) continue; const m = new T.InstancedMesh(g, PAINT, list.length), ink = new T.InstancedMesh(g, INK, list.length); m.castShadow = m.receiveShadow = true;
    list.forEach(([u, v, h, s, y], i) => { place(O, u, v, h - .03); O.rotateY(y); O.scale.setScalar(s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); const zc = zone(u / R, .5, .5001), id = zc[2] ? zc[1] : zc[0]; m.setColorAt(i, new T.Color(k === 'oak' || k === 'bush' ? ((id < 3 || id === 7) && r() < .38 && k === 'oak' ? RED[i % 3] : LEAF[i % 4]) : '#ffffff')); });
    ink.instanceMatrix = m.instanceMatrix; ink.raycast = () => {}; m.frustumCulled = ink.frustumCulled = false; O.scale.setScalar(1); world.add(m, ink); CHUNKS.push([(part + .5) * GAP / R, m, ink]);
  } }
}
