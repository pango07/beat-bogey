// Runs the two 3D views: Tabletop and Behind the ball. It draws what the app tells it and works out no yardages of its own.
// Nothing here runs until the numbers are on screen, and nothing redraws unless something moved.
import { dist, lineLength, pointAlong, pointInPolygon } from '../core/geo.ts';
import { loadScene, sceneForHole } from '../core/scene.ts';
import { teeSpot } from '../core/tees.ts';
import { range } from './view.ts';
import { readPart } from './saved.ts';

const YD = 0.9144, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const breathe = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
type World3D = typeof import('./world.ts');
let lib: World3D | null = null; // the 3D library comes with world.ts, and only once somebody opens a 3D view

export class Scene3D {
  declare H: any; declare Hh: any; declare W: any; declare anim: any; declare boxes: any; declare building: any; declare cancel: any; declare dpr: any; declare eye: any; declare files: any; declare frameMs: any; declare frames: any; declare gl: any; declare intro: any; declare look: any; declare miniCanvas: any; declare on: any; declare orbit: any; declare pic: any; declare renderer: any; declare s: any; declare sig: any; declare size: any; declare slow: any; declare slowNote: any; declare tags: any; declare w: any; declare worlds: any;
  /** on: { ready, target(p), me(p), fail(why), flown, change } */
  constructor(gl, tags, mini, on) {
    Object.assign(this, { gl, tags, miniCanvas: mini, on, files: {}, worlds: {}, orbit: null, look: { yaw: 0, pitch: 0, zoom: 1 }, dpr: Math.min(2, devicePixelRatio || 1), slow: [], s: null, anim: null });
    gl.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.drop(); this.on.fail('lost'); });
    this.touch();
  }
  /** What turns the scene into pixels. test-gps.html?soft=1 puts a slow one here for a browser with no graphics chip. */
  paints() { return new lib.WebGLRenderer({ canvas: this.gl, antialias: true, alpha: true, powerPreference: 'low-power' }); }
  drop() { this.intro = null; this.cancel?.(); this.cancel = null; for (const k in this.worlds) this.worlds[k].free(); this.worlds = {}; this.pic = null; this.renderer?.dispose(); this.renderer = null; this.sig = ''; }
  /** A hole was given another green: build what's shown again. */
  forget() { this.cancel?.(); this.cancel = this.building = this.H = this.pic = this.w = null; for (const k in this.worlds) this.worlds[k].free(); this.worlds = {}; this.reset(); }
  reset() { this.orbit = null; this.look = { yaw: 0, pitch: 0, zoom: 1 }; this.eye = null; this.sig = ''; }
  get zoomed() { return this.s?.view === 'behind' ? this.look.zoom > 1.02 || this.look.yaw || this.look.pitch : (this.orbit?.zoom || 1) > 1.02 || !!this.orbit?.turned; }

  /** Get a hole ready. Returns its world if it's there now; otherwise starts building it and calls on.ready later. */
  world(pack, n, kind, flat) {
    const key = [pack.id, n, kind, flat].join(); if (this.worlds[key]) return this.worlds[key];
    if (this.building === key) return null; this.cancel?.();
    let stop = false; this.building = key; this.cancel = () => { stop = true; if (this.building === key) this.building = null; };
    this.make(pack, n, kind, flat, key, () => stop).then((w) => { if (!w) return; this.building = null; this.worlds[key] = w; this.on.ready(); }, (e) => { if (stop) return; this.building = null; console.warn(e); this.drop(); this.on.fail('broken'); });
    return null;
  }
  async make(pack, n, kind, flat, key, cancelled) {
    await breathe(); // let the yardages reach the screen first
    const { World, paintGround } = (lib ||= await import('./world.ts')); if (cancelled()) return null;
    const f = pack.scene, scene = await (this.files[f] ||= Promise.all(['ground', 'trees'].map((k) => readPart(pack.from, k))).then(([g, t]) => loadScene(g, t.trees)).catch((e) => { delete this.files[f]; throw e; })); if (cancelled()) return null;
    for (const k in this.worlds) if (!k.startsWith([pack.id, n].join() + ',') || !k.endsWith(String(flat))) { this.worlds[k].free(); delete this.worlds[k]; }
    if (!this.renderer) this.renderer = this.paints();
    const H = this.H?.key === [pack.id, n].join() ? this.H : (this.H = Object.assign(sceneForHole(scene, pack, n), { key: [pack.id, n].join() })), pk = H.key + flat;
    if (this.pic?.key !== pk) { await breathe(); if (cancelled()) return null; this.pic = { key: pk, cv: paintGround(H, flat) }; await breathe(); if (cancelled()) return null; }
    return World.build(this.renderer, H, this.pic.cv, { slab: kind === 'table', lift: flat ? 0 : kind === 'table' ? 1.6 : 1, cancelled });
  }

  /**
   * s: { view, pack, hole, me, live, onHole, goal, aimed, pin, hazards, wind, tour, ring, call, left, dark, tag }
   * Returns false when the 3D isn't ready yet, so the app can show the flat map meanwhile.
   */
  draw(s) {
    this.s = s; const fly = this.anim?.fly, w = this.world(s.pack, s.hole.n, s.view === 'tabletop' && !fly ? 'table' : 'land', s.tour); if (!w) return false;
    const r = this.gl.parentElement.getBoundingClientRect(); this.W = Math.round(r.width); this.Hh = Math.round(r.height); if (!this.W) return true;
    // Only draw when the picture would differ.
    const o = this.orbit, q = (p) => (p ? p.map((v) => Math.round(v * 2)).join() : ''), sig = [w.scene.uuid, this.W, this.Hh, this.dpr, s.view, q(s.me), s.live, s.onHole, q(s.goal), s.aimed, q(s.pin), s.tag, s.left, Math.round((s.wind?.from ?? -1) / 5), s.dark, q(s.call?.to), s.ball, s.shots && [...s.shots.pts.map(q), q(s.shots.live?.to), s.shots.list.map((v) => v.skip)].join(), s.hazards.map((h) => range(h, '-')).join(), o && [o.az, o.tilt, o.zoom, q(o.mid)], Object.values(this.look), this.intro].join('|');
    if (!this.anim && !this.intro && sig === this.sig) return true; this.sig = sig; const t0 = performance.now();
    if (w.width !== this.W || w.height !== this.Hh || this.size !== [this.W, this.Hh, this.dpr].join()) { w.size(this.W, this.Hh, this.dpr); this.size = [this.W, this.Hh, this.dpr].join(); }
    this.gl.parentElement.style.background = s.dark ? '#10160f' : w.slab ? 'linear-gradient(#c9e1ec,#eef4e4 75%)' : '#d9ecf5'; if (s.wind) w.wind(s.wind.from);
    const pin = s.pin || s.hole.green.center; if (w.at !== pin) w.setPin(pin);
    this.w = w; if (w.slab && !fly && !w.met) { w.met = true; if (!still && !(this.frameMs > 40) && !s.sim) this.intro = performance.now(); }
    const seen = new Set(), tag = (...a: Parameters<Scene3D['tag']>) => { seen.add(a[0]); this.tag(...a); };
    if (fly) this.flyFrame(w, s, tag); else if (w.slab) this.tableFrame(w, s, tag); else this.ballFrame(w, s, tag);
    for (const t of this.tags.children) if (!seen.has(t.id.slice(2))) t.hidden = true;
    requestAnimationFrame(() => this.pace(performance.now() - t0)); this.frames = (this.frames || 0) + 1;
    this.miniCanvas.hidden = s.view !== 'behind' || !!fly; if (!this.miniCanvas.hidden) this.mini(w, s);
    return true;
  }

  /* ---- cameras ---- */
  tableFrame(w, s, tag) {
    const h = s.hole, tee = h.line[0], g = h.green.center, W = this.W, H = this.Hh, pin = s.pin || g, HH = w.H;
    const o = (this.orbit ||= { az: Math.atan2(g[0] - tee[0], g[1] - tee[1]) + (W > H * 1.2 ? 0.75 : 0.22), tilt: 0.86, zoom: 1, mid: null });
    const pts = (w.edge ||= HH.slab.flatMap((q) => { const t = w.pos(...q); return [t, new lib.Vector3(t.x, w.bottom, t.z)]; })), c = (w.centre ||= new lib.Box3().setFromPoints(pts).getCenter(new lib.Vector3()));
    const aim = new lib.Vector3(), put = (d, at, spin = 0) => { const az = o.az + spin; w.cam.position.set(at.x - Math.sin(az) * Math.sin(o.tilt) * d, at.y + Math.cos(o.tilt) * d, at.z + Math.cos(az) * Math.sin(o.tilt) * d); w.cam.up.set(0, 1, 0); w.cam.lookAt(at); w.cam.updateMatrixWorld(); };
    const key = [w.scene.uuid, W, H, o.az, o.tilt].join(); if (o.key !== key) {
      w.cam.clearViewOffset(); let lo = 60, hi = 3600, m; const ext = () => { let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const q of pts) { const p = w.screen(q); a = Math.min(a, p.x); b = Math.max(b, p.x); e = Math.min(e, p.y); f = Math.max(f, p.y); } return [a, b, e, f]; };
      const room = [W - 24, H - 112]; for (let i = 0; i < 18; i++) { const d = (lo + hi) / 2; put(d, c); m = ext(); m[1] - m[0] < room[0] && m[3] - m[2] < room[1] ? (hi = d) : (lo = d); }
      put(hi, c); m = ext(); Object.assign(o, { key, d: hi, off: [(m[0] + m[1] - W) / 2, (m[2] + m[3] - (H + 60)) / 2] });
    }
    // Zooming in slides the view from the whole piece onto the spot you care about.
    const k = clamp((o.zoom - 1) / 0.7, 0, 1); aim.copy(c); if (o.mid) aim.lerp(w.pos(...o.mid), k);
    w.cam.setViewOffset(W, H, o.off[0] * (1 - k), o.off[1] * (1 - k), W, H);
    let rest = 0; if (this.intro) { const t = Math.min(1, (performance.now() - this.intro) / 700); rest = (1 - t) ** 3; if (t >= 1) this.intro = null; requestAnimationFrame(() => this.on.change()); } // a new hole swings into place
    put((o.d / o.zoom) * (1 + rest * 0.5), aim, rest * -0.7); w.openView([0, 0], -1e9);

    const p = s.me, here = w.h.has(p) && pointInPolygon(p, HH.slab), n = 24, run = (a, b) => w.ground(Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]), 1.2), L = h.length, full = dist(s.goal, pin) < 2;
    w.line('play', here ? run(p, s.goal) : null, 3.5, 0xffffff); w.line('rest', full ? null : run(s.goal, pin), 3, 0xffffff, 0.75);
    w.line('ring', s.tour ? null : w.ground(w.circle(s.goal, s.ring)), 4.5, 0xff5b1f); w.line('dot', w.ground(w.circle(s.goal, 1.2 / Math.sqrt(o.zoom), 12), 1), 5, 0x000000); w.line('arc', here && !s.tour ? w.flight(p, s.goal) : null, 3, 0xff5b1f);
    w.line('you2', here ? w.ground(w.circle(p, 6 / o.zoom ** 0.7, 20), 1) : null, 10, 0xffffff); w.line('you', here ? w.ground(w.circle(p, 6 / o.zoom ** 0.7, 20), 1) : null, 6, s.ball ? 0x0b1f17 : s.live ? 0x0b57d0 : 0x000000); this.marks(w, s); this.trail(w, s);
    for (const y of [100, 150, 200]) {
      const m = y * YD, ok = dist(p, pin) > m + 11 && L > m + 23; let q = null; if (ok) for (let a = L; a > 0; a -= 3) { const t = pointAlong(h.line, a); if (dist(t, g) >= m) { q = t; break; } }
      const a = q && Math.atan2(q[1] - g[1], q[0] - g[0]), l = q && Array.from({ length: 11 }, (_, i) => [g[0] + m * Math.cos(a + (i / 5 - 1) * (22 / m)), g[1] + m * Math.sin(a + (i / 5 - 1) * (22 / m))]);
      w.line('r' + y, q ? w.ground(l, 1) : null, 2.5, 0x000000, 0.75);
    }
    w.draw(); this.boxes = this.buttons(); const T = w.screen(w.pos(...s.goal)), F = w.screen(w.pos(...pin).setY(w.pos(...pin).y + w.flagTop)), R = (s.tour ? 6 : s.ring) * this.pxPerM(w, s.goal);
    if (!full) { tag('ring', T, s.tag, 'ring', Math.max(16, R * 0.75)); tag('pin', F, `${s.left}<small>left</small>`, '', -4); }
    if (here) this.boxes.push(this.around(w.screen(w.pos(...p)), 16));
    for (const y of [100, 150, 200]) { const l = w.lines['r' + y]; if (l?.visible) tag('r' + y, w.screen(l.pts[10]), y, 'arc', 0, true); }
    s.shots?.list.slice(-6).forEach((v, i) => { const m = [(v.from[0] + v.to[0]) / 2, (v.from[1] + v.to[1]) / 2]; if (!v.skip && w.h.has(m)) tag('s' + i, w.screen(w.pos(...m)), `${v.about ? '~' : ''}${Math.round(v.d / YD)}`, 'shot', 0, true); });
    this.hazardTags(w, s, tag);
  }
  ballFrame(w, s, tag) {
    // Hold the picture still until you've moved a few steps, so GPS noise doesn't shake it.
    const from = w.h.has(s.me) && s.onHole ? s.me : teeSpot(s.hole); if (!this.eye || this.eye.w !== w || dist(this.eye.p, from) > (s.steady ? 3 : 0)) this.eye = { w, p: from };
    const p = this.eye.p, t = s.goal, D = Math.max(20, dist(p, t)), v = this.look, b = w.pos(...p), T = w.pos(...t), dir = Math.atan2(t[0] - p[0], t[1] - p[1]) + v.yaw, f = [Math.sin(dir), Math.cos(dir)], back = Math.min(29 + D * 0.035, 12 + D * 0.6), up = Math.min(11 + D * 0.028, 7 + D * 0.12) + v.pitch * 24, side = 4.5, C = w.cam;
    C.fov = 46 / v.zoom; C.updateProjectionMatrix(); C.position.set(b.x - f[0] * back + f[1] * side, 0, b.z + f[1] * back + f[0] * side); const gx = [C.position.x + w.c[0], w.c[1] - C.position.z]; C.position.y = Math.max(b.y, w.h.has(gx) ? w.pos(...gx).y : b.y) + up;
    const A = new lib.Vector3(b.x + f[0] * D, T.y + D * (0.02 - v.pitch * 0.12), b.z - f[1] * D), k = clamp((v.zoom - 1) / 0.7, 0, 1); if (k) A.y = lerp(A.y, T.y, k); C.up.set(0, 1, 0); C.lookAt(A); w.openView(f, back + 3);
    const pin = s.pin || s.hole.green.center, full = dist(t, pin) < 2, a = this.anim, there = from === s.me;
    w.line('arc', s.tour && !a ? null : w.flight(p, a ? a.land : t, a ? a.t : 1), 4.5, 0xffffff, 0.95); w.line('aim', w.ground(Array.from({ length: 81 }, (_, i) => [lerp(p[0], t[0], i / 80), lerp(p[1], t[1], i / 80)]), 0.4), 2.5, 0xff5b1f, 0.9, false);
    w.line('ring', s.tour ? null : w.ground(w.circle(t, s.ring)), 4.5, 0xff5b1f); w.line('dot', w.ground(w.circle(t, s.tour ? 2 : 0.8, 12), 0.6), 5, s.tour ? 0xff5b1f : 0x000000); w.line('you', there ? w.ground(w.circle(s.me, 0.9, 14), 0.5) : null, 5, 0xffffff); this.marks(w, s);
    w.draw(); this.boxes = this.buttons(); const F = w.screen(w.pos(...pin).setY(w.pos(...pin).y + w.flagTop));
    if (!full) { tag('ring', w.screen(w.pos(...t)), s.tag, 'ring', 18); tag('pin', F, `${s.left}<small>left</small>`, '', -4); }
    if (!a) this.hazardTags(w, s, tag);
  }
  flyFrame(w, s, tag) {
    const h = s.hole, L = lineLength(h.line), smooth = (d) => { let x = 0, y = 0; for (let i = -4; i <= 4; i++) { const q = pointAlong(h.line, clamp(d + i * 14, 0, L)); x += q[0] / 9; y += q[1] / 9; } return [x, y]; };
    const t = this.anim.t, e = t * t * (3 - 2 * t), d = -34 + (L - 12) * e, p = smooth(Math.max(0, d)), A = w.pos(...smooth(Math.min(L, d + 95))), g = w.pos(...h.green.center), P = w.pos(...p), C = w.cam.position; C.set(P.x, 0, P.z); w.cam.fov = 46; w.cam.updateProjectionMatrix();
    if (d < 0) { const q = smooth(20), z = smooth(0), l = dist(z, q) || 1; C.x -= ((q[0] - z[0]) / l) * -d; C.z += ((q[1] - z[1]) / l) * -d; }
    C.y = P.y + lerp(24, 17, e); A.lerp(g, clamp((e - 0.7) / 0.3, 0, 1)); w.cam.up.set(0, 1, 0); w.cam.lookAt(A.x, A.y + 2, A.z); const l = Math.hypot(A.x - C.x, A.z - C.z) || 1; w.openView([(A.x - C.x) / l, -(A.z - C.z) / l], 26);
    for (const k in w.lines) w.lines[k].visible = false; w.draw(); this.boxes = this.buttons(); const pin = s.pin || h.green.center; tag('pin', w.screen(w.pos(...pin).setY(w.pos(...pin).y + w.flagTop)), String(Math.round(dist([C.x + w.c[0], w.c[1] - C.z], pin) / YD)), '', -6);
  }
  /** The ring of a shot you've called and not measured yet. */
  marks(w, s) { w.line('call', s.call ? w.ground(w.circle(s.call.to, s.call.ring)) : null, 5, 0xff7a1a); }
  /** The shots you've hit on this hole, and the one on its way. */
  trail(w, s) {
    const T = s.shots, run = (a, b) => (a && b && w.h.has(a) && w.h.has(b) ? w.ground(Array.from({ length: 17 }, (_, i) => [lerp(a[0], b[0], i / 16), lerp(a[1], b[1], i / 16)]), 1.3) : null), put = (id, pts, on) => { w.line(id + 'e', pts, on ? 7 : 5, 0x0b1f17); w.line(id, pts, on ? 4 : 2.5, 0xff6618); };
    const list = T?.list.slice(-6) || []; for (let i = 0; i < 6; i++) put('s' + i, list[i] && !list[i].skip ? run(list[i].from, list[i].to) : null, true); put('sl', T?.live ? run(T.live.from, T.live.to) : null, false);
  }
  pxPerM(w, p) { const a = w.pos(...p), b = a.clone().add(new lib.Vector3(Math.cos(this.orbit?.az || 0), 0, Math.sin(this.orbit?.az || 0))), A = w.screen(a), B = w.screen(b); return Math.hypot(A.x - B.x, A.y - B.y); }

  /* ---- labels ---- */
  /** Where the buttons are, so no yardage hides under one. */
  buttons() { const o = this.gl.getBoundingClientRect(); return [...document.querySelectorAll('#hud button, #hud #gps, #hud #say, #base button, .step, #mini')].map((e) => e.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - o.left, r.top - o.top, r.width, r.height]); }
  around(p, r) { return [p.x - r, p.y - r, 2 * r, 2 * r]; }
  tag(id, p, html, cls = '', dy = 0, optional = false) {
    let t = this.tags.querySelector('#t-' + id); if (!p || !p.seen) { if (t) t.hidden = true; return; }
    if (!t) { t = document.createElement('div'); t.id = 't-' + id; this.tags.append(t); }
    t.hidden = false; if (t.className !== 'tag ' + cls) { t.className = 'tag ' + cls; t.h = null; } if (t.h !== String(html)) { t.innerHTML = html; t.h = String(html); t.w0 = t.offsetWidth; t.h0 = t.offsetHeight; }
    const x = clamp(p.x - t.w0 / 2, 6, this.W - t.w0 - 6), y = clamp(p.y + dy - (dy > 0 ? 0 : dy < 0 ? t.h0 : t.h0 / 2), 6, this.Hh - t.h0 - 6), b = [x, y, t.w0, t.h0];
    if (optional && this.boxes.some((q) => b[0] < q[0] + q[2] + 4 && q[0] < b[0] + b[2] + 4 && b[1] < q[1] + q[3] + 4 && q[1] < b[1] + b[3] + 4)) { t.hidden = true; return; }
    this.boxes.push(b); t.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  hazardTags(w, s, tag) {
    let i = 0; for (const h of s.hazards) {
      if (h.reach > 290 || i > 6 || (h.kind === 'stream' && h.where !== 'across')) continue; const m = [(h.reachPoint[0] + h.carryPoint[0]) / 2, (h.reachPoint[1] + h.carryPoint[1]) / 2]; if (!w.h.has(m)) continue;
      const p = w.screen(w.pos(...m)); p.x += h.where === 'left' ? -30 : h.where === 'right' ? 30 : 0; tag('h' + i++, p, range(h, '–'), h.kind === 'bunker' ? 'sand' : 'wet', 0, true);
    }
  }
  /** Overhead inset beside the ball view, cut from the same ground picture. */
  mini(w, s) {
    const c = this.miniCanvas, H = w.H, d = 2, cw = 78, ch = 118, x = c.getContext('2d'), a = H.line[0], b = H.green.center, D = dist(a, b), u = Math.atan2(b[0] - a[0], b[1] - a[1]), k = Math.min(94 / D, 0.6), kk = w.picture.width / (w.h.x1 - w.h.x0), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (c.width !== cw * d) { c.width = cw * d; c.height = ch * d; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, cw, ch); x.save(); x.translate(cw / 2, ch / 2); x.rotate(-u); x.scale(k, k); x.save(); x.scale(1 / kk, 1 / kk); x.drawImage(w.picture, -(m[0] - w.h.x0) * kk, -(w.h.y1 - m[1]) * kk); x.restore();
    const q = (p) => [p[0] - m[0], m[1] - p[1]], me = this.eye.p, dot = (p, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(...q(p), r / k, 0, 7); x.fill(); x.stroke(); }; x.lineWidth = 2.4 / k; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(...q(me)); x.lineTo(...q(s.goal)); x.lineTo(...q(s.pin || b)); x.stroke(); x.strokeStyle = '#000'; x.lineWidth = 1.4 / k; dot(s.goal, 5, '#ff6618'); dot(me, 5, '#0b57d0'); dot(s.pin || b, 4, '#c8221b'); x.restore();
  }

  /* ---- moving pictures ---- */
  play(a) { this.anim = { t: 0, ...a, ms: still ? 1 : a.ms }; const step = (now) => { const q = this.anim; if (!q) return; if (q.t0 !== undefined) q.t = Math.min(1, (now - q.t0) / q.ms); if (!this.draw(this.s)) { requestAnimationFrame(step); return; } q.t0 ??= now; if (q.t >= 1) { this.anim = null; this.sig = ''; q.end?.(); this.on.change(); } else requestAnimationFrame(step); }; requestAnimationFrame(step); }
  fly() { this.play({ fly: true, ms: this.s.hole.par === 3 ? 7000 : 11000, end: () => this.on.flown() }); }
  stop() { if (!this.anim) return; const a = this.anim; this.anim = null; this.sig = ''; if (a.fly) this.on.flown(); this.on.change(); }
  /** Watches how long frames take while things move. First it drops the resolution, then it gives up on 3D. */
  pace(gap) {
    if (gap > 1500 || document.hidden) return; this.slow.push(gap); if (this.slow.length < 16) return;
    const mid = [...this.slow].sort((a, b) => a - b)[8]; this.slow = []; this.frameMs = mid; if (mid < 90) return;
    if (this.dpr > 1) { this.dpr = 1; this.sig = ''; } else { this.stop(); this.on.fail('slow'); }
  }

  /* ---- fingers ---- */
  zoomBy(f) {
    if (!this.w || !this.s) return; if (this.s.view === 'behind') { this.look.zoom = clamp(this.look.zoom * f, 1, 5); if (this.look.zoom < 1.05) this.look = { yaw: 0, pitch: 0, zoom: 1 }; }
    else { const o = this.orbit; o.zoom = clamp(o.zoom * f, 1, 9); if (o.zoom < 1.05) { o.zoom = 1; o.mid = null; } else if (!o.mid || f > 1) o.mid = this.s.aimed || !o.mid ? [...this.s.goal] : o.mid; }
    this.on.change();
  }
  overhead() { const o = this.orbit, h = this.s.hole; if (!o) return; const up = o.tilt > 0.2; o.tilt = up ? 0.04 : 0.86; o.az = Math.atan2(h.green.center[0] - h.line[0][0], h.green.center[1] - h.line[0][1]) + (up ? 0 : 0.22); this.on.change(); }
  slide(dx, dy) { const o = this.orbit, w = this.w; if (o.zoom <= 1) return; const m = (2 * Math.tan((w.cam.fov * Math.PI) / 360) * (o.d / o.zoom)) / this.Hh, a = o.az, q = o.mid || this.s.goal, fy = dy * m / Math.max(0.35, Math.cos(o.tilt)); o.mid = [clamp(q[0] - dx * m * Math.cos(a) + fy * Math.sin(a), w.h.x0, w.h.x1), clamp(q[1] + dx * m * Math.sin(a) + fy * Math.cos(a), w.h.y0, w.h.y1)]; }
  touch() {
    const v = this.gl, F = new Map(); let moved = 0, gap = 0, mid = null, hold = null; const at = (e) => { const r = v.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, two = (): [number, number[]] => { const [a, b] = [...F.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]; };
    const near = (p, q, r) => { const s = this.w.screen(this.w.pos(...q)); return s.seen && Math.hypot(s.x - p[0], s.y - p[1]) < r ? [s.x - p[0], s.y - p[1]] : null; };
    const allowed = (q) => q && (!this.w.slab || pointInPolygon(q, this.w.H.slab));
    v.addEventListener('pointerdown', (e) => {
      if (!this.w || !this.s) return; if (this.anim?.fly) return this.stop(); try { v.setPointerCapture(e.pointerId); } catch { /* gone */ } const p = at(e); F.set(e.pointerId, p); if (F.size === 1) moved = 0; hold = null;
      if (F.size === 2) { [gap, mid] = two(); moved = 99; } else if (F.size === 1 && !this.anim) { const s = this.s; let o; if (s.view === 'tabletop') { if (s.aimed && (o = near(p, s.goal, 30))) hold = { what: 'target', o }; else if (s.sim && (o = near(p, s.me, 34))) hold = { what: 'me', o }; } }
    });
    v.addEventListener('pointermove', (e) => {
      const o = F.get(e.pointerId); if (!o || !this.w) return; const p = at(e), dx = p[0] - o[0], dy = p[1] - o[1]; F.set(e.pointerId, p); moved += Math.abs(dx) + Math.abs(dy); if (moved < 9 || this.anim) return; const s = this.s, b = this.orbit;
      if (F.size === 2) { const [g, m] = two(); if (s.view === 'tabletop') { b.zoom = clamp((b.zoom * g) / gap, 1, 9); if (!b.mid) { const q = this.w.pick(m[0], m[1]); b.mid = allowed(q) ? q : [...s.goal]; } this.slide(m[0] - mid[0], m[1] - mid[1]); if (b.zoom < 1.04 && g < gap) { b.zoom = 1; b.mid = null; } } else { const l = this.look; l.zoom = clamp((l.zoom * g) / gap, 1, 5); l.yaw = clamp(l.yaw - (m[0] - mid[0]) * 0.004 / l.zoom, -3.1, 3.1); l.pitch = clamp(l.pitch + (m[1] - mid[1]) * 0.004, -0.2, 1.5); } gap = g; mid = m; return this.on.change(); }
      if (F.size > 2) return;
      if (hold) { const q = this.w.pick(p[0] + hold.o[0], p[1] + hold.o[1]); if (allowed(q)) this.on[hold.what](q); return; }
      if (s.view === 'tabletop') { b.az -= dx * 0.007; b.tilt = clamp(b.tilt - dy * 0.005, 0.04, 1.35); b.turned = true; return this.on.change(); }
      const a = this.eye?.p || s.me, t = s.goal, d = clamp(dist(a, t) * Math.exp((-dy * 0.0035) / this.look.zoom), 15, 300), n = Math.atan2(t[1] - a[1], t[0] - a[0]) - (dx * 0.0022) / this.look.zoom, q = [a[0] + Math.cos(n) * d, a[1] + Math.sin(n) * d]; if (this.w.h.has(q)) this.on.target(q);
    });
    const end = (e) => { if (!F.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved < 9 && !this.anim && this.w && F.size === 0) { const q = this.w.pick(...at(e)); if (allowed(q)) this.on.target(q); } if (F.size === 1) moved = 99; hold = null; };
    v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
    v.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.002)); }, { passive: false });
  }
}
