// Test only. Stands in for three.js's own renderer in a browser that has no graphics chip, drawing the same scene slowly in plain JavaScript,
// so the real page, its layout and its touch controls can be checked there. test-gps.html?soft=1 switches it on. The app never loads it.
import * as T from 'three';
import { Scene3D } from '../ui/scene3d.ts';

export function install() {
  const toS = (v) => { v = Math.max(0, Math.min(1, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };
  class Soft {
    declare domElement: any; declare x: any; declare info: any; declare pr: number;
    constructor({ canvas }) { this.domElement = canvas; this.x = canvas.getContext('2d'); this.info = { render: { triangles: 0 } }; this.pr = 1; }
    setPixelRatio() {} dispose() {}
    setSize(w, h) { this.domElement.width = w; this.domElement.height = h; }
    render(scene, cam) {
      const W = this.domElement.width, H = this.domElement.height, im = this.x.createImageData(W, H), px = im.data, Z = new Float32Array(W * H).fill(1e9), M = new T.Matrix4(), VP = new T.Matrix4(), v = new T.Vector4(); let count = 0;
      scene.updateMatrixWorld(); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const list = []; scene.traverseVisible((o) => { if (o.isMesh) list.push(o); }); list.sort((a, b) => a.renderOrder - b.renderOrder || a.material.transparent - b.material.transparent);
      for (const o of list) {
        const g = o.geometry, m = o.material, P = g.attributes.position, C = m.vertexColors && g.attributes.color, U = m.map && g.attributes.uv, idx = g.index, n = idx ? idx.count : P.count; let tex = null;
        if (m.map) { const c = m.map.image; tex = m.map.soft ||= c.getContext('2d').getImageData(0, 0, c.width, c.height); }
        const fog = m.fog && scene.fog, base = [m.color.r, m.color.g, m.color.b];
        for (let q = 0; q < (o.isInstancedMesh ? o.count : 1); q++) {
          let tint = base; if (o.isInstancedMesh) { M.fromArray(o.instanceMatrix.array, 16 * q); if (!M.elements[5]) continue; M.premultiply(o.matrixWorld); if (o.instanceColor) tint = [0, 1, 2].map((i) => o.instanceColor.array[3 * q + i]); } else M.copy(o.matrixWorld); M.premultiply(VP);
          const V = new Array(P.count); for (let i = 0; i < P.count; i++) { v.set(P.getX(i), P.getY(i), P.getZ(i), 1).applyMatrix4(M); V[i] = [v.x, v.y, v.z, v.w, U ? U.getX(i) : 0, U ? U.getY(i) : 0, tint[0] * (C ? C.getX(i) : 1), tint[1] * (C ? C.getY(i) : 1), tint[2] * (C ? C.getZ(i) : 1)]; }
          for (let t = 0; t < n; t += 3) {
            let poly = [0, 1, 2].map((k) => V[idx ? idx.getX(t + k) : t + k]); count++; const near = 0.5; if (poly.every((p) => p[3] < near)) continue;
            if (poly.some((p) => p[3] < near)) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[3] >= near) out.push(a); if (a[3] >= near !== b[3] >= near) { const s = (near - a[3]) / (b[3] - a[3]); out.push(a.map((e, j) => e + (b[j] - e) * s)); } } poly = out; }
            const S = poly.map((p) => [(p[0] / p[3] + 1) * W / 2, (1 - p[1] / p[3]) * H / 2, 1 / p[3], p]);
            for (let f = 1; f + 1 < S.length; f++) {
              const [a, b, c] = [S[0], S[f], S[f + 1]], ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(ar) < 1e-9 || (ar > 0 && m.side === T.FrontSide) || (ar < 0 && m.side === T.BackSide)) continue;
              const x0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(a[0], b[0], c[0]) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(a[1], b[1], c[1]) - 0.5));
              for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
                const X = x + 0.5, Y = y + 0.5, wb = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / ar, wc = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / ar, wa = 1 - wb - wc; if (wa < 0 || wb < 0 || wc < 0) continue;
                const iz = wa * a[2] + wb * b[2] + wc * c[2], z = 1 / iz, k = y * W + x; if (m.depthTest && z > Z[k]) continue;
                const at = (j) => (wa * a[2] * a[3][j] + wb * b[2] * b[3][j] + wc * c[2] * c[3][j]) * z; let r, gg, bb, al = m.transparent ? m.opacity : 1;
                if (tex) { const u = Math.min(tex.width - 1, Math.max(0, Math.floor(at(4) * tex.width))), w = Math.min(tex.height - 1, Math.max(0, Math.floor((1 - at(5)) * tex.height))), i = 4 * (w * tex.width + u); if (m.alphaTest && tex.data[i + 3] < 128) continue; r = tex.data[i]; gg = tex.data[i + 1]; bb = tex.data[i + 2]; } else { r = toS(at(6)); gg = toS(at(7)); bb = toS(at(8)); }
                if (fog) { const h = Math.max(0, Math.min(1, (z - fog.near) / (fog.far - fog.near))); r += (toS(fog.color.r) - r) * h; gg += (toS(fog.color.g) - gg) * h; bb += (toS(fog.color.b) - bb) * h; }
                const i = 4 * k, pa = px[i + 3] / 255, oa = al + pa * (1 - al); px[i] = (r * al + px[i] * pa * (1 - al)) / oa; px[i + 1] = (gg * al + px[i + 1] * pa * (1 - al)) / oa; px[i + 2] = (bb * al + px[i + 2] * pa * (1 - al)) / oa; px[i + 3] = oa * 255; if (m.depthWrite) Z[k] = z;
              }
            }
          }
        }
      }
      this.info.render.triangles = count; this.x.putImageData(im, 0, 0); window.soft3dFrames = (window.soft3dFrames || 0) + 1;
    }
  }
  Scene3D.prototype.paints = function () { return new Soft({ canvas: this.gl }) as any; };
}
