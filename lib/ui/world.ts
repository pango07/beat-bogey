// One hole in 3D, for Tabletop and Behind the ball. Light and shade are painted into one ground picture up front,
// so the graphics chip only has to show it. scene3d.ts loads this file, and three.js with it, the first time a 3D view opens.
import * as THREE from 'three';
import { dist, pointInPolygon } from '../core/geo.ts';
import { offLine } from '../core/scene.ts';
export { Box3, Vector3, WebGLRenderer } from 'three';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), breathe = () => new Promise((r) => setTimeout(r));
const SUN = [-0.62, 0.52, 0.59]; // from the west-southwest: x east, y up, z south
const rand = (s) => () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0), ((s ^ (s >>> 13)) >>> 0) / 4294967296);
type RGB = [number, number, number];
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => lerp(v, b[i], t));
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(v)).join(',')},${a})`;
const DRY = [182, 176, 108], ROUGH = [98, 156, 66], FAIR = [150, 208, 86], SEA = [30, 122, 190];

/** The hole from above as one picture. plain leaves out the hill shading, for tournament mode. */
export function paintGround(H, plain) {
  const g = H.ground, h = g, w = (g.nx - 1) * g.step, t = (g.ny - 1) * g.step, k = 2048 / Math.max(w, t), c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(t * k);
  const x = c.getContext('2d'), X = (p) => (p[0] - g.x0) * k, Y = (p) => (h.y1 - p[1]) * k, R = rand(7);
  const path = (p, close = true) => { x.beginPath(); p.forEach((q, i) => (i ? x.lineTo(X(q), Y(q)) : x.moveTo(X(q), Y(q)))); if (close) x.closePath(); };
  const stroke = (p, m, color, close = true) => { path(p, close); x.lineWidth = m * k; x.strokeStyle = color; x.stroke(); };
  const fill = (p, color) => { path(p); x.fillStyle = color; x.fill(); };
  x.lineJoin = x.lineCap = 'round';
  x.fillStyle = css(DRY); x.fillRect(0, 0, c.width, c.height);
  H.scrub.forEach((p) => fill(p, css([158, 154, 96])));
  const grass = [...H.own, ...H.fairways, ...H.range, ...H.greens, H.green.poly, ...H.tees, ...H.otherTees];
  for (const [m, a] of [[62, 0.3], [48, 0.4], [36, 0.6], [26, 0.9]]) grass.forEach((p) => { stroke(p, m, css(ROUGH, a)); fill(p, css(ROUGH, a)); });
  stroke(H.line, 40, css(ROUGH, 0.55), false);
  for (let i = 0; i < 5200; i++) { const s = (0.5 + 2.6 * R()) * k; x.fillStyle = R() < 0.5 ? 'rgba(52,84,30,.07)' : 'rgba(240,240,170,.08)'; x.beginPath(); x.ellipse(R() * c.width, R() * c.height, s, s * 0.6, R() * 3, 0, 7); x.fill(); }
  // Mowing stripes run across the line of play.
  const a = Math.atan2(H.green.center[1] - H.line[0][1], H.green.center[0] - H.line[0][0]);
  const stripes = (p, base, light, size) => {
    x.save(); path(p); x.fillStyle = css(base); x.fill(); x.clip();
    const m = [X(p[0]), Y(p[0])]; x.translate(m[0], m[1]); x.rotate(-a + 0.35); x.fillStyle = css(light); const L = 2600, s = size * k;
    for (let i = -L; i < L; i += 2 * s) x.fillRect(i, -L, s, 2 * L); x.restore();
  };
  H.range.forEach((p) => fill(p, css(mix(FAIR, ROUGH, 0.5))));
  H.otherTees.forEach((p) => fill(p, css(mix(FAIR, ROUGH, 0.25))));
  H.fairways.forEach((p) => { stroke(p, 5, css(mix(ROUGH, FAIR, 0.4))); stripes(p, mix(FAIR, ROUGH, 0.35), mix(FAIR, ROUGH, 0.2), 9); });
  H.own.forEach((p) => { stroke(p, 6, css(mix(ROUGH, FAIR, 0.45))); stripes(p, FAIR, [170, 216, 108], 9); });
  H.tees.forEach((q) => stripes(q, [150, 200, 92], [176, 220, 116], 2.5));
  // Water, with the bank darkened and lighter bands toward the shore.
  H.water.forEach((p) => {
    stroke(p, 5, css([96, 104, 62], 0.9)); fill(p, css(SEA)); x.save(); path(p); x.clip();
    for (const [m, q] of [[34, 0.1], [22, 0.14], [12, 0.18], [5, 0.3]]) stroke(p, m, `rgba(150,226,226,${q})`);
    x.lineWidth = 0.55 * k; for (let i = 0; i < 520; i++) { const s = (1.6 + 2.6 * R()) * k, a = R() * c.width, b = R() * c.height; x.strokeStyle = `rgba(255,255,255,${0.1 + 0.14 * R()})`; x.beginPath(); x.arc(a, b, s, 3.7, 5.7); x.stroke(); } // little wave tops
    x.restore();
  });
  H.streams.forEach((p) => stroke(p, 2.4, css(SEA), false));
  H.paths.forEach((p) => { stroke(p, 3.4, 'rgba(70,80,50,.35)', false); stroke(p, 2.4, css([222, 214, 196]), false); });
  H.greens.forEach((p) => { stroke(p, 5, css([140, 192, 90])); fill(p, css([176, 218, 120])); });
  stroke(H.green.poly, 7, css([140, 194, 88])); stripes(H.green.poly, [184, 230, 122], [200, 240, 140], 1.6);
  H.bunkers.forEach((p) => { stroke(p, 2.2, css([92, 130, 60])); fill(p, css([246, 230, 190])); x.save(); path(p); x.clip(); x.translate(-1.1 * k, -0.9 * k); stroke(p, 2, 'rgba(120,92,44,.55)'); x.restore(); });
  // Tree shade on the ground, thrown away from the sun.
  x.fillStyle = 'rgba(24,46,18,.34)';
  H.trees.forEach(([tx, ty, th, tr]) => { const s = th * 0.42, p = [tx + s * 0.72, ty + s * 0.69]; x.save(); x.translate(X(p), Y(p)); x.rotate(-Math.PI / 4); x.beginPath(); x.ellipse(0, 0, (tr + s * 0.6) * k, tr * 0.85 * k, 0, 0, 7); x.fill(); x.restore(); });
  if (plain) return c;
  // Hillshade from the real heights.
  const s = document.createElement('canvas'); s.width = g.nx; s.height = g.ny; const sx = s.getContext('2d'), im = sx.createImageData(g.nx, g.ny), z = h.z;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const i0 = Math.max(0, i - 1), i1 = Math.min(g.nx - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(g.ny - 1, j + 1);
    const dx = (z[j * g.nx + i1] - z[j * g.nx + i0]) / ((i1 - i0) * g.step) * 1.8, dy = (z[j1 * g.nx + i] - z[j0 * g.nx + i]) / ((j1 - j0) * g.step) * 1.8, n = 1 / Math.hypot(dx, dy, 1);
    const l = clamp((n * (-dx * SUN[0] + SUN[1] + dy * SUN[2])) / SUN[1], 0.25, 1.5), q = 4 * ((g.ny - 1 - j) * g.nx + i), dark = l < 1;
    im.data[q] = dark ? 20 : 255; im.data[q + 1] = dark ? 38 : 250; im.data[q + 2] = dark ? 40 : 210; im.data[q + 3] = 255 * (dark ? (1 - l) * 0.72 : (l - 1) * 0.42);
  }
  sx.putImageData(im, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(s, 0, 0, c.width, c.height);
  return c;
}

/** The same picture with everything outside the tabletop piece cut away. */
function cutOut(pic, H) {
  const g = H.ground, k = pic.width / (g.x1 - g.x0), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = pic.width; c.height = pic.height;
  x.beginPath(); H.slab.forEach((q, i) => x[i ? 'lineTo' : 'moveTo']((q[0] - g.x0) * k, (g.y1 - q[1]) * k)); x.closePath(); x.fill(); x.globalCompositeOperation = 'source-in'; x.drawImage(pic, 0, 0); return c;
}

export class World {
  declare H: any; declare at: any; declare bottom: any; declare c: any; declare cam: any; declare cloth: any; declare flagTop: any; declare h: any; declare height: any; declare lift: any; declare lines: any; declare low: any; declare pin: any; declare renderer: any; declare scene: any; declare sky: any; declare slab: any; declare width: any; declare woods: any;
  /** slab: cut the hole out as a model on a base. Otherwise it sits in the real land around it, under a sky. */
  /** Built in steps with a pause between them, so a GPS fix is never kept waiting. slab: the hole cut out as a model on a base. */
  static async build(renderer, H, picture, { slab = false, lift = 1, cancelled = () => false } = {}) {
    const w = new World(), g = H.ground; let low = Infinity; for (const v of g.z) if (v < low) low = v;
    Object.assign(w, { H, h: g, lift, slab, renderer, scene: new THREE.Scene(), lines: {}, picture, c: [(g.x0 + g.x1) / 2, (g.y0 + g.y1) / 2], low });
    w.cam = new THREE.PerspectiveCamera(slab ? 26 : 46, 1, slab ? 40 : 1, 4000);
    const tex = new THREE.CanvasTexture(slab ? cutOut(picture, H) : picture); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    w.scene.add(new THREE.Mesh(w.sheet(g, g, 0), new THREE.MeshBasicMaterial({ map: tex, alphaTest: slab ? 0.5 : 0, fog: !slab, side: THREE.DoubleSide })));
    for (const step of [() => (slab ? w.base() : w.surroundings()), () => w.trees(), () => w.flag()]) { await breathe(); if (cancelled()) { w.free(); return null; } step(); }
    return w;
  }
  pos(x, y, up = 0) { return new THREE.Vector3(x - this.c[0], (this.h.heightAt([x, y]) - this.low) * this.lift + up, this.c[1] - y); }
  sheet(g, h, drop, color?) {
    const P = new Float32Array(g.nx * g.ny * 3), U = new Float32Array(g.nx * g.ny * 2), I = new Uint32Array((g.nx - 1) * (g.ny - 1) * 6); let n = 0;
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i, x = g.x0 + i * g.step, y = g.y0 + j * g.step;
      P[3 * k] = x - this.c[0]; P[3 * k + 1] = (h.z[k] - this.low - 0) * this.lift - (drop ? drop(x, y) : 0); P[3 * k + 2] = this.c[1] - y; U[2 * k] = i / (g.nx - 1); U[2 * k + 1] = j / (g.ny - 1);
      if (i < g.nx - 1 && j < g.ny - 1) { I.set([k, k + 1, k + g.nx, k + 1, k + g.nx + 1, k + g.nx], n); n += 6; }
    }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (color) b.setAttribute('color', new THREE.BufferAttribute(color, 3)); b.setIndex(new THREE.BufferAttribute(I, 1)); return b;
  }
  /** The real land out to about a kilometre, drawn coarsely. Buildings and roads are left out. */
  surroundings() {
    const g = this.H.around, a = g, h = this.h, C = new Float32Array(g.nx * g.ny * 3), col = new THREE.Color(), K0 = this.lift ? 1.8 : 0;
    for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
      const k = j * g.nx + i, i1 = Math.min(g.nx - 1, i + 1), j1 = Math.min(g.ny - 1, j + 1), dx = (a.z[j * g.nx + i1] - a.z[k]) / g.step * K0, dy = (a.z[j1 * g.nx + i] - a.z[k]) / g.step * K0;
      const l = clamp((-dx * SUN[0] + SUN[1] + dy * SUN[2]) / Math.hypot(dx, dy, 1) / SUN[1], 0.45, 1.3), wet = this.H.allWater.some((p) => pointInPolygon([g.x0 + i * g.step, g.y0 + j * g.step], p));
      const q = wet ? SEA : mix(DRY, [104, 134, 74], 0.42 + 0.3 * Math.sin(i * 1.7) * Math.sin(j * 1.3)); col.setRGB(...(q.map((v) => Math.min(1, (v / 255) * (wet ? 1 : l))) as RGB), THREE.SRGBColorSpace); C.set([col.r, col.g, col.b], 3 * k);
    }
    const geo = this.sheet(g, a, (x, y) => (x > h.x0 + 22 && x < h.x1 - 22 && y > h.y0 + 22 && y < h.y1 - 22 ? 40 : 0.6), C);
    this.scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.scene.fog = new THREE.Fog(0xd9ecf5, 500, 1500);
    const s = new THREE.SphereGeometry(1800, 24, 12), p = s.attributes.position, K = new Float32Array(p.count * 3), top = new THREE.Color(0x3f9ddb), mid = new THREE.Color(0xd9ecf5);
    for (let i = 0; i < p.count; i++) { col.copy(mid).lerp(top, clamp(p.getY(i) / 900, 0, 1) ** 0.7); K.set([col.r, col.g, col.b], 3 * i); }
    s.setAttribute('color', new THREE.BufferAttribute(K, 3)); this.scene.add((this.sky = new THREE.Mesh(s, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })))); this.sky.renderOrder = -1;
  }
  /** Cut sides of the model: turf, soil, rock. Water shows blue where the cut goes through it. */
  base() {
    const S = this.H.slab, P = [], C = [], I = [], bottom = (this.bottom = -9), col = new THREE.Color(); let area = 0; S.forEach((a, i) => { const b = S[(i + 1) % S.length]; area += a[0] * b[1] - b[0] * a[1]; });
    S.forEach((a, i) => {
      const b = S[(i + 1) % S.length], d = dist(a, b) || 1, nx = (b[1] - a[1]) / d * Math.sign(area), ny = -(b[0] - a[0]) / d * Math.sign(area), l = 0.72 + 0.34 * clamp(nx * SUN[0] - ny * SUN[2], -1, 1), wet = this.H.water.some((w) => pointInPolygon(a, w) && pointInPolygon(b, w));
      const A = this.pos(a[0], a[1]), B = this.pos(b[0], b[1]), cuts = [[0, 0], [1.6, 1.6], [6, 6], [null, null]], tone = wet ? [[78, 176, 214], [40, 112, 164], [128, 96, 66]] : [[104, 142, 62], [150, 108, 70], [118, 84, 58]];
      for (let r = 0; r < 3; r++) {
        const y = (T, q) => (q === null ? bottom : Math.max(bottom, T.y - q)), n = P.length / 3; P.push(A.x, y(A, cuts[r][0]), A.z, B.x, y(B, cuts[r][0]), B.z, A.x, y(A, cuts[r + 1][0]), A.z, B.x, y(B, cuts[r + 1][0]), B.z);
        for (const f of [1, 1, 0.86, 0.86]) { col.setRGB(...(tone[r].map((v) => Math.min(1, (v / 255) * l * f)) as RGB), THREE.SRGBColorSpace); C.push(col.r, col.g, col.b); } I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
      }
    });
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); b.setIndex(I);
    this.scene.add(new THREE.Mesh(b, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));
    const f = new THREE.ShapeGeometry(new THREE.Shape(S.map((a) => new THREE.Vector2(a[0] - this.c[0], a[1] - this.c[1]))));
    [[1, 9, 0.16], [1.03, 14, 0.07]].forEach(([k, off, o], i) => { const m = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ color: 0x1c2a18, transparent: true, opacity: o, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.scale.set(k, k, 1); m.position.set(off, bottom - 0.5 - i * 0.2, off * 0.9); this.scene.add(m); });
  }
  trees() {
    const near = (t) => (this.slab ? pointInPolygon(t, this.H.slab) : true), T = this.H.trees.filter(near), m = new THREE.Matrix4(), col = new THREE.Color(), R = rand(3);
    const shape = (detail) => {
      const top = new THREE.IcosahedronGeometry(1, detail), p = top.attributes.position, C = [], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), J = rand(5), seen = {};
      for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const k = q.toArray().map((v) => v.toFixed(2)).join(), f = seen[k] || (seen[k] = 0.84 + 0.3 * J()); q.multiplyScalar(f); p.setXYZ(i, q.x, q.y * 0.5 + 0.55, q.z); }
      for (let i = 0; i < p.count; i += 3) { q.fromBufferAttribute(p, i); a.fromBufferAttribute(p, i + 1).sub(q); b.fromBufferAttribute(p, i + 2).sub(q); n.crossVectors(a, b).normalize(); const l = 0.62 + 0.42 * (n.x * SUN[0] + n.y * SUN[1] + n.z * SUN[2]); for (let r = 0; r < 3; r++) C.push(l, l, l); }
      const S = 5, P = [...p.array];
      for (let i = 0; i < S; i++) { const u = (i / S) * 6.283, v = ((i + 1) / S) * 6.283, r = 0.09; for (const [w, y] of [[u, 0], [v, 0], [u, 0.4], [v, 0], [v, 0.4], [u, 0.4]]) { P.push(Math.cos(w) * r, y, -Math.sin(w) * r); C.push(0.62, 0.42, 0.34); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g;
    };
    // The 220 trees nearest the line of play get the rounder shape. The rest are simpler, to keep the count down.
    const by = T.map((t) => [offLine(t, this.H.line), t]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), close = by.slice(0, 220), far = by.slice(220);
    [[close, 1], [far, 0]].forEach(([list, d]) => {
      if (!list.length) return; const I = new THREE.InstancedMesh(shape(d), new THREE.MeshBasicMaterial({ vertexColors: true, fog: !this.slab }), list.length);
      list.forEach(([x, y, th, r], i) => {
        const p = this.pos(x, y, -0.3);
        m.makeRotationY(R() * 6.28).scale(new THREE.Vector3(r * 1.12, th * (this.lift || 1) ** 0.6, r * 1.12)).setPosition(p); I.setMatrixAt(i, m); const v = R(); col.setRGB(0.36 + 0.16 * v, 0.6 + 0.12 * R(), 0.26 + 0.08 * v, THREE.SRGBColorSpace).multiplyScalar(1.25); I.setColorAt(i, col);
      }); I.frustumCulled = false; this.scene.add(I); I.userData.list = list; I.userData.home = I.instanceMatrix.array.slice(); (this.woods ||= []).push(I);
    });
  }
  /** Hide the trees standing between the camera and the ball. Everything past the ball stays: it's in your way for real. */
  openView(dir, depth) {
    const o = this.cam.position, ox = o.x + this.c[0], oy = this.c[1] - o.z;
    for (const I of this.woods || []) {
      let changed = false; I.userData.list.forEach(([x, y, , r], i) => {
        const f = (x - ox) * dir[0] + (y - oy) * dir[1], gone = f > -r - 2 && f < depth + r * 0.6, k = 16 * i, now = I.instanceMatrix.array[k + 5] === 0;
        if (gone !== now) { changed = true; for (let q = 0; q < 12; q++) I.instanceMatrix.array[k + q] = gone ? 0 : I.userData.home[k + q]; }
      }); if (changed) I.instanceMatrix.needsUpdate = true;
    }
  }
  /** Drawn far bigger than life so you can find it. The cloth points the way the wind blows. */
  flag() {
    const G = (this.pin = new THREE.Group()), s = this.slab ? 17 : 9, pole = new THREE.Mesh(new THREE.CylinderGeometry(s * 0.022, s * 0.022, s, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false })); pole.position.y = s / 2;
    const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute([0, s, 0, 0, s * 0.68, 0, s * 0.5, s * 0.84, 0], 3)); this.cloth = new THREE.Mesh(c, new THREE.MeshBasicMaterial({ color: 0xff6618, side: THREE.DoubleSide, fog: false }));
    G.add(pole, this.cloth); this.scene.add(G); this.setPin(this.H.green.center); this.flagTop = s;
  }
  setPin(p) { this.at = p; this.pin.position.copy(this.pos(p[0], p[1])); }
  wind(from) { this.cloth.rotation.y = -Math.PI / 2 - (from * Math.PI) / 180; }

  /** Lines that keep the same thickness on screen at any distance. pts: Vector3s. */
  line(name, pts, px, color, opacity = 1, over = true) {
    let l = this.lines[name]; if (!l && !pts) return;
    if (!l) { l = this.lines[name] = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthTest: !over, depthWrite: false, fog: false })); l.frustumCulled = false; l.renderOrder = over ? 5 + Object.keys(this.lines).length / 100 : 1; this.scene.add(l); }
    l.visible = !!pts; if (!pts) return; l.px = px; l.pts = pts;
  }
  ribbon(l) {
    const n = l.pts.length, P = new Float32Array(n * 6), I = [], k = (2 * Math.tan((this.cam.fov * Math.PI) / 360)) / this.height, d = new THREE.Vector3(), v = new THREE.Vector3(), s = new THREE.Vector3();
    l.pts.forEach((p, i) => {
      d.subVectors(l.pts[Math.min(n - 1, i + 1)], l.pts[Math.max(0, i - 1)]); v.subVectors(this.cam.position, p); s.crossVectors(d, v).normalize().multiplyScalar(v.length() * k * l.px / 2);
      P.set([p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z], 6 * i); if (i) I.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    l.geometry.dispose(); l.geometry = new THREE.BufferGeometry(); l.geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); l.geometry.setIndex(I);
  }
  ground(pts, up = 0.5) { return pts.map((p) => this.pos(p[0], p[1], up)); }
  circle(c, r, n = 48) { return Array.from({ length: n + 1 }, (_, i) => [c[0] + r * Math.cos((i / n) * 6.2832), c[1] + r * Math.sin((i / n) * 6.2832)]); }
  /** A plausible ball flight, for show: about a sixth as high as it is long, highest past half way. */
  flight(a, b, upTo = 1, n = 40) {
    const A = this.pos(a[0], a[1], 0.6), B = this.pos(b[0], b[1], 0.4), top = dist(a, b) * 0.17;
    return Array.from({ length: Math.max(2, Math.ceil(n * upTo) + 1) }, (_, i) => { const t = Math.min(upTo, i / n), q = t ** 1.18; return new THREE.Vector3(lerp(A.x, B.x, t), lerp(A.y, B.y, t) + top * 4 * q * (1 - q), lerp(A.z, B.z, t)); });
  }
  size(w, h, dpr) { this.width = w; this.height = h; this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  draw() { this.cam.updateMatrixWorld(); for (const k in this.lines) if (this.lines[k].visible) this.ribbon(this.lines[k]); if (this.sky) this.sky.position.copy(this.cam.position); this.renderer.render(this.scene, this.cam); }
  /** Course point to screen pixels. */
  screen(v) { const p = v.clone().project(this.cam); return { x: (p.x + 1) / 2 * this.width, y: (1 - p.y) / 2 * this.height, seen: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05 }; }
  /** Screen pixel to the spot on the ground under it. */
  pick(x, y) {
    const o = this.cam.position, d = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(this.cam).sub(o).normalize();
    const at = (t) => [o.x + d.x * t + this.c[0], this.c[1] - (o.z + d.z * t)], over = (t) => { const q = at(t); return o.y + d.y * t - (this.h.heightAt(q) - this.low) * this.lift; };
    for (let t = 2; t < 3500; t += 2) {
      if (!this.h.has(at(t)) || over(t) > 0) continue;
      let a = t - 2, b = t; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; over(m) > 0 ? (a = m) : (b = m); } return at(b); // to a millimetre along the sight line
    }
    return null;
  }
  free() { this.scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
}
