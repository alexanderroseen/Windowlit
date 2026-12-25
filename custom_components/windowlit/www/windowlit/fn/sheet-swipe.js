/* A sheet that is pulled down with a finger goes away, in the quick card, in the dashboard and in the 3D view. The close button, Escape and a press beside it are still there:
   the gesture is a shortcut. It never takes a scroll: it begins at the top of the list, or in the title row, and only downwards. */
const START = 10, AWAY = 110, FAST = 0.5;   // px before it is a pull; px, or px per ms, that closes

/** Is the pull long or quick enough to close a sheet as high as this? */
export const closes = (way, ms, high) => way >= Math.min(AWAY, high * 0.35) || (way >= 40 && way / Math.max(1, ms) >= FAST);

/** May a pull that starts here move the sheet? path = from what was touched and outwards. A list that is scrolled down is scrolled back first; what is pulled sideways or typed in keeps its finger. */
export function mayPull(path, box, head, skip = "", page = false) {
  let inside = true;
  for (const n of path) {
    if (n === box) { if (!page) return true; inside = false; continue; }
    if (!inside) { if (n && n.scrollTop > 1) return false; continue; }   // the page under the sheet is scrolled back first
    if (!n || !n.matches) continue;
    if (skip && n.matches(skip)) return false;
    if (n.matches("input,select,textarea,[contenteditable]")) return false;
    if (n.matches(head)) return true;
    if (n.scrollTop > 0) return false;
  }
  return !inside;
}

/** The mark that says it can be pulled, and the way in, for whoever writes the style of a sheet. Only where there is a finger; nothing moves for those who asked for less motion. */
export const grip = (sheet, colour) => `@media (pointer:coarse){${sheet}::before{content:"";display:block;flex:none;width:36px;height:5px;margin:8px auto -6px;border-radius:3px;background:${colour}}}`;
export const rise = (sheet) => `@media (prefers-reduced-motion:no-preference){${sheet}{animation:sheet-rise .26s cubic-bezier(.2,.8,.2,1)}@keyframes sheet-rise{from{transform:translateY(60px);opacity:0}}}`;

/** root hears the touches; box(path) = the sheet that was touched, or null; shut(box) closes it; skip = parts with a pull of their own; page = the sheet lies in a page that scrolls; busy(on) = do not draw it anew meanwhile. Gives back what stops it. */
export function swipeAway(root, { box, shut, busy = () => {}, head = ".topp,.top", skip = "", page = false }) {
  let g = null;
  const still = () => globalThis.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
  const veil = (b, v) => { for (const n of [b, b.parentNode]) if (n && n.style) v === null ? n.style.removeProperty("--veil") : n.style.setProperty("--veil", String(v)); };   // what lies behind gets lighter on the way
  const clean = (b) => { b.style.transition = ""; b.style.transform = ""; veil(b, null); };
  const back = (b, smooth) => { if (!smooth || still()) return clean(b); b.style.transition = "transform .22s cubic-bezier(.2,.8,.2,1)"; b.style.transform = "translateY(0)"; veil(b, 1); setTimeout(() => { if (!g || g.b !== b) clean(b); }, 230); };
  /** Out of the screen first, then closed: it goes on the way the finger sent it. */
  const leave = (b, high) => { if (still()) { clean(b); return shut(b); } b.style.transition = "transform .16s ease-in"; b.style.transform = `translateY(${high + 40}px)`; veil(b, 0); setTimeout(() => { shut(b); clean(b); }, 160); };
  const end = (close) => { const q = g; g = null; if (!q || !q.on) return; busy(false); const out = close && closes(q.way, q.ms, q.high); if (out) leave(q.b, q.high); else back(q.b, true); };
  const down = (e) => {
    if (e.touches.length !== 1) return end(false);
    const path = e.composedPath(), b = box(path); g = null; if (!b || !mayPull(path, b, head, skip, page)) return;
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
    g.way = Math.max(0, y); g.ms = e.timeStamp - g.t; if (!still()) { g.b.style.transition = "none"; g.b.style.transform = `translateY(${Math.round(g.way)}px)`; veil(g.b, Math.max(0, 1 - g.way / g.high).toFixed(2)); }
  };
  const up = () => end(true), stop = () => end(false), on = [["touchstart", down, { passive: true }], ["touchmove", move, { passive: false }], ["touchend", up, { passive: true }], ["touchcancel", stop, { passive: true }]];
  for (const [n, f, o] of on) root.addEventListener(n, f, o);
  return () => { end(false); for (const [n, f] of on) root.removeEventListener(n, f); };
}
