// The streets, the houses and the water near the home, sharp where the satellite picture is not: it has one dot for every ten metres.
// Home Assistant keeps them (area_map.py, level 14). They are asked for the first time somebody zooms in, and drawn with the ground, so they cost nothing while the fingers move.
import { command } from "./commands.js";
import { EXTENT, beside, kmAcross } from "./area-math.js";
import { seenAt } from "./area-block.js";

const KINDS = [["path", 2.2, 1], ["service", 3.5, 1], ["rail", 1.6, 1.2], ["minor", 6, 1.5], ["town", 7.5, 2], ["main", 9, 2.4], ["large", 11, 2.8]];   // the least important first: metres, and the least it is drawn with in pixels
const WIDE = Object.fromEntries(KINDS.map(([kind, wide]) => [kind, wide])), SEEN = [2.8, 1.6], LOAD = 3.4, CLOSE = 1.5, TWIN = 15;   // km across the window: how much of them is seen, when they are asked for, and when paths and edges of houses are drawn. Metres between two drawings of one house
const { abs, hypot, max, min, round } = Math;

const inside = ([x, y], p) => { let ok = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ok = !ok; return ok; };
/** The smallest shape without a dent that holds all the points. */
export function hullOf(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (l) => { const h = []; for (const q of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); };
  return p.length < 3 ? [] : [...half(p), ...half(p.reverse())];
}
const middle = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const points = (l) => { const p = []; for (let i = 0, x = 0, y = 0; i < l.length; i += 2) p.push([x += l[i], y += l[i + 1]]); return p; };
function path(lines, closed) { const p = new window.Path2D(); for (const l of lines) { let x = l[0], y = l[1]; p.moveTo(x, y); for (let i = 2; i < l.length; i += 2) p.lineTo(x += l[i], y += l[i + 1]); if (closed) p.closePath(); } return p; }

/** What the block of the home (area-block.js) shows itself: its houses are the ones of the 3D view, and nothing is drawn twice. In metres from its place. */
export function coverOf(block) {
  if (!block) return null; const all = [...block.houses.map((q) => q.p), ...block.own, ...block.whole, ...(block.plot ? [block.plot] : [])];
  return { at: block.at, hull: hullOf(all.flat()), mids: all.map(middle), roads: block.roads.length > 0 };
}
/** The houses of a tile that the block does not show. cover: from coverOf. */
export function housesLeft(tile, cover) {
  if (!cover) return tile.houses; const n = 2 ** tile.z, m = kmAcross(cover.at.y) * 1000;
  return tile.houses.filter((l) => { const c = middle(points(l)), q = [((tile.x + c[0] / EXTENT) / n - cover.at.x) * m, ((tile.y + c[1] / EXTENT) / n - cover.at.y) * m]; return !inside(q, cover.hull) && !cover.mids.some((p) => hypot(p[0] - q[0], p[1] - q[1]) < TWIN); });
}

export class AreaStreets {
  /** redraw is called when they have come. */
  constructor(k, home, redraw) { this.k = k; this.home = home; this.redraw = redraw; this.tiles = null; }
  /** Asks for them once when the window is km wide. After an error the map goes on without them, and asks again when it is opened the next time. */
  want(km) {
    if (this.tiles || this.asked || km > LOAD) return; this.asked = true;
    command(this.k._hass, "area_map", { streets: true }).then((r) => { if (!r?.streets?.length) return; this.tiles = r.streets.map((t) => beside(t, this.home.x)); this.redraw(); }).catch(() => {});
  }
  close() { if (!this.tiles) this.asked = false; for (const t of this.tiles || []) t.paths = null; }
  cover(block) { if (this.block !== block) { this.block = block; this.cover_ = coverOf(block); for (const t of this.tiles || []) t.paths = null; } return this.cover_; }
  seen(view, w, h) { const n = 2 ** 14, l = view.x - w / 2 / view.s, r = view.x + w / 2 / view.s, t = view.y - h / 2 / view.s, b = view.y + h / 2 / view.s; return (this.tiles || []).filter(({ x, y }) => (x + 1) / n > l && x / n < r && (y + 1) / n > t && y / n < b); }
  /** wide: the window in pixels, of which w is a little more. C: the colours of the map, with C.block. quick: without edges and paths, there is less to draw. */
  draw(ctx, block, view, w, h, dpr, C, wide = w, quick = false) {
    const km = wide * kmAcross(this.home.y) / view.s, seen = seenAt(km, SEEN); this.want(km); if (!this.tiles || seen <= 0.01) return false;
    const cover = this.cover(block), B = C.block, photo = C.photo, left = 1 - (C.sharp || 0), near = km < CLOSE && !quick; if (left < 0.02) return true;   // an aerial photo has the streets and the houses itself: only the names are added
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineJoin = "round"; ctx.lineCap = "round";
    if (photo) { ctx.globalAlpha = 0.3 * seen * left; ctx.fillStyle = C.land; ctx.fillRect(0, 0, w * dpr, h * dpr); }
    for (const t of this.seen(view, w, h)) {
      const n = 2 ** t.z, at = (v, c, half) => round(((v / n - c) * view.s + half) * dpr), x0 = at(t.x, view.x, w / 2), x1 = at(t.x + 1, view.x, w / 2), y0 = at(t.y, view.y, h / 2), y1 = at(t.y + 1, view.y, h / 2), k = (x1 - x0) / EXTENT, metre = view.s * dpr / (kmAcross((t.y + 0.5) / n) * 1000);
      const P = (t.paths ||= { water: path(t.water, true), houses: path(housesLeft(t, cover), true), roads: Object.fromEntries(Object.entries(t.roads).map(([kind, l]) => [kind, path(l)])) });
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
      const line = (p, colour, px) => { ctx.strokeStyle = colour; ctx.lineWidth = px / k; ctx.stroke(p); };
      if (!photo) { ctx.globalAlpha = seen; ctx.fillStyle = C.land; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); }   // over the thin roads of the coarser tile
      ctx.setTransform(k, 0, 0, (y1 - y0) / EXTENT, x0, y0); ctx.globalAlpha = seen * left * (photo ? 0.45 : 1); ctx.fillStyle = C.sea; ctx.fill(P.water); if (!photo) line(P.water, C.shore, 0.8 * dpr);
      ctx.save(); if (cover?.roads && cover.hull.length > 2) { ctx.beginPath(); ctx.rect(-EXTENT, -EXTENT, 3 * EXTENT, 3 * EXTENT); cover.hull.forEach(([x, y], i) => { const m = kmAcross(cover.at.y) * 1000; ctx[i ? "lineTo" : "moveTo"](((cover.at.x + x / m) * n - t.x) * EXTENT, ((cover.at.y + y / m) * n - t.y) * EXTENT); }); ctx.closePath(); ctx.clip("evenodd"); }
      ctx.globalAlpha = seen * left; const kinds = KINDS.filter(([kind]) => P.roads[kind] && (near || kind !== "path"));
      for (const edge of quick ? [false] : [true, false]) for (const [kind, wide_, least] of kinds) { const px = max(wide_ * metre, least * dpr), big = kind === "main" || kind === "large"; if (kind === "path" || kind === "rail") { if (!edge) line(P.roads[kind], kind === "rail" ? B.line : B.laneEdge, px); } else line(P.roads[kind], edge ? B.laneEdge : big ? B.main : B.lane, edge ? px + 1.6 * dpr : px); }
      ctx.restore(); ctx.globalAlpha = seen * left * (photo ? 0.62 : 1); ctx.fillStyle = B.soft; ctx.fill(P.houses); if (near) line(P.houses, B.softLine, 0.8 * dpr);
      ctx.restore();
    }
    ctx.globalAlpha = 1; return true;
  }
  /** The streets that have a name and are in sight, in the same form as the ones of the block, so that one name is written once. */
  named(block, view, w, h) {
    const at = block?.at || this.home, own = block?.roads || [], km = w * kmAcross(at.y) / view.s; if (!this.tiles || seenAt(km) < 0.9) return { at, roads: own };
    const m = kmAcross(at.y) * 1000, half = [w / 2 / view.s * m, h / 2 / view.s * m], mid = [(view.x - at.x) * m, (view.y - at.y) * m], roads = [...own];
    for (const t of this.seen(view, w, h)) {
      const n = 2 ** t.z; for (const q of (t.named ||= t.names.map(([name, kind, l]) => { const p = points(l).map(([x, y]) => [(t.x + x / EXTENT) / n, (t.y + y / EXTENT) / n]); return { name, wide: WIDE[kind], p, box: [min(...p.map((c) => c[0])), min(...p.map((c) => c[1])), max(...p.map((c) => c[0])), max(...p.map((c) => c[1]))] }; }))) {
        if (q.wide < WIDE.minor) continue; const c = q.box, x = [(c[0] - at.x) * m, (c[2] - at.x) * m], y = [(c[1] - at.y) * m, (c[3] - at.y) * m];
        if (x[1] > mid[0] - half[0] && x[0] < mid[0] + half[0] && y[1] > mid[1] - half[1] && y[0] < mid[1] + half[1]) roads.push({ ...q, p: q.p.map(([a, b]) => [(a - at.x) * m, (b - at.y) * m]) });
      }
    }
    return { at, roads };
  }
}
