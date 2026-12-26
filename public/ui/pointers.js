// One finger drags a marker, pans when zoomed in, or swipes between holes when not. Two fingers zoom and pan.
export function pointers(canvas, view, on) {
  const live = new Map(); let st = null, pinch = null;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const two = () => { const [a, b] = [...live.values()]; return { m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d: Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])) }; };
  canvas.addEventListener('pointerdown', (e) => {
    const p = at(e); live.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    if (live.size === 1) st = { p, last: p, hit: on.down(p), moved: false };
    else if (live.size === 2) { if (st?.hit) on.drop?.(st.hit); st = null; pinch = two(); }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!live.has(e.pointerId)) return; const p = at(e); live.set(e.pointerId, p);
    if (pinch && live.size >= 2) { const q = two(); view.zoomAt(q.d / pinch.d, ...pinch.m); view.pan(q.m[0] - pinch.m[0], q.m[1] - pinch.m[1]); pinch = q; on.view(); return; }
    if (!st) return;
    if (st.hit) { on.drag(st.hit.what, [p[0] + st.hit.off[0], p[1] + st.hit.off[1]]); return; }
    if (!st.moved && Math.hypot(p[0] - st.p[0], p[1] - st.p[1]) < 8) return;
    st.moved = true; if (view.user) { view.pan(p[0] - st.last[0], p[1] - st.last[1]); st.panned = true; on.view(); } st.last = p;
  });
  const end = (e) => {
    if (!live.has(e.pointerId)) return; const p = at(e); live.delete(e.pointerId);
    if (pinch) { pinch = null; const [q] = live.values(); st = q ? { p: q, last: q, hit: null, moved: true, panned: true } : null; return; }
    if (!st) return; const s = st, dx = p[0] - s.p[0], dy = p[1] - s.p[1]; st = null;
    if (s.hit) on.drop?.(s.hit, !(Math.hypot(dx, dy) >= 8) && e.type !== 'pointercancel');
    else if (e.type === 'pointercancel' || s.panned) return;
    else if (Math.abs(dx) > 55 && Math.abs(dx) > 1.8 * Math.abs(dy)) on.swipe(dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 10) on.tap(p);
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoomAt(Math.exp(-e.deltaY * .0015), ...at(e)); on.view(); }, { passive: false });
}
/** Grab a marker where the finger landed, so it doesn't jump under it. */
export const grab = (what, p, marker) => ({ what, off: [marker[0] - p[0], marker[1] - p[1]] });
