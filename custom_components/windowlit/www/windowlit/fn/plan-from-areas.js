/* A first drawing out of the areas in Home Assistant: one room for each area, side by side on its floor, with a door, a window and its lamps.
   Every size is a guess from what the room is called, or from the icon of the area when the name says nothing. The walls are pulled right afterwards (wall-slide.js).
   The drawing is written in the open format and goes through plan-check.js like every other one. Reads only what it is given, saves nothing. */
import { useByIcon } from "./area-icon.js";
import { useByName } from "./room-use.js";
import { outdoorAreas } from "./room-areas.js";
import { LIMIT } from "./planbuild.js";

/** Usual size in m². */
const SIZE = { living: 24, relax: 16, kitchen: 14, bedroom: 12, office: 9, gym: 14, garage: 24, hall: 9, stairs: 5, bath: 6, laundry: 6, sauna: 4, storage: 5 }, OTHER = 11;
const WINDOW = { bath: 0.6, laundry: 0.6, stairs: 0.6, hall: 0.8, living: 2, kitchen: 1.4 }, DARK = new Set(["garage", "sauna", "storage"]);
const CEILING = 2.4, OUT = 0.3, IN = 0.12, NARROW = 1.6, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100, sum = (l, f) => l.reduce((n, x) => n + f(x), 0);

/** The lamps of each area: { area id: [entity] }. A lamp has its own area or that of its device. A group is left out when its lamps are there. */
export function lampsByArea(h) {
  const out = {}, S = h.states || {};
  for (const e of Object.values(h.entities || {})) {
    const id = e && e.entity_id; if (!id || !id.startsWith("light.") || !S[id] || e.hidden || e.hidden_by || e.disabled_by) continue;
    const a = e.area_id || ((h.devices || {})[e.device_id] || {}).area_id; if (a) (out[a] ||= []).push(id);
  }
  const all = new Set(Object.values(out).flat());
  for (const a of Object.keys(out)) out[a] = out[a].filter((id) => { const m = (S[id].attributes || {}).entity_id; return !(Array.isArray(m) && m.length && m.every((x) => all.has(x))); }).sort();
  return out;
}

/** What the box starts with: { rows: [{ id, name, use, lamps, floor }], floors: how many to choose from, names: what they are called in Home Assistant, cellar }. floor is null for an area that is hardly a room of the house. */
export function areaRows(h) {
  const areas = Object.values(h.areas || {}).filter((a) => a && a.area_id), lamps = lampsByArea(h), outside = new Set(outdoorAreas({ room: [] }, h.areas)), used = new Set();
  for (const d of Object.values(h.devices || {})) if (d && d.area_id) used.add(d.area_id); for (const e of Object.values(h.entities || {})) if (e && e.area_id) used.add(e.area_id);
  const rows = areas.map((a) => { const name = String(a.name || a.area_id), use = useByName(name) ?? useByIcon(a.icon); return { id: a.area_id, name, use, lamps: lamps[a.area_id] || [], ha: a.floor_id || null, room: !outside.has(a.area_id) && use !== "outdoors" && (!!use || !!a.floor_id || used.has(a.area_id)) }; });
  // Floors in Home Assistant: by level, and the ones without a level after them in the order they have. Only those with rooms count.
  const F = Object.values(h.floors || {}).filter((f) => f && f.floor_id && rows.some((r) => r.room && r.ha === f.floor_id)).map((f, i) => ({ id: f.floor_id, name: f.name, level: Number.isFinite(f.level) ? f.level : null, i }))
    .sort((a, b) => (a.level ?? 1e3 + a.i) - (b.level ?? 1e3 + b.i)).slice(0, LIMIT.storeys), at = new Map(F.map((f, i) => [f.id, i])), cellars = F.filter((f) => f.level != null && f.level < 0).length;
  const ground = Math.min(cellars, Math.max(0, F.length - 1));
  for (const r of rows) r.floor = !r.room || (r.ha && F.length && !at.has(r.ha)) ? null : r.ha ? at.get(r.ha) ?? 0 : ground;
  return { rows, floors: Math.min(LIMIT.storeys, Math.max(2, F.length + 1)), names: F.map((f) => f.name || ""), cellar: cellars === 1 && F.length > 1 };
}

const sizeOf = (r) => SIZE[r.use] || OTHER;
/** Side by side in a row, each as wide as its share, none narrower than a passage. */
function widths(list, W) {
  const least = Math.min(NARROW, W / list.length), free = W - least * list.length, over = list.map((r) => Math.max(0.1, sizeOf(r) - 4)), all = sum(over, (x) => x), out = []; let x = 0, s = 0;
  list.forEach((r, i) => { s += least + (free * over[i]) / all; const to = i === list.length - 1 ? W : r1(s); out.push([x, to]); x = to; }); return out;
}
/** Two rows that weigh about the same. The kitchen stands beside the living room, the garage last. */
function twoRows(list) {
  const rows = [[], []], w = [0, 0], put = (r, i) => { rows[i].push(r); w[i] += sizeOf(r); }, by = [...list].sort((a, b) => sizeOf(b) - sizeOf(a)), living = by.find((r) => r.use === "living"), kitchen = living && by.find((r) => r.use === "kitchen");
  if (living) put(living, 1); if (kitchen) put(kitchen, 1);
  for (const r of by) if (r !== living && r !== kitchen) put(r, w[0] <= w[1] ? 0 : 1);
  if (!rows[0].length) put(rows[1].pop(), 0);
  return rows.map((l) => [...l.filter((r) => r.use !== "garage"), ...l.filter((r) => r.use === "garage")]);
}
/** The rooms of one floor as boxes { r, x0, y0, x1, y1 } that fill W × D. With a hall it lies in the middle and every room has a door to it. */
function boxes(list, W, D) {
  const hall = list.length > 3 && (list.find((r) => r.use === "hall") || list.find((r) => r.use === "stairs")), rest = list.filter((r) => r !== hall), row = (l, y0, y1) => widths(l, W).map(([x0, x1], i) => ({ r: l[i], x0, y0, x1, y1 }));
  if (rest.length < 4 && !hall) return row([...rest].sort((a, b) => (a.use === "garage") - (b.use === "garage")), 0, D);
  const [a, b] = twoRows(rest), deep = hall ? r1(Math.min(D * 0.3, Math.max(NARROW, sizeOf(hall) / W))) : 0, share = Math.min(0.6, Math.max(0.4, sum(a, sizeOf) / sum(rest, sizeOf))), y = r1((D - deep) * share);
  return [...row(a, 0, y), ...(hall ? [{ r: hall, x0: 0, y0: y, x1: W, y1: r1(y + deep), hall: true }] : []), ...row(b, r1(y + deep), D)];
}
/** The walls between and around the boxes, cut where another wall meets them: { a, b, in: [box, box?] }. */
function wallsOf(B) {
  const out = [];
  for (const flat of [true, false]) {
    const [p0, p1, q0, q1] = flat ? ["x0", "x1", "y0", "y1"] : ["y0", "y1", "x0", "x1"];
    for (const q of [...new Set(B.flatMap((b) => [b[q0], b[q1]]))].sort((a, b) => a - b)) {
      const cut = [...new Set(B.flatMap((b) => (b[q0] === q || b[q1] === q ? [b[p0], b[p1]] : [])))].sort((a, b) => a - b);
      for (let i = 1; i < cut.length; i++) {
        const [s, e] = [cut[i - 1], cut[i]], beside = B.filter((b) => (b[q0] === q || b[q1] === q) && b[p0] <= s && b[p1] >= e); if (!beside.length) continue;
        out.push({ a: flat ? [s, q] : [q, s], b: flat ? [e, q] : [q, e], in: beside, long: r2(e - s) });
      }
    }
  }
  return out;
}
/** Points spread evenly in a box, n of them. */
function spread(b, n) {
  const w = b.x1 - b.x0, d = b.y1 - b.y0, across = Math.min(n, Math.max(1, Math.round(Math.sqrt((n * w) / d)))), down = Math.ceil(n / across);
  return Array.from({ length: n }, (_, i) => { const y = Math.floor(i / across), here = y === down - 1 ? n - across * (down - 1) : across; return [r2(b.x0 + (w * ((i % across) + 0.5)) / here), r2(b.y0 + (d * (y + 0.5)) / down)]; });
}

/** The drawing in the open format. rows as areaRows gives them, with the floors somebody chose; null when no area has a floor. */
export function planOf(rows, { cellar = false, apartment = false, ceiling = CEILING } = {}) {
  const picked = rows.filter((r) => r.floor != null).slice(0, LIMIT.room), used = [...new Set(picked.map((r) => r.floor))].sort((a, b) => a - b); if (!picked.length) return null;
  const floors = used.map((f) => picked.filter((r) => r.floor === f)), size = Math.max(...floors.map((l) => sum(l, sizeOf))) * (floors.some((l) => l.length > 3) ? 1.08 : 1);
  const widest = Math.max(...floors.map((l) => (l.length > 3 ? Math.ceil(l.length / 2) : l.length))), W = r1(Math.max(Math.sqrt(size * 1.5), widest * (NARROW + 0.6))), D = r1(Math.max(size / W, 3)), below = cellar && used[0] === 0 && used.length > 1, entry = below ? 1 : 0;
  const d = { v: 2, bodies: [{ id: "k1", floors: floors.length, ceiling, ceiling_from: "guess", ...(below ? { base: -ceiling } : {}), roof: apartment ? { shape: "none" } : { shape: "gable", pitch: 27, ridge: "x" } }], walls: [], rooms: [], openings: [], lights: [] };
  floors.forEach((list, floor) => {
    const B = boxes(list, W, D), walls = wallsOf(B), hole = (w, type, width, extra) => { if (w.long >= width + 0.3) d.openings.push({ id: `o${d.openings.length + 1}`, wall: w.id, type, pos: r2(w.long / 2), width, size_from: "guess", ...extra }); };
    for (const w of walls) { w.id = `w${d.walls.length + 1}`; d.walls.push({ id: w.id, a: w.a, b: w.b, t: w.in.length > 1 ? IN : OUT, floor }); }
    B.forEach((b) => {
      d.rooms.push({ id: `r${d.rooms.length + 1}`, name: b.r.name, area_id: b.r.id, floor, size_from: "guess", p: [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]] });
      spread(b, b.r.lamps.length).forEach(([x, y], i) => d.lights.push({ entity: b.r.lamps[i], x, y, floor }));
    });
    // Every room is reached: from the hall when there is one, else from a room that is reached already, by the longest wall they share.
    const start = B.find((b) => b.hall) || B.find((b) => b.r.use === "hall") || B.find((b) => b.r.use === "living") || B[0], reached = new Set([start]), inner = walls.filter((w) => w.in.length === 2), doors = new Set();
    for (let w; (w = inner.filter((v) => reached.has(v.in[0]) !== reached.has(v.in[1])).sort((p, q) => q.in.includes(start) - p.in.includes(start) || q.long - p.long)[0]);) { w.in.forEach((b) => reached.add(b)); doors.add(w); hole(w, "door", 0.8); }
    const outer = (b) => walls.filter((w) => w.in.length === 1 && w.in[0] === b).sort((p, q) => q.long - p.long);
    let front = null; if (floor === entry) { front = outer(start).slice(-1)[0]; if (front) hole(front, "door", 0.9); }
    for (const b of B) {
      const free = outer(b).filter((w) => w !== front); if (!free.length) continue;
      if (b.r.use === "garage" && floor === entry) hole(free[0], "garage_door", 2.4); else if (!DARK.has(b.r.use)) hole(free[0], "window", WINDOW[b.r.use] || 1.2);
    }
  });
  return d;
}
