// The quick card's picture, sharp when somebody has zoomed in: the house once more in larger pieces, laid on top of the ordinary picture. Fetched at the first zoom, and only the pieces that are seen.
import { screenLimit } from "./weak-screen.js";
import { oldApple } from "./live-picture.js";

export const FROM = 1.5, UNTIL = 1.3, REST_MS = 250, WIDE = 1280, LAP = 4, MOST = 8;   // the zoom where the pieces come, and where they go again · how long the fingers have rested · points across a piece · points that two pieces share, so that no line is seen between them · pieces on a picture at once: the ones at the edge wait, a phone has a limit for its memory
const EDGE = 0.015, PLENTY = 24;
const REACH = { portrait: [0.62, 0.7], landscape: [1, 1] };   // how much of the picture a card shows with the house in the middle: the garden in it is as sharp as the rooms

/** The house and the garden that is seen round it, and how that is divided: { cols, rows, box: [x0, y0, x1, y1] }, 0 to 1. polys: the rooms in the picture. */
export function gridOf(polys, orient) {
  const q = polys.flat(); if (!q.length) return null;
  const at = (f, i) => f(...q.map((p) => p[i])), r = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4, box = [r(at(Math.min, 0) - EDGE), r(at(Math.min, 1) - EDGE), r(at(Math.max, 0) + EDGE), r(at(Math.max, 1) + EDGE)];
  if (!(box[2] - box[0] > 0.05 && box[3] - box[1] > 0.05)) return null;
  const g = { ...(orient === "portrait" ? { cols: 2, rows: 3 } : { cols: 3, rows: 2 }), box }, reach = REACH[orient] || REACH.landscape, wide = [...box], n = [g.cols, g.rows];
  for (const i of [0, 1]) { const mid = (box[i] + box[i + 2]) / 2, size = box[i + 2] - box[i]; wide[i] = r(Math.min(box[i], mid - reach[i] / 2)); wide[i + 2] = r(Math.max(box[i + 2], mid + reach[i] / 2)); n[i] = Math.max(n[i], Math.ceil((wide[i + 2] - wide[i]) / (size / n[i]) - 0.25)); }   // as many points to the metre as for the house alone, or nearly
  return n[0] * n[1] > PLENTY ? g : { cols: n[0], rows: n[1], box: wide };
}
export const pieceName = (stem, i) => `${stem}-t${i + 1}-${WIDE}.webp`;

/** Where piece i lies in the picture, 0 to 1: [x, y, w, h]. aspect: the width of the whole picture through its height. */
export function pieceAt({ cols, rows, box }, i, aspect) {
  const w = (box[2] - box[0]) / cols, h = (box[3] - box[1]) / rows, lap = w * LAP / WIDE, c = i % cols, r = Math.floor(i / cols), x = box[0] + c * w - lap, y = box[1] + r * h - lap * aspect;
  return [x, y, w + 2 * lap, h + 2 * lap * aspect];
}

/** The pieces that are seen. f: where the picture lies in the frame ({ ox, oy, w, h }, 0 to 1), z: the zoom ({ s, x, y }), W, H: the frame in px. */
export function seen(close, f, z, W, H, aspect) {
  const out = []; for (let i = 0; i < close.cols * close.rows; i++) {
    const [x, y, w, h] = pieceAt(close, i, aspect), a = (f.ox + x * f.w) * W * z.s + z.x, b = (f.oy + y * f.h) * H * z.s + z.y;
    if (a < W && b < H && a + w * f.w * W * z.s > 0 && b + h * f.h * H * z.s > 0) out.push(i);
  }
  return out;
}

/** The pieces in the middle of the frame, when more are seen than a screen should hold. */
export function nearest(close, list, f, z, W, H, aspect) {
  if (list.length <= MOST) return list;
  const far = (i) => { const [x, y, w, h] = pieceAt(close, i, aspect); return Math.hypot((f.ox + (x + w / 2) * f.w) * W * z.s + z.x - W / 2, (f.oy + (y + h / 2) * f.h) * H * z.s + z.y - H / 2); };
  return [...list].sort((a, b) => far(a) - far(b)).slice(0, MOST).sort((a, b) => a - b);
}

/** May this screen have them? Not one with little memory, and not one that saves data. */
export const may = (nav = navigator) => screenLimit(nav) !== "low" && !oldApple(nav) && !(nav.connection && nav.connection.saveData);

const pct = (v) => +(v * 100).toFixed(4) + "%";
export const markup = (close, aspect, list) => list.map(({ i, url }) => { const [x, y, w, h] = pieceAt(close, i, aspect); return `<img data-zoom-piece alt="" decoding="sync" src="${url}" style="object-fit:fill;left:${pct(x)};top:${pct(y)};width:${pct(w)};height:${pct(h)}">`; }).join("");

const ready = (src) => { const i = new Image(); i.src = src; return (i.decode ? i.decode() : new Promise((ok, no) => { i.onload = ok; i.onerror = no; })).then(() => i); };

/** The pieces of one card. now: () => { close, stems, frame, zoom, W, H, aspect, busy, address }, what the card shows right now. changed: called when the pieces that are shown are others than before. */
export class Close {
  constructor(now, changed, load = ready, allowed = may()) { Object.assign(this, { now, changed, load, allowed }); this.on = new Map(); this.key = ""; this.run = 0; }
  /** The pieces that lie on a picture, as markup, or "" when there are none. */
  of(stem) { return this.on.get(stem) || ""; }
  clear(redraw = true) {
    this.run++; this.key = ""; this.source = null; this.kept = null;
    if (this.on.size) { this.on.clear(); if (redraw) this.changed(); }
  }
  async look() {
    const n = this.allowed && this.now(); if (!n || !n.close || n.zoom.s < (this.on.size ? UNTIL : FROM)) return this.clear();
    if (n.busy) return; const stems = n.stems.filter((s) => (n.close.pictures || []).includes(s)), at = [n.frame, n.zoom, n.W, n.H, n.aspect], list = nearest(n.close, seen(n.close, ...at), ...at), key = JSON.stringify([stems, list]); if (key === this.key && this.source === n.close) return;
    this.key = key; this.source = n.close;
    const run = ++this.run, on = new Map(), kept = new Map();
    try {
      await Promise.all(stems.map(async (s) => { const l = await Promise.all(list.map(async (i) => { const url = await n.address(pieceName(s, i)); if (!url || run !== this.run) return null;
        kept.set(url, this.kept?.get(url) ?? await this.load(url)); return { i, url }; })); on.set(s, markup(n.close, n.aspect, l.filter(Boolean))); }));
    } catch (e) { if (run === this.run) { this.key = ""; this.clear(); } return; }   // one that is missing: the ordinary picture is whole
    if (run !== this.run) return; this.on = on; this.kept = kept; this.changed();
  }
}
