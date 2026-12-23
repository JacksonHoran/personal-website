// The ride. Autopilot, camera, sky, captions and panels.
{
  const cv = $('#world'), sky = $('#sky'), place$ = $('#place'), intro = $('#intro'), card = $('#card'), track = $('#track'), panel = $('aside'), play = $('#play'), who = $('#who'), nameEl = $('#name'), last$ = N - 1;
  let W = 1, H = 1, ren, scene, cam, world, sun, hemi, orb, stars, rider, ready = false;
  let pos = 0, vel = 0, auto = false, goal = null, spin = -.4, map = 1, mapTo = 1, started = false, cur = -1, tilt = 0, tiltTo = 0, face = Math.PI, manual = 0;
  const S = STORY.stops, C = s => new T.Color(s), pal = S.map(s => ({ a: C(s.sky[0]), b: C(s.sky[1]), ink: C(s.ink), n: s.night || 0 })), cA = C('#fff'), cB = C('#fff'), cI = C('#fff'), hop = { t: 0 };

  function build() {
    ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 3, 260); world = new T.Group(); scene.add(world);
    hemi = new T.HemisphereLight('#ffffff', '#cfe3ff', .42); sun = new T.DirectionalLight('#fff6e4', .72); sun.position.set(-11, R + 17, 15); sun.target.position.set(0, R - 2, -1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 13, bottom: -11, near: 2, far: 60 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .045; sun.shadow.radius = 2; scene.add(hemi, sun, sun.target);
    orb = new T.Mesh(new T.CircleGeometry(1, 64), new T.MeshBasicMaterial({ color: '#fff' })); scene.add(orb);
    { const r = rng(3), q = []; for (let i = 0; i < 380; i++) q.push((r() - .5) * 200, r() * 90 - 8, -70 - r() * 20); const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q, 3)); stars = new T.Points(b, new T.PointsMaterial({ color: '#fff', size: .34, transparent: true, opacity: 0 })); scene.add(stars); }
    const { land } = buildLand(world); picks.push({ o: land, hit: () => {} }); buildPlaces(world); plant(world);
    rider = buildRider(); rider.position.set(0, R + .055, .3); rider.rotation.y = Math.PI; scene.add(rider); rider.traverse(q => q.isMesh && q.material !== INK && picks.push({ o: q, hit: () => hop.t = 1 }));
  }

  // --- captions
  const LAST = N - 1, frac = () => ((pos / GAP) % N + N) % N;
  // SPOT is where the rider rests for each stop. Joined stretches share the next stop, so he rests between them
  const own = i => S[i].joins ? i + 1 : i, SPOT = S.map((x, i) => i && S[i - 1].joins ? i - .5 : i), near = () => own(Math.round(frac()) % N);
  function fit() { const l = place$.textContent.length || 1; place$.style.fontSize = Math.min(W * .15, W * 1.7 / l, H * .235) + 'px'; }
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const link = (t, h, c = 'btn') => { const a = el('a', c, t); a.href = h; return a; };
  function fill(c) {
    card.replaceChildren(el('h2', '', c.h), el('p', 'sub', c.sub)); if (c.when) card.append(el('p', 'when', c.when));
    if (c.stats) { const d = el('dl', 'stats'); c.stats.forEach(([n, t]) => { const q = el('div'); q.append(el('dt', '', n), el('dd', '', t)); d.append(q); }); card.append(d); }
    if (c.p) card.append(el('p', 'txt', c.p)); if (c.draft) card.append(el('p', 'draft', c.draft));
    if (c.list) { const u = el('ul', 'list'); c.list.forEach(([a, b]) => { const l = el('li'); l.append(el('b', '', a), el('span', '', b)); u.append(l); }); card.append(u); }
    if (c.contact) { const a = el('div', 'acts'), b = el('button', 'dark', 'Read the résumé'); b.onclick = resume; a.append(link('Email me', 'mailto:' + STORY.email, 'btn go'), b); card.append(a, el('p', 'txt', STORY.email)); }
  }
  // only career stops sit on the timeline, scenery passes in between
  const CAREER = S.map((x, i) => i).filter(i => S[i].card);
  function caption(i) {
    cur = i; card.classList.add('out'); place$.classList.add('out');
    setTimeout(() => { if (cur !== i) return; const x = S[i]; place$.textContent = x.t; fit(); if (x.t) place$.classList.remove('out'); if (x.card) { fill(x.card); card.classList.remove('out'); } }, CALM ? 0 : 380);
    marks.forEach((b, k) => { b.setAttribute('aria-current', CAREER[k] === i); b.classList.toggle('past', CAREER[k] <= i); });
  }
  const marks = CAREER.map((i, k) => { const b = el('button'); b.append(el('span', '', S[i].short)); b.setAttribute('aria-label', 'Ride to ' + S[i].short); b.style.setProperty('--n', k < 2 ? '-16px' : k > CAREER.length - 3 ? '16px' : '0px'); b.onclick = () => go(i); track.append(b); return b; });
  const along = f => { if (f > last$ + .5) return 0; for (let k = 0; k < CAREER.length - 1; k++) { const a = SPOT[CAREER[k]], b = SPOT[CAREER[k + 1]]; if (f <= b) return (k + (f - a) / (b - a)) / (CAREER.length - 1); } return 1; };
  function go(i) { start(); shut(); const f = frac(); let d = SPOT[i] - f; pos = f * GAP; goal = pos + d * GAP; auto = i !== LAST && auto; label(); }
  const label = () => { play.textContent = auto ? 'Pause' : 'Ride'; };
  play.onclick = () => { if (auto) auto = false; else { goal = null; auto = true; if (near() === LAST && Math.abs(frac() - LAST) < .2) pos += .02; leaving = true; } label(); };
  let leaving = false;
  function start() { if (!ready) return; intro.classList.add('off'); document.body.classList.remove('intro'); mapTo = 0; if (!started) { started = true; auto = !CALM; caption(near()); } label(); }
  $('#start').onclick = start; who.onclick = () => toMap(); const toMap = () => { shut(); mapTo = 1; $('#start').textContent = 'Keep riding'; intro.classList.remove('off'); document.body.classList.add('intro'); }; $('#map').onclick = toMap; $('#read').onclick = () => resume();

  // --- panels
  function sheet(html) { panel.innerHTML = `<button class="x" aria-label="Close">×</button>${html}`; panel.classList.add('open'); panel.scrollTop = 0; $('.x', panel).onclick = shut; }
  function shut() { panel.classList.remove('open'); }
  function resume() {
    const r = STORY.resume, esc = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), job = a => a.map(o => `<article><h3>${esc(o.h)}<span>${esc(o.w)}</span></h3><p>${esc(o.o)}</p>${o.draft ? `<p class="draft">${esc(o.draft)}</p>` : ''}${o.b ? `<ul>${o.b.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</article>`).join('');
    sheet(`<h1>${esc(STORY.name)}</h1><p class="links">Chicago, Illinois<br><a href="mailto:${STORY.email}">${STORY.email}</a><br><a href="${STORY.linkedin}">linkedin.com/in/jacksonhoran</a></p>
      <h2>Education</h2>${job(r.education)}<h2>Experience</h2>${job(r.experience)}<h2>Projects</h2>${job(r.projects)}<h2>Research and leadership</h2>${job(r.leadership)}<h2>Skills</h2><ul class="tags">${r.skills.map(k => `<li>${esc(k)}</li>`).join('')}</ul><h2>Interests</h2><p style="margin-top:10px">${esc(r.interests)}</p>`);
  }
  $('#bResume').onclick = resume;

  // --- every frame
  const v3 = V(), look = V(), P0 = V(), P1 = V(), L0 = V(), L1 = V();
  function step(dt, t) {
    uTime.value = CALM ? 0 : t; const open = panel.classList.contains('open'), f0 = frac(), dStop = Math.abs(f0 - SPOT[near()]) * GAP;
    if (goal !== null) { const d = goal - pos; vel = lerp(vel, clamp(d * 1.5, -9 - Math.abs(d) * .35, 9 + Math.abs(d) * .35), 1 - Math.exp(-dt * 5)); if (Math.abs(d) < .02) { pos = goal; goal = null; vel = 0; } }
    else if (auto && started && !mapTo && !open && manual <= 0) { const v = S[near()].card ? lerp(.36, 1.8, smooth(.7, 3.2, dStop)) : 1.8; vel = lerp(vel, v, 1 - Math.exp(-dt * 1.6)); if (!leaving && Math.abs(f0 - LAST) * GAP < .12) { auto = false; label(); } if (leaving && Math.abs(f0 - LAST) * GAP > .6) leaving = false; }
    else vel *= Math.exp(-dt * (drag ? 6 : 1.9)); manual -= dt; pos += vel * dt;
    if (mapTo) spin -= CALM ? 0 : dt * .06; else { const n = Math.round(spin / TAU) * TAU; spin = lerp(spin, n, 1 - Math.exp(-dt * 2.6)); }
    map = lerp(map, mapTo, 1 - Math.exp(-dt * 2.1)); if (Math.abs(map - mapTo) < .0004) map = mapTo;
    world.rotation.z = WEST * pos / R + spin; if (MOVERS.sky) MOVERS.sky.rotation.z = WEST * (pos * .72) / R + spin + (CALM ? 0 : t * .006);
    if (Math.abs(vel) > .05) face = vel < 0 ? 0 : Math.PI; rider.head.rotation.y = lerp(rider.head.rotation.y, face ? .82 : -.82, 1 - Math.exp(-dt * 7)); rider.rotation.y = lerp(rider.rotation.y, face, 1 - Math.exp(-dt * 7)); rider.pedal(Math.abs(vel) * dt); rider.head.rotation.x = CALM ? 0 : Math.sin(t * .9) * .05; hop.t = Math.max(0, hop.t - dt * 1.6); rider.position.y = R + .055 + Math.sin(hop.t * Math.PI) * 1.1; rider.rotation.z = Math.sin(hop.t * TAU) * .22;
    for (const k of ticks) k(dt, t);
    for (const [a, ...o] of CHUNKS) { const on = map > .02 || Math.cos(a + world.rotation.z) > .62; for (const q of o) q.visible = on; }

    // chapter
    if (started) { const i = near(); if (i !== cur) caption(i); $('#fill').style.width = clamp(along(f0), 0, 1) * 100 + '%'; }

    // sky and light
    const i = Math.floor(f0), j = (i + 1) % N, q = smooth(.28, .72, f0 - i); cA.copy(pal[i].a).lerp(pal[j].a, q); cB.copy(pal[i].b).lerp(pal[j].b, q); cI.copy(pal[i].ink).lerp(pal[j].ink, q); let n = lerp(pal[i].n, pal[j].n, q) * (1 - map * .7);
    sky.style.background = `linear-gradient(#${cA.getHexString()},#${cB.getHexString()} 74%)`; place$.style.color = who.style.color = '#' + cI.getHexString(); uNight.value = n; stars.material.opacity = n; sun.intensity = lerp(.72, .34, n); hemi.intensity = lerp(.42, .46, n); sun.color.set('#fff6e4').lerp(cC, n); hemi.color.set('#ffffff').lerp(cD, n);

    // camera
    tilt = lerp(tilt, tiltTo, 1 - Math.exp(-dt * 2.5)); const as = W / H, tall = as < .9, k = map * map * (3 - 2 * map), d = tall ? 29 : 23.5, half = Math.tan(cam.fov * Math.PI / 360);
    P0.set(tilt * 1.6, R + 6.6, d); L0.set(tilt * .3, R + (tall ? -.6 : .55), 0); const far = (R + 7.4) / half / Math.min(1, as * .98); P1.set(0, 0, far); L1.set(0, 0, 0); P0.lerp(P1, k); look.copy(L0).lerp(L1, k); cam.position.copy(P0); cam.lookAt(look); uPx.value = 2 * half / H * lerp(1.9, 1.2, k) * (H < 560 ? .85 : 1);
    v3.set(lerp(tall ? .6 : .74, .8, k), lerp(tall ? .42 : .3, .5, k), .5).unproject(cam).sub(cam.position).normalize(); const od = lerp(70, 190, k); orb.position.copy(cam.position).addScaledVector(v3, od); orb.quaternion.copy(cam.quaternion); orb.scale.setScalar(od * .062 * clamp(as, .55, 1)); orb.material.color.set('#ffffff').lerp(cE, .35); cam.updateMatrixWorld();
    place$.style.visibility = map > .3 ? 'hidden' : ''; ren.render(scene, cam);
  }
  const cC = C('#8fa6ff'), cD = C('#7f8bff'), cE = C('#fff0a8');
  let last = 0; const frame = t => { requestAnimationFrame(frame); if (document.hidden) { last = t; return; } const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (!window.__hold) step(dt, t / 1000); };

  // --- hands on
  let drag = null; const ray = new T.Raycaster(), m = new T.Vector2();
  const aim = e => { m.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (e.pointerType === 'mouse') tiltTo = m.x; };
  cv.onpointerdown = e => { if (!ready) return; aim(e); drag = { x: e.clientX, d: 0, t: performance.now() }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} };
  cv.onpointermove = e => { aim(e); if (!drag) return; const dx = e.clientX - drag.x; drag.x = e.clientX; drag.d += Math.abs(dx); if (drag.d < 6) return; cv.style.cursor = 'grabbing'; if (mapTo) { spin -= dx * .006; return; } const u = dx * (2 * Math.tan(cam.fov * Math.PI / 360) * 24 / H), now = performance.now(); goal = null; pos += u; vel = lerp(vel, clamp(u / Math.max(.008, (now - drag.t) / 1000), -14, 14), .3); drag.t = now; manual = 1.6; };
  cv.onpointerup = e => { const was = drag; drag = null; cv.style.cursor = ''; if (!was || was.d >= 6) return; if (panel.classList.contains('open')) return shut(); ray.setFromCamera(m, cam); const h = ray.intersectObjects(picks.map(p => p.o)).find(h => h.object.visible); if (!h) return; const p = picks.find(p => p.o === h.object); if (mapTo && p.stop !== undefined) return go(p.stop); if (!mapTo) p.hit(h.point); }; cv.onpointercancel = () => drag = null;
  addEventListener('wheel', e => { if (e.target.closest('aside') || !started || mapTo) return; e.preventDefault(); goal = null; manual = 1.4; vel = clamp(vel + (e.deltaY + e.deltaX) * .011, -13, 13); }, { passive: false });
  addEventListener('keydown', e => { if (e.key === 'Escape') shut(); const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d && started && !mapTo) { const f = goal !== null ? goal / GAP : frac(), to = d > 0 ? CAREER.find(i => SPOT[i] > f + .1) : CAREER.filter(i => SPOT[i] < f - .1).pop(); if (to !== undefined) go(to); } });

  nameEl.textContent = who.textContent = STORY.name; $('#line').textContent = STORY.role; $('#li').href = STORY.linkedin; $('#em').href = 'mailto:' + STORY.email;

  const size = () => { W = innerWidth; H = innerHeight; if (!ren) return; ren.setPixelRatio(Math.min(2, devicePixelRatio || 1)); ren.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); fit(); }; addEventListener('resize', size);
  document.body.classList.add('intro');
  const boot = d => {
    const fonts = Promise.race([Promise.all(['800 20px Gabarito', '600 20px "Instrument Sans"', '700 20px "Instrument Sans"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
    fonts.then(() => new Promise(r => setTimeout(r, 30))).then(() => { try { build(); } catch (e) { console.error(e); $('#start').textContent = '3D is not available here'; resume(); return; } ready = true; size(); const b = $('#start'); b.disabled = false; b.textContent = 'Start the ride'; if (d?.started) { pos = d.pos || 0; start(); } requestAnimationFrame(frame); window.__ride = { step, go, start, set: u => { pos = u * GAP; vel = 0; goal = null; auto = false; map = mapTo = 0; spin = 0; }, info: () => ren.info.render }; });
  };
  window.claude?.hot?.snapshot?.(() => ({ started, pos }));
  if (!window.THREE) { $('#start').textContent = '3D is not available here'; resume(); } else window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
