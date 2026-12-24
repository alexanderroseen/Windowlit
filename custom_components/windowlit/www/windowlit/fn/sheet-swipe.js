/* A sheet that is pulled down with a finger goes away, in the quick card, in the dashboard and in the 3D view. The close button, Escape and a press beside it are still there:
   the gesture is a shortcut. It never takes a scroll: it begins at the top of the list, or in the title row, and only downwards. */
const START = 10, AWAY = 110, FAST = 0.5;   // px before it is a pull; px, or px per ms, that closes

/** Is the pull long or quick enough to close a sheet as high as this? */
export const closes = (way, ms, high) => way >= Math.min(AWAY, high * 0.35) || (way >= 40 && way / Math.max(1, ms) >= FAST);

/** May a pull that starts here move the sheet? path = from what was touched and outwards. A list that is scrolled down is scrolled back first; what is pulled sideways or typed in keeps its finger. */
export function mayPull(path, box, head) {
  for (const n of path) {
    if (n === box) return true;
    if (!n || !n.matches) continue;
    if (n.matches("input,select,textarea,[contenteditable]")) return false;
    if (n.matches(head)) return true;
    if (n.scrollTop > 0) return false;
  }
  return false;
}

/** root hears the touches; box(path) = the sheet that was touched, or null; shut() closes it; busy(on) = do not draw it anew meanwhile. Gives back what stops it. */
export function swipeAway(root, { box, shut, busy = () => {}, head = ".topp,.top" }) {
  let g = null;
  const still = () => globalThis.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
  const back = (b, smooth) => { b.style.transition = smooth && !still() ? "transform .18s ease-out" : ""; b.style.transform = ""; if (smooth) setTimeout(() => { b.style.transition = ""; }, 200); };
  const end = (close) => { const q = g; g = null; if (!q || !q.on) return; busy(false); const out = close && closes(q.way, q.ms, q.high); back(q.b, !out); if (out) shut(); };
  const down = (e) => {
    if (e.touches.length !== 1) return end(false);
    const path = e.composedPath(), b = box(path); g = null; if (!b || !mayPull(path, b, head)) return;
    const f = e.touches[0]; g = { b, x: f.clientX, y: f.clientY, on: false, way: 0, ms: 0, t: e.timeStamp, high: b.offsetHeight || 1 };
  };
  const move = (e) => {
    if (!g) return; if (e.touches.length !== 1) return end(false);
    const f = e.touches[0], x = f.clientX - g.x, y = f.clientY - g.y;
    if (!g.on) {
      if (Math.abs(x) < START && Math.abs(y) < START) return;
      if (y < START || y < Math.abs(x) * 1.3 || e.cancelable === false) { g = null; return; }   // up, sideways, or the browser is scrolling already
      g.on = true; busy(true);
    }
    if (e.cancelable !== false) e.preventDefault();
    g.way = Math.max(0, y); g.ms = e.timeStamp - g.t; if (!still()) { g.b.style.transition = "none"; g.b.style.transform = `translateY(${Math.round(g.way)}px)`; }
  };
  const up = () => end(true), stop = () => end(false), on = [["touchstart", down, { passive: true }], ["touchmove", move, { passive: false }], ["touchend", up, { passive: true }], ["touchcancel", stop, { passive: true }]];
  for (const [n, f, o] of on) root.addEventListener(n, f, o);
  return () => { end(false); for (const [n, f] of on) root.removeEventListener(n, f); };
}
