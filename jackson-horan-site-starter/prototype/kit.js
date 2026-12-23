// Toon toolkit. Smooth shapes, soft two-tone shading, coloured ink lines, windows that light up at night.
const T = THREE, R = 21.5, WEST = -1, TAU = Math.PI * 2, N = STORY.stops.length, ARC = TAU * R, GAP = ARC / N;
const $ = (s, r = document) => r.querySelector(s), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const rng = s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const CALM = matchMedia('(prefers-reduced-motion:reduce)').matches;
const uNight = { value: 0 }, uTime = { value: 0 }, uPx = { value: .0018 };
const ticks = [], picks = [];

const ramp = (() => {
  const n = 64, d = new Uint8Array(n * 3);
  for (let i = 0; i < n; i++) { const x = i / (n - 1), v = lerp(lerp(.6, .7, smooth(.28, .36, x)), 1, smooth(.53, .6, x)); d.set([v * 255 * .98, v * 255 * .985, Math.min(255, v * 255 * 1.02 + (1 - v) * 34)], i * 3); }
  const t = new T.DataTexture(d, n, 1, T.RGBFormat); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t;
})();
function toon(extra = {}, land) {
  const m = new T.MeshToonMaterial({ gradientMap: ramp, vertexColors: !land, ...extra });
  m.onBeforeCompile = s => {
    s.uniforms.uNight = uNight; s.uniforms.uTime = uTime; if (land) Object.assign(s.uniforms, land.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float glow; varying float vGlow;\n${land ? land.vHead : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = glow;\n${land ? land.vMain : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uNight, uTime; varying float vGlow;\n${land ? land.fHead : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${land ? land.fMain : ''}`)
      .replace('#include <dithering_fragment>', `float rim = 1. - max(dot(normalize(vViewPosition), normal), 0.);
        gl_FragColor.rgb += smoothstep(.66, .8, rim) * ${land ? '.0' : '.09'} * (1. - uNight * .4);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .83, .42), vGlow * uNight);`);
  };
  if (land) m.customProgramCacheKey = () => land.key;
  return m;
}
const PAINT = toon();
const INK = new T.ShaderMaterial({
  side: T.BackSide, uniforms: { uPx, uNight },
  vertexShader: `attribute vec3 aN; attribute vec3 color; uniform float uPx, uNight; varying vec3 c;
    void main() { mat4 m = modelViewMatrix;
    #ifdef USE_INSTANCING
      m = m * instanceMatrix;
    #endif
      vec4 p = m * vec4(position, 1.); p.xyz += normalize(mat3(m) * aN) * uPx * -p.z; c = color * vec3(.36, .3, .42) * (1. - uNight * .35); gl_Position = projectionMatrix * p; }`,
  fragmentShader: 'varying vec3 c; void main() { gl_FragColor = vec4(c, 1.); }'
});

// --- smooth primitives
function rb(w, h, d, r = .06) { // rounded box
  r = Math.min(r, w / 2, h / 2, d / 2); const big = Math.max(w, h, d) > 1.15, n0 = big ? 5 : 3, g = new T.BoxGeometry(1, 1, 1, n0, n0, n0), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = V(), q = V();
  const map = (u, k) => { const i = Math.round((u + .5) * n0); return (big ? [-k, -k + r * .3, -k + r, k - r, k - r * .3, k] : [-k, -k + r, k - r, k])[i]; };
  for (let i = 0; i < p.count; i++) { v.set(map(p.getX(i), H[0]), map(p.getY(i), H[1]), map(p.getZ(i), H[2])); q.set(clamp(v.x, -H[0] + r, H[0] - r), clamp(v.y, -H[1] + r, H[1] - r), clamp(v.z, -H[2] + r, H[2] - r)); const o = v.clone().sub(q); if (o.lengthSq() < 1e-9) o.fromBufferAttribute(n, i); o.normalize(); p.setXYZ(i, q.x + o.x * r, q.y + o.y * r, q.z + o.z * r); n.setXYZ(i, o.x, o.y, o.z); }
  return g;
}
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = Math.max(a, b) < .1 ? 10 : Math.max(a, b) < .4 ? 18 : 26) => new T.CylinderGeometry(a, b, h, n), sph = (r, a = r < .12 ? 12 : r < .3 ? 16 : 22, b = r < .12 ? 8 : r < .3 ? 11 : 15) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 24) => new T.ConeGeometry(r, h, n), tor = (r, t, a = TAU, n = 40) => new T.TorusGeometry(r, t, 10, n, a), plane = (w, h) => new T.PlaneGeometry(w, h), dome = r => new T.SphereGeometry(r, 24, 12, 0, TAU, 0, Math.PI / 2), disc = (r, n = 32) => new T.CircleGeometry(r, n);
function lathe(pts, n = 24, a = 0, l = TAU) {
  const g = new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n, a, l), p = g.attributes.position, m = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i++) s += p.getX(i) * m.getX(i) + p.getZ(i) * m.getZ(i);
  if (s < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } for (let i = 0; i < m.count; i++) m.setXYZ(i, -m.getX(i), -m.getY(i), -m.getZ(i)); } return g;
}
const cap = (r, l) => { const p = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; p.push([Math.max(.0005, Math.cos(a) * r), -l / 2 + Math.sin(a) * r]); } for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; p.push([Math.max(.0005, Math.cos(a) * r), l / 2 + Math.sin(a) * r]); } return lathe(p, r < .06 ? 10 : 16); };
const extrude = (pts, d) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))), g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

const O = new T.Object3D(), UP = V(0, 1, 0);
class Kit {
  p = []; n = []; c = []; s = []; g = [];
  add(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], sc = 1, glow = 0) { O.position.set(...pos); O.rotation.set(...rot); Array.isArray(sc) ? O.scale.set(...sc) : O.scale.setScalar(sc); O.updateMatrix(); return this.raw(geo, color, O.matrix, glow); }
  raw(geo, color, m, glow = 0) {
    const q = geo.index ? geo.toNonIndexed() : geo.clone(); if (m) q.applyMatrix4(m); const P = q.attributes.position, M = q.attributes.normal, key = new Map(), K = i => `${P.getX(i) * 500 | 0},${P.getY(i) * 500 | 0},${P.getZ(i) * 500 | 0}`;
    for (let i = 0; i < P.count; i++) { const k = K(i), o = key.get(k) || V(); o.x += M.getX(i); o.y += M.getY(i); o.z += M.getZ(i); key.set(k, o); }
    const fix = typeof color === 'function' ? null : new T.Color(color);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), o = key.get(K(i)), l = o.length() || 1, k = fix || color(x, y, z); this.p.push(x, y, z); this.n.push(M.getX(i), M.getY(i), M.getZ(i)); this.s.push(o.x / l, o.y / l, o.z / l); this.c.push(k.r, k.g, k.b); this.g.push(glow); }
    return this;
  }
  rod(a, b, r, color, glow = 0, n = 10) { const p = V(...a), q = V(...b), d = q.clone().sub(p), l = d.length(), m = new T.Matrix4().compose(p.add(q).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(UP, d.normalize()), V(1, 1, 1)); return this.raw(cyl(r, r, l, n), color, m, glow); }
  geo() { const b = new T.BufferGeometry(), f = (k, a, n) => b.setAttribute(k, new T.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('aN', this.s, 3); f('color', this.c, 3); f('glow', this.g, 1); return b; }
  mesh(ink = true, mat = PAINT) { const o = new T.Group(), g = this.geo(), m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; o.add(m); if (ink) { const i = new T.Mesh(g, INK); i.raycast = () => {}; o.add(i); } return o; }
}
// put something on the planet. u runs west along the road (right to left), v is distance from it (toward us is positive)
const dir = (a, t) => V(Math.cos(t) * Math.sin(a) * WEST, Math.cos(t) * Math.cos(a), Math.sin(t));
const place = (o, u, v, h = 0) => { const a = u / R, t = v / R; o.position.copy(dir(a, t)).multiplyScalar(R + h); o.quaternion.setFromAxisAngle(V(0, 0, 1), -a * WEST).multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), t)); return o; };

function sign(w, h, draw, lit = 1) { // a picture painted on a canvas
  const c = document.createElement('canvas'), k = 200; c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); draw(x, w, h);
  const t = new T.CanvasTexture(c); t.anisotropy = 8; const m = new T.Mesh(plane(w, h), new T.MeshBasicMaterial({ map: t, transparent: true })); m.lit = lit; return m;
}
const words = (txt, bg, fg, size = .6, font = 'Gabarito') => (x, w, h) => { x.fillStyle = bg; x.beginPath(); x.roundRect(0, 0, w, h, Math.min(w, h) * .12); x.fill(); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = h * size; x.font = `800 ${f}px "${font}", sans-serif`; f = Math.min(f, f * w * .88 / x.measureText(txt).width); x.font = `800 ${f}px "${font}", sans-serif`; x.fillText(txt, w / 2, h * .53); };
function person(k, x, y, z, top, { skin = '#e8b48c', hair = '#4a2c20', legs = '#2c3a66', s = 1, up = 0 } = {}) {
  const S = s, a = (g, c, p, r, q) => k.add(g, c, [x + p[0] * S, y + p[1] * S, z + p[2] * S], r, Array.isArray(q) ? q.map(v => v * S) : S * (q || 1));
  for (const o of [-.07, .07]) a(cap(.05, .24), legs, [o, .17, 0]); a(cap(.12, .2), top, [0, .52, 0], [0, 0, 0], [1, 1, .8]); a(sph(.15), skin, [0, .87, 0]); a(new T.SphereGeometry(.163, 18, 10, 0, TAU, 0, 1.55), hair, [0, .89, -.02], [-.3, 0, 0]);
  for (const o of [-.055, .055]) a(sph(.019, 8, 6), '#2a1a18', [o, .87, .145]); a(cap(.038, .2), top, [-.17, .5, 0], [0, 0, -.3]); up ? a(cap(.038, .22), skin, [.2, .74, 0], [0, 0, -.5]) : a(cap(.038, .2), top, [.17, .5, 0], [0, 0, .3]);
}
