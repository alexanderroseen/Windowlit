// What a painter or a floor layer asks for, room by room: the floor, the walls without their openings, and the paint for them. The only place that works it out; plan-sheet-view.js shows it and prints it.
// The walls are measured in the house file itself, on the face that the room sees, so an opening of any shape, a low wall and a gable count as they are drawn. Metres; nothing is saved.
import { areaText, dimensionsOf, inFeet, outlineOf } from "./dimensions.js";
import { floorsOf, MARGIN, PAPER, esc, r2, width } from "./plan-sheet.js";
import { floorOf, isOutdoors, roomUses, things } from "./room-use.js";
import { ceilOf } from "./room-at.js";
import { within } from "./ground-height.js";
import { number } from "../overview.js";
import { say } from "./lang.js";

const WALL = /^(vagg|wall|gable)|^tak_gavel_/, WET = new Set(["bath", "laundry", "sauna"]), WATER = new Set("shower rainShower bathtub builtInBathtub".split(" "));
const IN = 0.03, STEP = 0.1, FT2 = 0.09290304, GALLON = 3.785411784;   // metres: how far behind its face a wall is measured, and between two measures along it
/** How far the paint goes, in the units of the home: [usual, least, most]. m² per litre, or ft² per gallon. */
export const COVERS = (h) => (inFeet(h) ? [350, 50, 800] : [8, 1, 20]);
export const COATS = [1, 2, 3, 4];

/** The parts of the walls that are in one piece, as triangles in metres. Each is closed, so a line upwards goes in and out of it by turns. */
function wallPieces(data) {
  const out = [];
  for (const o of data.object || []) if (WALL.test(o.n || "")) for (const { p, i } of o.core || o.d || []) {
    if (!p || !i) continue;
    const at = new Map(), up = [], root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    const id = Array.from({ length: p.length / 3 }, (_, q) => { const k = [0, 1, 2].map((e) => Math.round(p[q * 3 + e] * 100)).join(); if (!at.has(k)) { at.set(k, up.length); up.push(up.length); } return at.get(k); });
    for (let q = 0; q < i.length; q += 3) { up[root(id[i[q]])] = root(id[i[q + 1]]); up[root(id[i[q + 1]])] = root(id[i[q + 2]]); }
    const pieces = new Map(), P = (a) => [p[a * 3] / 100, p[a * 3 + 1] / 100, p[a * 3 + 2] / 100];
    for (let q = 0; q < i.length; q += 3) { const r = root(id[i[q]]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push([P(i[q]), P(i[q + 1]), P(i[q + 2])]); }
    for (const t of pieces.values()) { const all = t.flat(); out.push({ t, box: [0, 2].flatMap((e) => { const v = all.map((c) => c[e]); return [Math.min(...v), Math.max(...v)]; }) }); }
  }
  return out;
}
/** Where a line straight up through x, z is inside one of the pieces: [[from, to]] in order, joined where they meet. */
function inside(pieces, x, z) {
  const spans = [];
  for (const { t, box } of pieces) {
    if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue; const ys = [];
    for (const [a, b, c] of t) {
      const D = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(D) < 1e-9) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / D, v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / D;
      if (u >= 0 && v >= 0 && u + v <= 1) ys.push(u * a[1] + v * b[1] + (1 - u - v) * c[1]);
    }
    ys.sort((p, q) => p - q); for (let k = 0; k + 1 < ys.length; k += 2) if (ys[k + 1] - ys[k] > 1e-6) spans.push([ys[k], ys[k + 1]]);
  }
  spans.sort((p, q) => p[0] - q[0]); const out = [];
  for (const [a, b] of spans) { const last = out[out.length - 1]; if (last && a <= last[1] + 0.001) last[1] = Math.max(last[1], b); else out.push([a, b]); }
  return out;
}
/** The height of the ceiling over a point in a room: that of the room, or of the piece of a sloping roof or an open loft that is over it (room.vault). */
function ceiling(data, r, x, z) {
  let y = null;
  for (const { ring, y: h } of r.vault || []) if (within(x, z, ring)) {
    const [a, b] = ring; let c = 2; const D = (k) => (b[0] - a[0]) * (ring[k][1] - a[1]) - (b[1] - a[1]) * (ring[k][0] - a[0]); for (let k = 3; k < ring.length; k++) if (Math.abs(D(k)) > Math.abs(D(c))) c = k;
    const d = D(c); if (Math.abs(d) < 1e-9) continue; const q = ring[c], u = ((x - a[0]) * (q[1] - a[1]) - (z - a[1]) * (q[0] - a[0])) / d, v = ((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])) / d, t = h[0] + u * (h[1] - h[0]) + v * (h[c] - h[0]); y = y == null ? t : Math.min(y, t);
  }
  for (const q of data.room) if (q.holes && q.storey > r.storey && (q.body || "") === (r.body || "") && q.holes.some((p) => within(x, z, p))) y = Math.min(y ?? Infinity, floorOf(q));   // through a hole in the floor above: from there on the wall is counted with that room
  return y ?? floorOf(r) + ceilOf(data, r);
}
/** The walls of one room: { wall, openings } in m². ring: its outline between the walls. A side without a wall, as between two open rooms, has none. */
function wallsOf(data, r, ring, pieces) {
  const raw = outlineOf(r), turn = Math.sign(ring.reduce((s, [a, b], i) => { const [c, d] = ring[(i + 1) % ring.length]; return s + a * d - c * b; }, 0)) || 1, y0 = floorOf(r); let wall = 0, openings = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) return;
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1] * turn, -u[0] * turn], drawn = raw.length === ring.length ? (raw[i][0] - a[0]) * n[0] + (raw[i][1] - a[1]) * n[1] : 0, deep = [IN, drawn / 2, drawn].filter((v, k) => !k || v > IN);   // n: out of the room. To the line it is drawn along, the middle of the wall: a thinner piece of wall begins further in
    const near = pieces.filter(({ box }) => { const x = [a[0], b[0]], z = [a[1], b[1]], m = 0.5; return box[1] > Math.min(...x) - m && box[0] < Math.max(...x) + m && box[3] > Math.min(...z) - m && box[2] < Math.max(...z) + m; });
    // between two corners of a wall or an opening everything is straight: the middle is the mean
    const marks = new Set([0, L]); for (const { t } of near) for (const c of t.flat()) { const s = (c[0] - a[0]) * u[0] + (c[2] - a[1]) * u[1], o = (c[0] - a[0]) * n[0] + (c[2] - a[1]) * n[1]; if (s > 0 && s < L && o > -0.1 && o < 0.7) marks.add(Math.round(s * 1e4) / 1e4); }
    const l = [...marks].sort((p, q) => p - q);
    for (let k = 0; k + 1 < l.length; k++) {
      const parts = Math.ceil((l[k + 1] - l[k]) / STEP), w = (l[k + 1] - l[k]) / parts; if (w < 1e-6) continue;
      for (let j = 0; j < parts; j++) {
        const s = l[k] + (j + 0.5) * w, x = a[0] + u[0] * s, z = a[1] + u[1] * s, top = ceiling(data, r, x - n[0] * 0.0005, z - n[1] * 0.0005);
        let spans = []; for (const o of deep) { spans = inside(near, x + n[0] * o, z + n[1] * o).map(([p, q]) => [Math.max(p, y0), Math.min(q, top)]).filter(([p, q]) => q - p > 0.001); if (spans.length) break; }
        if (!spans.length) continue; const end = spans[spans.length - 1]; if (top - end[1] < 0.05) end[1] = top;   // under a roof the wall is cut a little below it
        const m = spans.reduce((q, [p, t]) => q + t - p, 0); wall += m * w; openings += (end[1] - y0 - m) * w;
      }
    }
  });
  return { wall, openings };
}
/** Every room indoors, from the ground up: { id, name, storey, floor, wall, openings, wet }, in m². k: the card, or { _data }. wet: a bathroom, a laundry or a sauna. */
export function amountsOf(k) {
  const data = k?._data; if (!data) return []; const list = things(k), uses = roomUses(k, list), pieces = wallPieces(data), by = new Map(data.room.map((r) => [r.id, r]));
  return floorsOf(data).flatMap((storey) => dimensionsOf(data, storey).rooms.filter((q) => !isOutdoors(data, by.get(q.id))).map((q) => ({
    id: q.id, name: q.name, storey, floor: q.area, ...wallsOf(data, by.get(q.id), q.ring, pieces), wet: WET.has(uses[q.id]?.use) || list.some((t) => t.room === q.id && WATER.has(t.type)) })));
}
/** Litres of paint for so many m². covers: m² per litre, or ft² per gallon in a home with feet. */
export const litres = (h, area, { coats, covers }) => (inFeet(h) ? area / FT2 / covers * GALLON : area / covers) * coats;
/** Rounded up to a tenth: too little paint is worse than a little left. */
export const paintText = (h, l) => { const v = Math.ceil((inFeet(h) ? l / GALLON : l) * 10 - 1e-6) / 10; return inFeet(h) ? say("{n} gal", { n: number(v) }) : say("{n} l", { n: number(v) }); };
const coversText = (h, v) => (inFeet(h) ? `${number(v, 0)} ft²` : `${number(v, 1)} m²`), sum = (l, f) => l.reduce((s, r) => s + r[f], 0);

/** What the table says, the same on the screen and on paper. o: { coats, covers, floorName(storey) }. */
export function amountsTable(h, rooms, o) {
  const row = (name, l, more = {}) => ({ name, floor: areaText(h, sum(l, "floor")), wall: areaText(h, sum(l, "wall")), openings: areaText(h, sum(l, "openings")), paint: paintText(h, litres(h, sum(l, "wall"), o)), ...more });
  const storeys = [...new Set(rooms.map((r) => r.storey))], wet = rooms.filter((r) => r.wet), dry = rooms.filter((r) => !r.wet), rows = [];
  for (const s of storeys) { if (storeys.length > 1) rows.push({ heading: o.floorName(s) }); for (const r of rooms) if (r.storey === s) rows.push(row(r.name, [r], { wet: r.wet })); }
  const sums = [row(say("All rooms"), rooms), ...(wet.length && dry.length ? [row(say("Of that in dry rooms"), dry), row(say("Of that in wet rooms"), wet)] : [])];
  return { head: [say("Room"), say("Floor area"), say("Wall area"), say("Openings"), say("Paint needed")], rows, sums, notes: [
    say(o.coats === 1 ? (inFeet(h) ? "Paint for one coat on the walls, when a gallon covers {a}." : "Paint for one coat on the walls, when a litre covers {a}.") : (inFeet(h) ? "Paint for {n} coats on the walls, when a gallon covers {a}." : "Paint for {n} coats on the walls, when a litre covers {a}."), { n: o.coats, a: coversText(h, o.covers) }),
    say("The walls are counted up to the ceiling or the sloping roof, without doors, windows and open passages. The ceiling and the reveals are not in it."),
    ...(wet.length ? [say("A wet room needs tiles or paint made for wet rooms, so it has a sum of its own.")] : [])] };
}

const LINE = 6.2, TOP = 17;   // mm
const cut = (s, w, size) => { let t = String(s); if (width(t, size) <= w) return t; while (t.length > 1 && width(t + "…", size) > w) t = t.slice(0, -1); return t.trimEnd() + "…"; };
/** Text in lines that are no wider than w. */
const lines = (s, w, size) => s.split(" ").reduce((l, word) => { const t = l.length ? `${l[l.length - 1]} ${word}` : word; if (l.length && width(t, size) <= w) l[l.length - 1] = t; else l.push(word); return l; }, []);
/** A table on paper, upright, as many sheets as it takes: [{ svg, page }]. T: { title, head: [five], rows, sums, notes }, a row is { heading } or { name, small, cells: [four] }. o: { name, date, paper }. */
export function tableSheets(h, T, o) {
  const [H, W] = PAPER[o.paper] || (inFeet(h) ? PAPER.letter : PAPER.a4), right = W - MARGIN, col = (right - MARGIN) * 0.17, at = [3, 2, 1, 0].map((n) => right - col * n), first = at[0] - col - MARGIN;
  const text = (x, y, t, size = 3.2, more = "") => `<text x="${r2(x)}" y="${r2(y)}" font-size="${size}" ${more}>${esc(t)}</text>`, rule = (y, more = 'stroke="#bbb" stroke-width=".12"') => `<path d="M${MARGIN} ${r2(y)}H${r2(right)}" ${more}/>`, end = 'text-anchor="end"';
  const cells = (y, r, bold = "") => { const small = r.small ? ` · ${r.small}` : "", name = cut(r.name, first - width(small, 2.6), 3.2); return text(MARGIN, y, name, 3.2, bold).replace("</text>", small ? `<tspan font-size="2.6" fill="#444">${esc(small)}</tspan></text>` : "</text>") + r.cells.map((t, i) => text(at[i], y, t, 3.2, `${end} ${bold}`)).join(""); };
  const lineOf = (y, r, bold) => (r.heading ? text(MARGIN, y, r.heading, 3.2, 'font-weight="600"') : cells(y, r, bold));
  const notes = [...T.notes, say("Worked out from the model of the home. Measure on site before you order or build.")].flatMap((n) => lines(n, right - MARGIN, 2.8)), foot = T.sums.length * LINE + 6 + notes.length * 4.2, room = Math.floor((H - 2 * MARGIN - TOP - LINE) / LINE), last = Math.floor((H - 2 * MARGIN - TOP - LINE - foot) / LINE);
  const pages = [[]]; T.rows.forEach((r, i) => { const page = pages[pages.length - 1]; if (page.length >= room - (r.heading ? 1 : 0)) pages.push([r]); else page.push(r); }); if (pages[pages.length - 1].length > last) pages.push([]);   // a heading is never last on its sheet
  const title = [o.name, T.title].filter(Boolean).join(" · ");
  return pages.map((rows, n) => {
    const s = [text(MARGIN, MARGIN + 5, cut(title, right - MARGIN, 4.6), 4.6, 'font-weight="600"'), text(MARGIN, MARGIN + 10.5, [o.date, pages.length > 1 && say("Sheet {a} of {b}", { a: n + 1, b: pages.length })].filter(Boolean).join(" · "), 2.8)]; let y = MARGIN + TOP + 3;
    s.push(text(MARGIN, y, T.head[0], 2.8, 'fill="#444"'), ...at.map((x, i) => text(x, y, T.head[i + 1], 2.8, `${end} fill="#444"`)), rule(y + 2, 'stroke="#111" stroke-width=".25"'));
    for (const r of rows) { y += LINE; s.push(lineOf(y, r), rule(y + 2)); }
    if (n === pages.length - 1) { s.push(rule(y + 2, 'stroke="#111" stroke-width=".25"')); T.sums.forEach((r, i) => { y += LINE; s.push(lineOf(y, r, i ? "" : 'font-weight="600"')); }); y += 6; for (const t of notes) { y += 4.2; s.push(text(MARGIN, y, t, 2.8, 'fill="#444"')); } }
    return { page: [W, H], svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}" font-family="Geist,Roboto,Helvetica,Arial,sans-serif" fill="#111"><title>${esc(title)}</title><rect width="${W}" height="${H}" fill="#fff"/>${s.join("")}</svg>` };
  });
}
/** The table on paper. o as in amountsTable, and { name, date, paper }. */
export function amountSheets(h, rooms, o) {
  if (!rooms.length) return []; const T = amountsTable(h, rooms, o), row = (r) => (r.heading ? r : { name: r.name, small: r.wet ? say("wet room") : "", cells: [r.floor, r.wall, r.openings, r.paint] });
  return tableSheets(h, { ...T, title: say("Areas and paint"), rows: T.rows.map(row), sums: T.sums.map(row) }, o);
}
