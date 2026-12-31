/* What is inside a wall, written down in the home binder: its layers, the paint of each side, what is hidden in it, and photos from before it was closed.
   Kept in a part of its own (sg_home_walls) beside the rooms and the things of the binder: an older Windowlit does not know the part and skips it, and reads the rest of the binder as before.
   sg_home_walls: { id of the wall: {
     at      { a, b, t, arc, storey, plus, minus }: the wall as it was drawn when this was last followed. plus and minus: [from, to] of that face, along the middle of the wall
     drawn   { plus, minus, t, arc }: how long each face was, how thick and how round, when somebody last saved the page of the wall
     sides   { plus, minus }: the name of the room on each side, "" outdoors. Only told when the wall is gone
     from    "plus" | "minus": the side that the list of layers begins at, the outside of an outer wall
     layers  [{ kind, mm, text }], studs (metres from centre to centre), paint { plus, minus }, date, note
     marks   [{ id, side, kind, how, from: "a" | "b", p: [[along, up], …], text }]: metres along the face from the corner at that end of the wall, and up from the floor
     photos  [{ media, text, side }]: only where a picture is in the media folder of Home Assistant, never the picture } }
   plus is the side of the normal that the drawing uses, [-uy, ux], and minus the other. Only counts and rules here: nothing knows about the page. */
import { arcOf, circle, curveOf, near, on, openingAt } from "./wall-arc.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { doorLik } from "./opening-type.js";

export const WALLS_KEY = "sg_home_walls", SIDES = ["plus", "minus"], ENDS = ["a", "b"];
/** The words are said by the page. A kind that a newer Windowlit has is kept, and shown as something else. */
export const LAYERS = { panel: "Panel", air: "Air gap", insulation: "Insulation", studs: "Studs", filled: "Studs with insulation between them", board: "Board", plaster: "Plaster", masonry: "Brick, block or concrete", other: "Something else" };
export const KINDS = { wire: "Wire", pipe: "Pipe", box: "Junction box", batten: "Backing board", other: "Something else" };
export const HOWS = { measured: "Measured", photo: "Seen in a photo", guess: "A guess" };
export const MOST = { layers: 20, marks: 60, points: 20, photos: 12 };
const TEXT = { paint: 80, layer: 60, mark: 120, photo: 120, note: 240 }, SMALL = 0.03, LEAST = 0.05, { abs, hypot, max, min, round, sign } = Math;
const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v), num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi, has = (o, k) => Object.hasOwn(o, k) && o[k] != null;
const r3 = (v) => round(v * 1000) / 1000 + 0, level = (x) => x.storey || 0, copy = (v) => (v == null ? v : JSON.parse(JSON.stringify(v))), same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// ---- what may be saved
const line = (v, most) => typeof v === "string" && !!v.trim() && v.length <= most && !/[\u0000-\u001f\u007f]/.test(v);
/** Text without links, as in the rest of the binder. */
export const fitsText = (v, what) => line(v, TEXT[what]) && !/(?:[a-z][a-z0-9+.-]*:\/\/|www\.|^\/\/|^\\\\|^(?:data|javascript|mailto|file):)/i.test(v.trim());
export const longest = (what) => TEXT[what];
export function fitsDate(v) { if (typeof v !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(v + "T00:00:00Z"); return !isNaN(d) && d.toISOString().slice(0, 10) === v; }
/** A picture in the media folder of Home Assistant, which nobody can fetch without signing in. Never /local, which is the folder www and open to everyone, and never an address on the net. */
export const fitsMedia = (v) => typeof v === "string" && v.length <= 400 && /^media-source:\/\/media_source\/[^/?#\\]+\/[^?#\\\u0000-\u001f]*\.(?:jpe?g|png|webp|gif|avif|heic)$/i.test(v) && !/(?:^|\/)(?:\.\.?|www)(?:\/|$)/i.test(v.slice(28));
const word = (v) => typeof v === "string" && /^[a-z][a-z0-9_-]{0,23}$/i.test(v), side = (v) => SIDES.includes(v), pt = (v, n = 1e4) => Array.isArray(v) && v.length === 2 && v.every((x) => num(x, -n, n));
const list = (v, most, ok) => Array.isArray(v) && v.length <= most && v.every((x) => isMap(x) && ok(x)), opt = (o, k, ok) => o[k] == null || ok(o[k]);
const FIELDS = {
  at: (v) => isMap(v) && pt(v.a) && pt(v.b) && num(v.t, 0, 5) && opt(v, "arc", (x) => num(x, -180, 180)) && opt(v, "storey", (x) => num(x, -9, 99)) && SIDES.every((s) => opt(v, s, (x) => pt(x))),
  drawn: (v) => isMap(v) && [...SIDES, "t"].every((k) => opt(v, k, (x) => num(x, 0, 1e4))) && opt(v, "arc", (x) => num(x, -180, 180)),
  sides: (v) => isMap(v) && SIDES.every((s) => opt(v, s, (x) => typeof x === "string" && x.length <= 200)),
  from: side, studs: (v) => num(v, 0.05, 5), date: fitsDate, note: (v) => fitsText(v, "note"),
  paint: (v) => isMap(v) && SIDES.every((s) => opt(v, s, (x) => fitsText(x, "paint"))),
  layers: (v) => list(v, MOST.layers, (x) => word(x.kind) && opt(x, "mm", (n) => num(n, 0.1, 2000)) && opt(x, "text", (t) => fitsText(t, "layer"))),
  marks: (v) => list(v, MOST.marks, (x) => word(x.id) && side(x.side) && word(x.kind) && word(x.how) && ENDS.includes(x.from) && Array.isArray(x.p) && x.p.length > 0 && x.p.length <= MOST.points && x.p.every((q) => pt(q, 1000)) && opt(x, "text", (t) => fitsText(t, "mark"))),
  photos: (v) => list(v, MOST.photos, (x) => fitsMedia(x.media) && opt(x, "text", (t) => fitsText(t, "photo")) && opt(x, "side", side)),
};
/** What somebody has written, as against where the wall is. */
export const WRITTEN = ["layers", "studs", "paint", "date", "note", "marks", "photos"];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : isMap(v) ? Object.values(v).some((x) => x != null) : v != null && v !== "");
export const isEmpty = (e) => !e || !WRITTEN.some((k) => filled(e[k]));
/** true, or what is wrong. A field that a newer Windowlit has written is no fault, and is saved again as it was. */
export function validWall(id, e) {
  if (typeof id !== "string" || !id || id.length > 160 || /^(__proto__|constructor|prototype)$/.test(id)) return "invalid id";
  return isMap(e) && !isEmpty(e) && Object.entries(FIELDS).every(([k, ok]) => opt(e, k, ok)) && new Set((e.marks || []).map((m) => m.id)).size === (e.marks || []).length ? true : "what is written about a wall cannot be read";
}
/** { walls: { id: entry }, bad: [id] }: those that cannot be read are left where they are, and never written over. */
export function readWalls(v) { const walls = {}, bad = []; for (const [id, e] of Object.entries(isMap(v) ? v : {})) if (validWall(id, e) === true) walls[id] = e; else bad.push(id); return { walls, bad }; }
/** An entry to save: no empty fields, whole millimetres. Null when nothing is written in it. */
export function tidy(e) {
  const out = {}; for (const [k, v] of Object.entries(e)) if (k in FIELDS ? filled(v) : v != null) out[k] = copy(v);
  for (const k of ["paint", "sides"]) if (out[k]) out[k] = Object.fromEntries(Object.entries(out[k]).filter(([, x]) => x != null && (k === "sides" || x !== "")));
  for (const k of ["layers", "marks", "photos"]) if (out[k]) out[k] = out[k].map((x) => Object.fromEntries(Object.entries(x).filter(([, y]) => y != null && y !== "")));
  if (out.marks) out.marks = out.marks.map((m) => ({ ...m, p: m.p.map((q) => q.map(r3)) }));
  if (!out.layers) delete out.from; return isEmpty(out) ? null : out;
}
export const newMarkId = (marks) => { let n = 1; while ((marks || []).some((m) => m.id === "m" + n)) n++; return "m" + n; };

// ---- the wall as it is drawn
/** The middle line of an end of a wall: where it is, which way the wall goes from there, and its normal. */
const endOf = (w, c, e) => { const { p, u, n } = on(c, e === "a" ? 0 : c.length); return { p, n, into: e === "a" ? u : [-u[0], -u[1]] }; };
/** How far the corner is from the end of the wall on side d (1 or -1), into the wall above 0: { s, corner }. No corner: the wall ends in the open, or goes on in another wall in line with it. */
function cornerAt(w, c, e, d, walls) {
  const { p, n, into } = endOf(w, c, e), half = (w.t || 0) / 2, inner = [], outer = [];
  for (const x of walls) {
    if (x.id === w.id || level(x) !== level(w)) continue; const q = curveOf(x), m = near(q, p); if (m.d > max(SMALL, x.t / 2) || !q.length) continue;
    const across = m.u[0] * into[1] - m.u[1] * into[0]; if (abs(across) < 0.1) continue;   // in line with this wall
    const reaches = (way) => [q.a, q.b].some((z) => ((z[0] - p[0]) * n[0] + (z[1] - p[1]) * n[1]) * way > half + 0.01), to = sign(m.n[0] * into[0] + m.n[1] * into[1]) || 1;
    // where the face of this wall meets the face of the other one: the near one in a room, the far one round an outer corner
    const at = (way) => { const f = [m.p[0] + m.n[0] * to * way * x.t / 2 - p[0] - n[0] * d * half, m.p[1] + m.n[1] * to * way * x.t / 2 - p[1] - n[1] * d * half]; return (f[0] * m.u[1] - f[1] * m.u[0]) / (into[0] * m.u[1] - into[1] * m.u[0]); };
    if (reaches(d)) inner.push(at(1)); else if (reaches(-d)) outer.push(at(-1));
  }
  return inner.length ? { s: max(...inner), corner: true } : outer.length ? { s: min(...outer), corner: true } : { s: 0, corner: false };
}
const inRing = (P, [x, z]) => P.reduce((is, a, i) => { const b = P[(i + 1) % P.length]; return (a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] ? !is : is; }, false);
/** The rooms that lie on one side of a wall, from its start to its end. */
export function roomsBeside(plan, w, s) {
  const c = curveOf(w), d = s === "plus" ? 1 : -1, out = [], off = (w.t || 0) / 2 + 0.15;
  for (let i = 1; i < 12; i++) { const { p, n } = on(c, c.length * i / 12), q = [p[0] + n[0] * d * off, p[1] + n[1] * d * off], r = (plan.room || []).find((x) => level(x) === level(w) && inRing(x.p, q)); if (r && !out.includes(r)) out.push(r); }
  return out;
}
/** One side of a wall, as somebody who stands in front of it sees it: { side, w, from, to: along the middle of the wall, k: metres on the face for a metre there, length, heights: at a and at b, left: the end to the left, corner: { a, b }, rooms, holes }.
    holes: its doors and windows { id, type, x0, x1: from the left, y0, y1 }. */
export function faceOf(plan, w, s) {
  const c = curveOf(w), d = s === "plus" ? 1 : -1, k = c.turn ? (c.radius - d * sign(c.turn) * (w.t || 0) / 2) / c.radius : 1, A = cornerAt(w, c, "a", d, plan.wallList), B = cornerAt(w, c, "b", d, plan.wallList);
  const from = A.s, to = max(from + 0.01, c.length - B.s), rooms = roomsBeside(plan, w, s), high = max(0, ...rooms.map((r) => r.ceilHeight || 0)) || ceilingOf(bodyIn(plan, w), level(w)) || 2.4;
  const f = { side: s, w, from, to, k, length: (to - from) * k, heights: w.tops ? [...w.tops] : [high, high], whole: c.length, left: s === "plus" ? "a" : "b", corner: { a: A.corner, b: B.corner }, rooms, holes: [] };
  f.holes = (plan.openings || []).filter((o) => o.wall === w.id).map((o) => { const { s0, s1 } = openingAt(w, o), x = [s0, s1].map((v) => toLeft(f, (v - from) * k, "a")).sort((p, q) => p - q), y0 = o.passage || doorLik(o.type) ? 0 : o.sill || 0; return { id: o.id, type: o.type, x0: x[0], x1: x[1], y0, y1: y0 + (o.height || 2) }; });
  return f;
}
/** Metres along the face from one end, as metres from its left edge, and back again. */
export const toLeft = (f, x, from) => (from === f.left ? x : f.length - x);
/** How high the wall is, x metres from its left edge. */
export function heightAt(f, x) { const s = f.from + (f.left === "a" ? x : f.length - x) / f.k, q = min(1, max(0, s / (f.whole || 1))); return f.heights[0] + (f.heights[1] - f.heights[0]) * q; }
/** The points of a mark from the left edge of the wall: [[x, y]]. */
export const pointsOf = (f, m) => m.p.map(([x, y]) => [toLeft(f, x, m.from), y]);

const placeNow = (plan, w) => { const F = SIDES.map((s) => faceOf(plan, w, s)), arc = arcOf(w); return { at: { a: w.a.map(r3), b: w.b.map(r3), t: r3(w.t || 0), ...(arc && { arc }), ...(level(w) && { storey: level(w) }), plus: [r3(F[0].from), r3(F[0].to)], minus: [r3(F[1].from), r3(F[1].to)] }, sides: Object.fromEntries(F.map((f) => [f.side, f.rooms.map((r) => r.nameLabel || r.id).slice(0, 3).join(", ").slice(0, 200)])), drawn: { plus: r3(F[0].length), minus: r3(F[1].length), t: r3(w.t || 0), ...(arc && { arc }) } }; };
/** The entry with where its wall is now. page: somebody saves the page of the wall, and has seen how long it is. */
export function placed(plan, w, e, page = true) { const n = placeNow(plan, w); return { ...e, at: n.at, sides: n.sides, drawn: page || !e.drawn ? n.drawn : e.drawn }; }
/** The side that the layers are counted from when nobody has chosen: outdoors, when only one side is. */
export const outsideOf = (plan, w) => { const [p, m] = SIDES.map((s) => roomsBeside(plan, w, s).length); return !m && p ? "minus" : "plus"; };

/** The layers together against the wall in the drawing, which is never changed: { mm, drawn, off, unknown }. off: how much thicker the drawing is. unknown: layers without a thickness. */
export function sumOf(layers, t) { const l = layers || [], mm = round(l.reduce((s, x) => s + (x.mm || 0), 0) * 10) / 10, drawn = round((t || 0) * 1000); return { mm, drawn, off: round((drawn - mm) * 10) / 10, unknown: l.filter((x) => !x.mm).length }; }

// ---- what does not fit any longer
/** What is wrong with one mark on its wall: "beyond" the end of it, "above" it, in a door or a window ("opening", hole), or null. */
export function misfit(f, m) {
  const P = pointsOf(f, m); if (P.some(([x]) => x < -0.011 || x > f.length + 0.011)) return { why: "beyond" }; if (P.some(([x, y]) => y < -0.011 || y > heightAt(f, x) + 0.011)) return { why: "above" };
  const T = P.length === 1 ? P : P.slice(1).flatMap((b, i) => Array.from({ length: 41 }, (_, k) => [0, 1].map((j) => P[i][j] + (b[j] - P[i][j]) * k / 40)));
  const hole = f.holes.find((h) => T.some(([x, y]) => x > h.x0 + 0.02 && x < h.x1 - 0.02 && y > h.y0 + 0.02 && y < h.y1 - 0.02)); return hole ? { why: "opening", hole } : null;
}
/** What has happened to the wall since its page was saved: { longer: { side: metres }, bent, thicker: metres }, each only when it is so. */
export function since(plan, w, e) {
  const d = e.drawn, out = {}; if (!d) return out; const arc = arcOf(w), longer = {}; for (const s of SIDES) if (has(d, s)) { const v = r3(faceOf(plan, w, s).length - d[s]); if (abs(v) >= 0.02) longer[s] = v; }
  if (Object.keys(longer).length) out.longer = longer; if (abs(arc - (d.arc || 0)) >= 1) out.bent = true; if (has(d, "t") && abs((w.t || 0) - d.t) >= 0.005) out.thicker = r3((w.t || 0) - d.t); return out;
}

// ---- the entry follows its wall
const curveAt = (at) => circle(at.a, at.b, at.arc || 0), lengthNow = (w) => curveOf(w).length;
/** Where wall x lies along the line c, or null when it lies somewhere else: { s0, s1, turned: it goes the other way }. */
function along(c, x) { const q = curveOf(x), P = [0, 0.5, 1].map((k) => near(c, on(q, q.length * k).p)); if (q.length < LEAST || P.some((m) => m.d > SMALL)) return null; const a = P[0].s, b = P[2].s; return abs(b - a) < LEAST ? null : { s0: min(a, b), s1: max(a, b), turned: a > b }; }
/** The walls that a change has cut off from another: { new id: [of, s0, s1] }, metres along the wall that it was a part of. before and after are the drawing on each side of one change, known: what was found earlier. */
export function cutsOf(before, after, known = {}) {
  const was = new Map(before.wallList.map((w) => [w.id, w])), now = new Map(after.wallList.map((w) => [w.id, w])), out = {}; for (const [id, c] of Object.entries(known || {})) if (now.has(id)) out[id] = c;
  for (const x of after.wallList) if (!was.has(x.id) && !out[x.id]) for (const p of before.wallList) {
    if (level(p) !== level(x)) continue; const c = curveOf(p), m = along(c, x), left = now.get(p.id); if (!m || !left || curveOf(left).length > c.length - LEAST) continue;   // a wall that is cut keeps its id and gets shorter: a drawing that came in the place of another has cut nothing
    out[x.id] = [p.id, r3(m.s0), r3(m.s1)]; break;
  }
  return out;
}
/** The parts that the wall of an entry has become: [{ w, s0, s1, turned }] along the wall as it was. */
function partsOf(id, e, plan, cuts, taken) {
  const c = curveAt(e.at), W = new Map(plan.wallList.map((w) => [w.id, w])), own = W.get(id), range = new Map([[id, [0, c.length]]]);
  for (const [x, [of, a, b]] of Object.entries(cuts || {})) { const r = range.get(of); if (!r || taken(x)) continue; const s0 = r[0] + a, s1 = min(r[1], r[0] + b); if (s1 - s0 < LEAST / 2) continue; range.set(x, [s0, s1]); if (s0 - r[0] > r[1] - s1) range.set(of, [r[0], s0]); else range.set(of, [s1, r[1]]); }
  if (range.size > 1) return [...range].filter(([x]) => W.has(x)).map(([x, [s0, s1]]) => ({ w: W.get(x), s0, s1, turned: false }));
  if (own && curveOf(own).length > c.length - LEAST) return [{ w: own, s0: 0, s1: c.length, turned: false, whole: true }];
  const others = plan.wallList.filter((w) => w.id !== id && level(w) === (e.at.storey || 0) && !taken(w.id)).map((w) => ({ w, ...along(c, w) })).filter((x) => x.s1), mine = own && along(c, own);
  if (own && (!others.length || !mine)) return [{ w: own, s0: 0, s1: c.length, turned: false, whole: true }];
  return [...(own ? [{ w: own, ...mine }] : []), ...others].sort((a, b) => a.s0 - b.s0);
}
/** A line of points, cut to the part between two places along the wall. */
function clip(P, lo, hi) {
  if (P.length === 1) return P[0][0] >= lo && P[0][0] < hi ? [P] : []; const out = []; let run = null;
  for (let i = 1; i < P.length; i++) {
    const [a, b] = [P[i - 1], P[i]], d = b[0] - a[0], t = d ? [(lo - a[0]) / d, (hi - a[0]) / d].sort((x, y) => x - y) : a[0] >= lo && a[0] < hi ? [0, 1] : [1, 0], t0 = max(0, t[0]), t1 = min(1, t[1]);
    if (t0 >= t1) { run = null; continue; } const at = (k) => (k === 0 ? a : k === 1 ? b : [a[0] + d * k, a[1] + (b[1] - a[1]) * k]); if (!run || t0 > 0) out.push(run = [at(t0)]); run.push(at(t1)); if (t1 < 1) run = null;
  }
  return out;
}
const other = (s) => (s === "plus" ? "minus" : "plus"), turn = (o) => (o ? Object.fromEntries(Object.entries(o).map(([k, v]) => [SIDES.includes(k) ? other(k) : k, v])) : o);
/** The marks and what else is said of a side, on the other side when the wall is drawn the other way. */
function sidesTurned(e, out) { out.paint = turn(e.paint); out.from = e.from && other(e.from); out.photos = (e.photos || []).map((x) => (x.side ? { ...x, side: other(x.side) } : x)); return out; }
/** Metres along the face for a metre along the middle, for a wall as it was. */
const faceScale = (at, c, s) => (c.turn ? (c.radius - (s === "plus" ? 1 : -1) * sign(c.turn) * at.t / 2) / c.radius : 1), flip = (end) => (end === "a" ? "b" : "a");
/** The entry as it is on one part of its wall. c: the wall as it was. A measure is still from a corner that is there: the one it was taken from, else the one at the other end, else where the wall was cut. */
function forPart(plan, e, c, { w, s0, s1, turned }) {
  const out = copy(e), L = lengthNow(w), corner = { a: s0 < LEAST, b: s1 > c.length - LEAST };
  out.marks = (e.marks || []).flatMap((m) => {
    const [lo, hi] = e.at[m.side] || [0, c.length], k = faceScale(e.at, c, m.side), S = m.p.map(([x, y]) => [m.from === "a" ? lo + x / k : hi - x / k, y]), sd = turned ? other(m.side) : m.side, f = faceOf(plan, w, sd);
    const end = corner[m.from] ? m.from : corner[flip(m.from)] ? flip(m.from) : null, from = !end ? "a" : turned ? flip(end) : end;
    const x = (s) => (end === "a" ? (s - lo) * k : end === "b" ? (hi - s) * k : ((turned ? L - (s - s0) : s - s0) - f.from) * f.k);
    return clip(S, corner.a ? -Infinity : s0, corner.b ? Infinity : s1).map((P, i) => ({ ...m, ...(i && { id: m.id + "x" + i }), side: sd, from, p: P.map(([s, y]) => [r3(x(s)), r3(y)]) }));
  });
  return tidy(placed(plan, w, turned ? sidesTurned(e, out) : out));
}
/** Two lines that were one: the end of the first is where the other begins. long: { side: how long that face is }, for two that are measured from different corners. */
function joined(marks, long) {
  const out = []; for (const q of marks) {
    const near1 = out.find((x) => x.side === q.side && x.from !== q.from && x.kind === q.kind && x.how === q.how && x.text === q.text), flipped = near1 && q.p.length > 1 && { ...q, from: near1.from, p: q.p.map(([x, y]) => [r3(long[q.side] - x), y]) };
    const m = flipped && [near1.p[0], near1.p.at(-1)].some((a) => [flipped.p[0], flipped.p.at(-1)].some((z) => hypot(a[0] - z[0], a[1] - z[1]) < 0.02)) ? flipped : q;
    const i = out.findIndex((x) => x.p.length > 1 && m.p.length > 1 && ["side", "kind", "how", "from", "text"].every((k) => x[k] === m[k]) && [x.p.at(-1), x.p[0]].some((q) => [m.p[0], m.p.at(-1)].some((z) => hypot(q[0] - z[0], q[1] - z[1]) < 0.02)));
    if (i < 0) { out.push(m); continue; } const x = out[i], meets = (q, z) => hypot(q[0] - z[0], q[1] - z[1]) < 0.02, A = meets(x.p[0], m.p[0]) || meets(x.p[0], m.p.at(-1)) ? [...x.p].reverse() : x.p, B = meets(A.at(-1), m.p[0]) ? m.p : [...m.p].reverse();
    const P = [...A, ...B.slice(1)].filter((q, j, l) => !j || j === l.length - 1 || abs((l[j][0] - l[j - 1][0]) * (l[j + 1][1] - l[j - 1][1]) - (l[j][1] - l[j - 1][1]) * (l[j + 1][0] - l[j - 1][0])) > 1e-3); out[i] = { ...x, p: P };
  }
  return out;
}
const faceLengths = (plan, w) => Object.fromEntries(SIDES.map((s) => [s, faceOf(plan, w, s).length]));
/** Two entries for one wall. Null when something would be lost, as when both say how the wall is made and not the same. */
function merge(a, b, long) {
  if (["layers", "studs", "date", "note", "from"].some((k) => filled(a[k]) && filled(b[k]) && !same(a[k], b[k])) || SIDES.some((s) => a.paint?.[s] && b.paint?.[s] && a.paint[s] !== b.paint[s])) return null;
  const out = { ...copy(b), ...copy(a) }, marks = [...(a.marks || [])]; for (const m of b.marks || []) if (!marks.some((x) => same({ ...x, id: 0 }, { ...m, id: 0 }))) marks.push(marks.some((x) => x.id === m.id) ? { ...m, id: newMarkId([...marks, ...b.marks]) } : m);
  const photos = [...(a.photos || []), ...(b.photos || []).filter((x) => !(a.photos || []).some((y) => y.media === x.media))]; if (a.paint || b.paint) out.paint = { ...b.paint, ...a.paint };
  out.marks = joined(marks, long); out.photos = photos; return out.marks.length > MOST.marks || photos.length > MOST.photos ? null : tidy(out);
}
/** Every entry where its wall is now. entries: those that can be read. cuts: what is known from the drawing tool (cutsOf). What is given is left alone.
    { entries, changed, gone: [id], news: [{ id, how, to: [id] }] }. how: "split" its wall is several now, "moved" another wall is in its place, "gone" there is no wall there. An entry is never thrown away: one without a wall stays, and is told. */
export function follow(entries, plan, cuts = {}) {
  const out = {}, news = [], gone = [], ids = new Set(plan.wallList.map((w) => w.id)), taken = (x) => Object.hasOwn(entries, x) && !!entries[x];
  for (const [id, e] of Object.entries(entries)) {
    if (!e.at) { const w = plan.wallList.find((x) => x.id === id); if (w) out[id] = placed(plan, w, e); else { out[id] = e; gone.push(id); } continue; }
    const c = curveAt(e.at), parts = partsOf(id, e, plan, cuts, taken);
    if (parts.length === 1 && parts[0].whole) { out[id] = placed(plan, parts[0].w, e, false); continue; }
    if (parts.length) { for (const p of parts) { const x = forPart(plan, e, c, p); if (x) out[p.w.id] = out[p.w.id] ? merge(out[p.w.id], x, faceLengths(plan, p.w)) || out[p.w.id] : x; } news.push({ id, how: parts.length > 1 ? "split" : "moved", to: parts.map((p) => p.w.id) }); continue; }
    out[id] = e; if (!ids.has(id)) gone.push(id);
  }
  for (const id of [...gone]) {   // a wall that was one with another before, as after Undo of a cut
    const e = out[id]; if (!e.at) continue; const old = { id, a: e.at.a, b: e.at.b, arc: e.at.arc, t: e.at.t, storey: e.at.storey }, x = plan.wallList.map((w) => [w, level(w) === level(old) && along(curveOf(w), old)]).find(([, m]) => m); if (!x) continue;
    const [w, m] = x, there = out[w.id], moved = inside(plan, e, w, m), all = there ? merge(there, moved, faceLengths(plan, w)) : moved; if (!all) continue;
    out[w.id] = tidy(placed(plan, w, all)); delete out[id]; gone.splice(gone.indexOf(id), 1); news.push({ id, how: "moved", to: [w.id] });
  }
  for (const id of gone) news.push({ id, how: "gone", to: [] });
  return { entries: out, gone, news, changed: !same(out, entries) };
}
/** The entry of a wall that has become a part of w, from m.s0 to m.s1 along it. */
function inside(plan, e, w, { s0, s1, turned }) {
  const c = curveAt(e.at), L = lengthNow(w), out = copy(e), whereIs = { a: turned ? s1 : s0, b: turned ? s0 : s1 }, realEnd = (s) => (s < LEAST ? "a" : s > L - LEAST ? "b" : null);
  out.marks = (e.marks || []).map((m) => {
    const [lo, hi] = e.at[m.side] || [0, c.length], k = faceScale(e.at, c, m.side), sd = turned ? other(m.side) : m.side, f = faceOf(plan, w, sd), kept = realEnd(whereIs[m.from]), from = kept || realEnd(whereIs[flip(m.from)]) || "a";
    return { ...m, side: sd, from, p: kept ? m.p : m.p.map(([v, y]) => { const s = m.from === "a" ? lo + v / k : hi - v / k, z = turned ? s1 - s : s0 + s; return [r3((from === "a" ? z - f.from : f.to - z) * f.k), y]; }) };
  });
  return turned ? sidesTurned(e, out) : out;
}
