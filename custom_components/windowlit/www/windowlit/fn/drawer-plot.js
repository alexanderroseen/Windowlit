/* What is drawn on the plot is chosen and changed in the drawing: a corner, a side or the whole of it is dragged, and its measures are seen meanwhile. The shapes are counted in plot-shape.js.
   By finger what is chosen can be dragged, and beside it the picture moves. By mouse everything can be dragged at once. By keyboard: Enter chooses at the cursor, Alt and the arrows move, S puts a corner on the side, Delete takes away.
   rt = the drawing tool. rt.plotPick: { kind, id, side?, corner? }, looked up every time, so that Undo keeps it. */
import { esc, number } from "../overview.js";
import { surface, inside } from "./planbuild.js";
import { num } from "./opening-type.js";
import { say } from "./lang.js";
import { alignTo } from "./draw-align.js";
import { deckPoint, deckSides, deckStart, setDeckSide } from "./deck-measure.js";
import { moveSteps, stepIds } from "./deck-steps.js";
import { LINE, SPECIES } from "./drawer-green.js";
import { zoneLost } from "./drawer-outdoor.js";
import { html as also, press } from "./drawer-under.js";
import { crownRadius } from "./tree-shapes.js";
import { heightName, signed } from "./drawer-heights.js";
import { markName } from "./drawer-path.js";
import { pathOutline } from "./plot-path.js";
import { joinsOf, moveBack, moveIn, nearOf } from "./plot-near.js";
import { dropCorner, follow, moveAll, moveCorner, moveSide, normalOf, outwards, shapesOf, sideAt, sidesOf, splitSide, stairsAfter, stretch } from "./plot-shape.js";

const m2 = (v) => number(v, 2), { abs, hypot, max, min, round } = Math, PARTS = ["plot", "mark", "deck", "beds", "lines", "tree", "height"], WALL = 0.3, dot = (a, b) => a[0] * b[0] + a[1] * b[1], minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const clone = (x) => (x == null ? x : JSON.parse(JSON.stringify(x))), keep = (plan) => Object.fromEntries(PARTS.map((k) => [k, clone(plan[k])])), put = (plan, was) => { for (const k of PARTS) if (was[k] == null) delete plan[k]; else plan[k] = clone(was[k]); };
export const on = (rt) => rt.krMode === "plot" && rt.tools === "tchoose";
const find = (rt, v) => v && shapesOf(rt.plan).find((s) => s.kind === v.kind && s.id === v.id);
/** What is chosen, as it is now: { s: the shape, side, corner }, or null. */
export function chosen(rt) { const v = rt.plotPick, s = find(rt, v); if (!s) return null; return { s, side: v.side != null && v.side < sidesOf(s.p, s.closed) ? v.side : null, corner: v.corner != null && s.p[v.corner] ? v.corner : null }; }
const walls = (rt, s) => (s.kind === "deck" ? rt.deckHome().walls : []), lengths = (rt, s) => (s.dot ? [] : s.closed ? deckSides(s.p, walls(rt, s)).map((x) => x.length) : s.p.slice(1).map((q, i) => hypot(q[0] - s.p[i][0], q[1] - s.p[i][1])));

export function name(rt, s) {
  const n = (rt.plan[s.kind] || []).indexOf?.(s.item) + 1;
  return s.kind === "plot" ? say("Plot boundary") : s.kind === "deck" ? say("Deck {n}", { n }) : s.kind === "mark" ? markName(rt.plan.mark, n - 1) : s.kind === "height" ? heightName(rt.plan.height, n - 1) : s.kind === "beds" ? s.item.nameLabel || say("Flowerbed {n}", { n }) : s.kind === "lines" ? `${say((LINE[s.item.sort] || LINE.fence)[0])} ${n}` : s.item.nameLabel || `${say((SPECIES[s.item.species] || SPECIES.young)[0])} ${n}`;
}
/** "24.5 m²" for what is closed, and else the length along it. A path has its width too, and a height how high it is. */
const extent = (rt, s) => (s.kind === "height" ? `${signed(s.item.h)}${s.dot ? "" : `, ${size(rt, s)}`}` : size(rt, s));
const size = (rt, s) => (s.way ? `${m2(lengths(rt, s).reduce((a, b) => a + b, 0))} × ${m2(s.way.w)} m` : s.kind === "tree" ? say("{a} m high", { a: number(s.item.h, 1) }) : s.closed && !s.loop ? `${number(abs(surface(s.p)), 1)} m²` : `${m2(lengths(rt, s).reduce((a, b) => a + b, 0))} m`);
const sideText = (rt, s, i) => say("Side {n}: {a} m", { n: i + 1, a: m2(lengths(rt, s)[i]) });
/** How far the shape is from the boundary and the house: { plot, house, over }. */
const near2 = (rt, s) => (s.kind === "height" ? { plot: null, over: 0, house: s.dot ? null : nearOf(s, null, rt.plan.wallList.filter((w) => !w.storey)).house } : nearOf(s.way ? { ...s, p: s.ring, closed: true } : s, rt.plan.plot?.p, rt.plan.wallList.filter((w) => !w.storey)));
function nearText(rt, s) {
  const n = near2(rt, s), t = []; if (n.over) t.push(say("Reaches {a} m outside the boundary", { a: m2(n.over) })); else if (n.plot && n.plot.d > 0.005) t.push(say("To the boundary: {a} m", { a: m2(n.plot.d) }));
  if (n.house && n.house.d > 0.005) t.push(say("To the house: {a} m", { a: m2(n.house.d) })); return t.join(" · ");
}
function told(rt) {
  const c = chosen(rt); if (!c) return say("Nothing selected."); const { s, side, corner } = c, L = lengths(rt, s), n = s.p.length; let t = `${name(rt, s)}, ${extent(rt, s)}.`;
  if (corner != null) t += " " + say("Corner {n}: {a}.", { n: corner + 1, a: [s.closed || corner ? L[(corner + n - 1) % n] : null, L[corner]].filter((v) => v != null).map((v) => m2(v) + " m").join(" · ") }); else if (side != null) t += " " + sideText(rt, s, side) + "."; const beside = nearText(rt, s); return beside ? `${t} ${beside}.` : t;
}
const WHY = { small: "It stops here: a side would be shorter than 0.1 m.", crosses: "It stops here: it would lie across itself.", few: "No more corners can be removed.", many: "At most 64 corners.", none: "Nothing is changed.", house: "The house is at both ends of the side, so its length cannot be changed.", size: "The length must be between 0.1 and 100 metres.", tight: "It stops here: the path would turn too sharply for its width." };
const why = (x) => say(WHY[x] || WHY.none);

// ---- where things are on the screen
/** The round handle that moves the whole of it: in the middle of a surface, beside a line, and under what is small and under the plot boundary, which has the house in its middle. Always in the picture. */
function handle(rt, s) {
  if (s.dot) return rt.toSk(s.p[0]); const { w, h } = rt.size(), P = s.p.map((q) => rt.toSk(q)), X = P.map((q) => q[0]), Y = P.map((q) => q[1]), [x0, x1, y0, y1] = [min(...X), max(...X), min(...Y), max(...Y)]; let at;
  if (s.closed && !s.loop && s.kind !== "plot" && x1 - x0 > 130 && y1 - y0 > 130) at = [(x0 + x1) / 2, (y0 + y1) / 2]; else if (s.closed) at = [x0 + (x1 - x0) * (s.kind === "plot" ? 0.75 : 0.5), y1 + 40];   // beside the measure of the side
  else { const k = (s.p.length - 1) >> 1, [a, b] = sideAt(P, k), N = normalOf(P, k), d = N[1] < 0 ? -58 : 58; at = [(a[0] + b[0]) / 2 + N[0] * d, (a[1] + b[1]) / 2 + N[1] * d]; }
  return [max(30, min(w - 30, at[0])), max(30, min(h - 46, at[1]))];
}
const off = ([ax, ay], [bx, by], x, y) => { const vx = bx - ax, vy = by - ay, t = max(0, min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1))); return hypot(x - ax - vx * t, y - ay - vy * t); };
/** The part of a shape that is under a point on the screen: { corner } or { side }, with how far away it is. */
function part(rt, s, x, y) {
  const P = s.p.map((q) => rt.toSk(q)), R = rt.reach(); let best = null; P.forEach((q, k) => { const d = hypot(q[0] - x, q[1] - y); if (d < R && (!best || d < best.d)) best = { corner: k, d }; }); if (best) return best;
  for (let k = 0; k < sidesOf(P, s.closed); k++) { const d = off(...sideAt(P, k), x, y); if (d < R && (!best || d < best.d)) best = { side: k, d }; } return best;
}
/** What is under a point on the screen: { kind, id, side?, corner?, all? }. What is chosen comes first, then a tree, a line, a side or a corner, and last the smallest surface. */
export function hit(rt, x, y) {
  const c = chosen(rt), of = (s, more) => ({ kind: s.kind, id: s.id, ...more }), R = rt.reach();
  if (c) { const p = !c.s.dot && part(rt, c.s, x, y); if (p?.corner != null) return of(c.s, { corner: p.corner }); const [a, b] = handle(rt, c.s); if (hypot(a - x, b - y) < max(R, 15)) return of(c.s, { all: true }); if (p) return of(c.s, { side: p.side }); }
  const all = shapesOf(rt.plan), p = rt.toV(x, y); let best = null;
  for (const s of all) if (s.dot) { const [a, b] = rt.toSk(s.p[0]), d = hypot(a - x, b - y); if (d < R && (!best || d < best.d)) best = { s, d, all: true }; } if (best) return of(best.s, { all: true });
  for (const lines of [true, false]) { for (const s of all) if (!s.dot && (s.kind === "lines") === lines) { const q = part(rt, s, x, y); if (q && (!best || (q.corner != null) > (best.q.corner != null) || ((q.corner != null) === (best.q.corner != null) && q.d < best.q.d - 1))) best = { s, q }; } if (best) return of(best.s, best.q.corner != null ? { corner: best.q.corner } : { side: best.q.side }); }
  for (const s of all) { const r = s.kind === "tree" ? s.item.r || crownRadius(s.item.species === "shrub" ? "young" : s.item.species, s.item.h) : 0, ring = s.ring || (s.closed && !s.loop ? s.p : null), A = r ? Math.PI * r * r : ring ? abs(surface(ring)) : 0; if (r ? hypot(p[0] - s.p[0][0], p[1] - s.p[0][1]) < r : ring && inside(p, ring)) if (!best || A < best.A) best = { s, A }; }
  return best ? of(best.s, {}) : null;
}

// ---- one change
/** A path keeps its width: the change with its new outline, or why it cannot be. */
const fit = (s, r) => { if (!s.way || !r.ok) return r; const ring = pathOutline(r.p, s.way.w); return ring ? { ...r, ring } : { ok: false, why: "tight" }; };
/** Puts the change r of what is chosen into the plan. was: the shape before. What has the same corners as the plot boundary goes along. */
function set(rt, s, r, whole) {
  const { plan } = rt, x = s.item, was = s.p; if (s.dot) { [x.x, x.z] = r.p[0]; return; } if (s.way) { x.way = { ...x.way, p: r.p }; x.p = r.ring; return; }
  if (s.kind === "plot") for (const o of shapesOf(plan)) if (["mark", "beds", "lines", "height"].includes(o.kind) && !o.dot) { let p = follow(was, r, o);
    if (!p) { const back = moveBack(o, was), q = back && follow(was, r, { ...o, p: back.p }); p = q && moveIn({ ...o, p: q }, r.p)?.p; }   // a hedge just inside the boundary goes along too
    if (p && o.way) { const ring = pathOutline(p, o.way.w); if (ring) { o.item.way = { ...o.item.way, p }; o.item.p = ring; } } else if (p) o.item.p = o.loop ? [...p, p[0].slice()] : p;
  }
  if (s.kind === "deck") moveSteps(plan.deck, x, r, whole);   // the steps against its side go along
  if (x.stairs && !whole) x.stairs = stairsAfter(x.stairs, was, r); x.p = s.loop ? [...r.p, r.p[0].slice()] : r.p;
}
/** A change from a button, a field or a key: one step back. place: what is chosen afterwards. */
function change(rt, s, got, then, whole) { const r = fit(s, got); if (!r.ok) { rt.modeKey(why(r.why), true); return false; } rt.before(); set(rt, s, r, whole); if (then) rt.plotPick = { kind: s.kind, id: s.id, ...then }; rt.outdoorNewItem(); rt.modeKey(told(rt), true); return true; }

// ---- where a drag goes: in line with corners and the house first, then whole steps
function near(rt) { return min((rt.finger ? 12 : 8) / rt.view.s, 0.15); }
/** The corners of the house and of everything else on the plot. own: also those of the shape itself, but for the one that is dragged. */
function corners(rt, s, but, own = true) { const along = s.kind === "deck" ? stepIds(rt.plan.deck, s.item) : new Set(); return [...rt.corner(true), ...shapesOf(rt.plan).flatMap((o) => (o.kind === "deck" && along.has(o.id) ? [] : o.kind === s.kind && o.id === s.id ? (own ? o.p.filter((_, k) => k !== but) : []) : o.p))]; }
const grid = (rt) => { const c = rt.gridCell(); return (v) => round(v / c) * c; };
function guide(rt, at, lines) { rt.mark = at; rt.guides = { at, lines: lines.filter((q) => hypot(q[0] - at[0], q[1] - at[1]) > 0.005) }; }
function cornerTo(rt, g, p) {
  const { s } = g, C = g.others, step = rt.gridCell(), n = near(rt);
  if (s.kind === "deck") {
    const H = rt.deckHome(), own = s.p.filter((_, k) => k !== g.corner), start = deckStart(p, H.walls, WALL, (v, k) => { const l = own.find((q) => abs(q[k] - v) <= n); return l ? l[k] : grid(rt)(v); }); if (start) { guide(rt, start, []); return start; }
    const a = alignTo(p, C, n, (v) => v), q = deckPoint(a ? a.p : p, { ...H, corners: own, step, fixed: [0, 1].map((k) => !!a && a.lines.some((l) => l[k] === a.p[k])) }); if (q) { guide(rt, q, a ? a.lines.filter((l) => abs(l[0] - q[0]) < 0.005 || abs(l[1] - q[1]) < 0.005) : []); return q; }
  }
  const a = alignTo(p, C, n, grid(rt)), q = a ? a.p : p.map(grid(rt)); guide(rt, q, a ? a.lines : []); return q;
}
function sideTo(rt, g, d) {
  const { s, side } = g, N = normalOf(s.p, side), at = dot(s.p[side], N), n = near(rt), step = rt.gridCell(), Q = [...g.others.map((q) => ({ v: dot(q, N), q }))];
  for (const w of rt.deckHome().walls) { if (w.arc) continue; const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; if (abs(dot(N, [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L])) > 0.01) continue; const c = dot(w.a, N); for (const k of s.kind === "deck" ? [0] : [-1, 1]) Q.push({ v: c + k * w.t / 2, wall: true }); }
  let best = null; for (const x of Q) { const e = abs(x.v - at - d); if (e <= (x.wall ? max(n, 0.1) : n) && (!best || e < best.e - 1e-6)) best = { ...x, e }; } rt.guides = null; if (best) { if (best.q) g.line = best.q; return best.v - at; }
  const r = moveSide(s.p, side, d, s.closed), len = s.p.length, by = s.closed || side ? (side + len - 1) % len : side + 1; if (!r.ok || r.p.length !== len || (!s.closed && len === 2)) return round(d / step) * step;
  const L = lengths(rt, { ...s, p: r.p })[by], [a, b] = sideAt(s.p, by), v = [(b[0] - a[0]) / hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / hypot(b[0] - a[0], b[1] - a[1])], k = dot(v, N) * (by === side + 1 ? -1 : 1); return d + (round(L / step) * step - L) * k;   // the side beside it gets an even measure
}
function allTo(rt, g, d) {
  const n = near(rt), step = rt.gridCell(), out = [0, 1].map((k) => { let best = null; for (const p of g.s.p) for (const q of g.others) { const e = q[k] - p[k] - d[k]; if (abs(e) <= n && (!best || abs(e) < abs(best.e))) best = { e, q, p }; } return best; });
  const by = [0, 1].map((k) => (out[k] ? d[k] + out[k].e : round(d[k] / step) * step)), b = out[0] || out[1]; if (b) guide(rt, [b.p[0] + by[0], b.p[1] + by[1]], [out[0], out[1]].filter((x) => x && x.p === b.p).map((x) => x.q)); else rt.guides = null; return by;
}

// ---- finger and mouse
/** What a drag from here takes hold of, or null when the picture moves. A finger only drags what is chosen. */
export function grab(rt, x, y) {
  const h = hit(rt, x, y), v = rt.plotPick; if (!h || (h.corner == null && h.side == null && !h.all)) return null; if (rt.finger && !(v && find(rt, v) && v.kind === h.kind && v.id === h.id)) return null;
  const s = find(rt, h); return { ...h, s: { ...s, p: clone(s.p) }, was: keep(rt.plan), others: corners(rt, s, h.corner, !h.all), done: false, why: "", moved: "" };
}
/** x and z: metres from where the finger took hold. The shape stays in the last place where it could be. */
export function drag(rt, g, x, z) {
  const { s } = g, d = [x, z], first = !g.last; let r, key; g.line = null;
  if (g.corner != null) { const to = cornerTo(rt, g, [s.p[g.corner][0] + x, s.p[g.corner][1] + z]); r = moveCorner(s.p, g.corner, to, s.closed); key = to.join(); }
  else if (g.side != null) { const by = sideTo(rt, g, dot(d, normalOf(s.p, g.side))); r = moveSide(s.p, g.side, by, s.closed); key = by.toFixed(4); }
  else { const by = allTo(rt, g, d); r = moveAll(s.p, by); key = by.map((v) => v.toFixed(4)).join(); }
  r = fit(s, r);
  rt.lens = rt.finger && g.corner != null; if (first) rt.plotPick = { kind: g.kind, id: g.id, ...(g.corner != null ? { corner: g.corner } : g.side != null ? { side: g.side } : {}) };
  if (key !== g.last) {
    g.last = key; g.why = r.ok ? "" : why(r.why);
    if (r.ok) {
      const still = JSON.stringify(r.p) === JSON.stringify(s.p); if (!g.done && !still) { rt.before(); g.done = true; }
      if (g.done) { put(rt.plan, g.was); const now = find(rt, g); set(rt, now, r, g.all); if (g.side != null) { rt.plotPick.side = r.edge[g.side]; if (g.line) guide(rt, r.p[r.edge[g.side]], [g.line]); } } g.still = still;
    }
  }
  if (g.corner != null) { const c = chosen(rt); if (c) rt.mark = c.s.p[g.corner].slice(); } rt.draw(); rt.modeKey(g.why || told(rt));
}
export function drop(rt, g, cancelled = false) {
  rt.lens = null; rt.guides = null; if (g.done && (cancelled || g.still)) { put(rt.plan, g.was); rt.hist.pop(); if (g.side != null) rt.plotPick = { kind: g.kind, id: g.id, side: g.side }; g.done = false; }
  if (!g.done) { rt.updTools(); rt.drawSide(); rt.draw(); if (g.why) rt.modeKey(g.why, true); return; }
  rt.outdoorNewItem(); rt.modeKey(told(rt) + (g.why ? " " + g.why : ""), true);
}
export function tap(rt, x, y) { const h = hit(rt, x, y); if (h) delete h.all; rt.plotPick = h; const more = press(rt, x, y); rt.drawSide(); rt.draw(); rt.modeKey(told(rt) + more, true); return true; }
export function choose(rt, v) { rt.plotPick = v; rt.drawSide(); rt.draw(); rt.modeKey(told(rt), true); }
export const nameOf = (rt, t) => name(rt, shapesOf(rt.plan).find((s) => s.kind === t.type && s.id === t.id));
/** Everything on the plot that lies at p, or within R metres of it: trees, then lines and the boundary, then the surfaces with the smallest first. */
export function under(rt, p, R) {
  const radius = (s) => s.item.r || crownRadius(s.item.species === "shrub" ? "young" : s.item.species, s.item.h), away = (s) => { let d = Infinity; for (let k = 0; k < sidesOf(s.p, s.closed); k++) d = min(d, off(...sideAt(s.p, k), ...p)); return d; }, size = (s) => abs(surface(s.p)), all = shapesOf(rt.plan), area = (s) => s.closed && !s.loop && s.kind !== "plot";
  return [...all.filter((s) => s.kind === "tree" && hypot(p[0] - s.p[0][0], p[1] - s.p[0][1]) < max(R, radius(s))), ...all.filter((s) => s.kind !== "tree" && !area(s) && away(s) < R), ...all.filter((s) => s.kind !== "tree" && area(s) && (inside(p, s.p) || away(s) < R)).sort((a, b) => size(a) - size(b))];
}
/** Says what is chosen, after a tap in 3D. */
export function tellPicked(rt) { rt.modeKey(told(rt), true); }
export function cursor(rt, x, y) { const h = hit(rt, x, y); return !h ? "" : h.all ? "grab" : h.corner != null || h.side != null ? "move" : "pointer"; }
/** The two sides at the corner that is dragged, over the enlarged picture. */
export function lensText(rt) { const c = on(rt) && chosen(rt); if (!c || c.corner == null) return ""; const L = lengths(rt, c.s), n = c.s.p.length; return [c.s.closed || c.corner ? L[(c.corner + n - 1) % n] : null, L[c.corner]].filter((v) => v != null).map((v) => `${m2(v)} m`).join(" · "); }

// ---- the drawing
export function draw(rt, x, label, RF) {
  const c = on(rt) && chosen(rt); if (!c) return; const { s, side, corner } = c, P = s.p.map((q) => rt.toSk(q)), L = lengths(rt, s), line = (a, b) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }; x.save(); x.setLineDash([]); x.lineCap = "round";
  if (s.dot) { const [a, b] = P[0]; x.strokeStyle = RF.dark; x.lineWidth = 6; x.beginPath(); x.arc(a, b, 17, 0, 7); x.stroke(); x.strokeStyle = RF.current; x.lineWidth = 3; x.stroke(); }
  L.forEach((_, k) => { const e = sideAt(P, k); x.strokeStyle = RF.dark; x.lineWidth = k === side ? 9 : 5; line(...e); x.strokeStyle = RF.current; x.lineWidth = k === side ? 6 : 2.5; line(...e); });
  if (!s.dot) P.forEach(([a, b], k) => { const r = k === corner ? 8 : 5; x.fillStyle = k === corner ? RF.current : RF.dark; x.strokeStyle = k === corner ? "#fff" : RF.current; x.lineWidth = 2; x.beginPath(); x.rect(a - r, b - r, 2 * r, 2 * r); x.fill(); x.stroke(); });
  if (!s.dot) { const [a, b] = handle(rt, s); x.fillStyle = RF.dark; x.strokeStyle = RF.current; x.lineWidth = 2; x.beginPath(); x.arc(a, b, 14, 0, 7); x.fill(); x.stroke(); x.beginPath(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { x.moveTo(a, b); x.lineTo(a + u * 9, b + v * 9); x.moveTo(a + u * 6 - v * 3, b + v * 6 - u * 3); x.lineTo(a + u * 9, b + v * 9); x.lineTo(a + u * 6 + v * 3, b + v * 6 + u * 3); } x.stroke(); }
  // the shortest way to the boundary and to the house, dashed, with its length
  const ways = near2(rt, s), measures = []; x.setLineDash([5, 4]);
  for (const n of [!ways.over && ways.plot, ways.house]) if (n && n.d > 0.005) { const a = rt.toSk(n.from), b = rt.toSk(n.to); if (hypot(b[0] - a[0], b[1] - a[1]) < 14) continue; x.strokeStyle = RF.dark; x.lineWidth = 4; line(a, b); x.strokeStyle = RF.current; x.lineWidth = 1.5; line(a, b); measures.push([`${m2(n.d)} m`, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); }
  x.restore(); x.font = "600 13px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  L.forEach((v, k) => { const [a, b] = sideAt(P, k); if (hypot(b[0] - a[0], b[1] - a[1]) < 46 && k !== side) return; const N = normalOf(P, k), o = s.closed ? outwards(P) : 1; label(`${m2(v)} m`, [[(a[0] + b[0]) / 2 + N[0] * o * 20, (a[1] + b[1]) / 2 + N[1] * o * 16]]); });
  if (!s.dot) { const [a, b] = handle(rt, s); label(extent(rt, s), [[a, b + 25]]); }
  for (const [t, a, b] of measures) label(t, [[a, b], [a, b - 16], [a, b + 16]]);
}

// ---- the panel
const button = (act, text) => `<button type="button" class="rtk" id="rtpl-${act}" data-kr="outdoor:pl:${act}">${esc(text)}</button>`;
export function html(rt) {
  const all = shapesOf(rt.plan), c = chosen(rt), opt = (v, t, now) => `<option value="${esc(v)}"${now ? " selected" : ""}>${esc(t)}</option>`;
  const pick = !all.length ? "" : `<label for="rtpl-pick">${esc(say("Selected"))}<select id="rtpl-pick" data-ute="pl:pick">${opt("", say("Nothing"), !c)}${all.map((s) => opt(`${s.kind}.${s.id}`, name(rt, s), c && c.s.kind === s.kind && c.s.id === s.id)).join("")}</select></label>`;
  if (!c) return `<p class="rthj">${esc(say(all.length ? "Tap something on the plot. Then drag a corner, a side or the round handle that moves all of it." : "Nothing is drawn on the plot yet. Choose what to draw above."))}</p>${pick}`;
  const { s, side, corner } = c, L = lengths(rt, s), cm = number(rt.gridCell() * 100, 0), N = side == null ? null : normalOf(s.p, side), way = (k) => say(abs(N[0]) > abs(N[1]) ? (N[0] * k > 0 ? "{a} cm to the right" : "{a} cm to the left") : N[1] * k > 0 ? "{a} cm down" : "{a} cm up", { a: cm }), area = s.closed && !s.loop;
  const parts = s.dot ? "" : `<label for="rtpl-part">${esc(say("What to change"))}<select id="rtpl-part" data-ute="pl:part">${opt("", say("All of it"), side == null && corner == null)}${L.map((_, k) => opt(`s${k}`, sideText(rt, s, k), k === side)).join("")}${s.p.map((_, k) => opt(`c${k}`, say("Corner {n}", { n: k + 1 }), k === corner)).join("")}</select></label>`;
  const beside = nearText(rt, s), more = [moveIn(s, rt.plan.plot?.p) ? button("inside", say("Move inside the boundary")) : "", ...(s.kind === "deck" ? joinsOf(s.item, rt.plan.deck).map((j) => button("join-" + esc(j.other.id), say("Join with {a}", { a: name(rt, { kind: "deck", item: j.other }) }))) : [])].join("");
  return `${pick}${["height","deck"].includes(s.kind) ? `<button type="button" class="rtk" data-rt="fit-stairs" aria-expanded="false">${esc(say("Stairs"))} · ${esc(say("Suggestion"))}</button><span></span>` : ""}${also(rt)}<p class="rthj"><b>${esc(name(rt, s))}</b>, ${esc(extent(rt, s))}${s.kind === "plot" ? ". " + esc(say("What has the same corners goes along, such as the lawn and a hedge.")) : ""}</p>${beside ? `<p class="rthj" id="rtpl-near">${esc(beside)}</p>` : ""}${parts}
    ${side == null ? "" : `<label for="rtpl-len">${esc(say("Length of the side (m)"))}<input id="rtpl-len" data-ute="pl:len" inputmode="decimal" autocomplete="off" value="${esc(m2(L[side]))}"></label>
    <div class="rtrad">${button("out", area ? say("{a} cm out", { a: cm }) : way(1))}${button("in", area ? say("{a} cm in", { a: cm }) : way(-1))}${button("split", say("Add a corner"))}</div>`}
    ${corner == null ? "" : `<div class="rtrad">${button("drop", say("Remove the corner"))}</div>`}
    ${s.kind === "deck" ? rt.deckFields(s.item, (rt.plan.deck || []).indexOf(s.item), "rtpls") : s.kind === "mark" ? rt.markFields(s.item, "rtpls") : s.kind === "height" ? rt.heightHow((rt.plan.height || []).indexOf(s.item), "rtpls") : ""}
    ${more ? `<div class="rtrad">${more}</div>` : ""}
    <div class="rtrad">${button("more", say("All its settings"))}${button("away", say("Remove {a}", { a: name(rt, s) }))}</div>
    <p class="rthj rtmus">${esc(say("Alt and the arrow keys move what is selected, S adds a corner on the side and Delete removes."))}</p>`;
}
const focus = (rt, id) => { const e = rt.dlg?.querySelector?.("#" + id); if (e) e.focus({ preventScroll: true }); return e; };
const stepOut = (rt, c, k) => { const { s, side } = c, o = s.closed && !s.loop ? outwards(s.p) : 1, r = moveSide(s.p, side, k * o * rt.gridCell(), s.closed); return change(rt, s, r, r.ok && { side: r.edge[side] }); };
function split(rt, c, at) { const { s, side } = c, r = splitSide(s.p, side, at, s.closed); return change(rt, s, r, { corner: side + 1 }); }
export function away(rt) {
  const c = chosen(rt); if (!c) return rt.modeKey(say("Select something on the plot first."), true); const { s, corner } = c; if (corner != null) return void change(rt, s, dropCorner(s.p, corner, s.closed), {});
  const t = name(rt, s), { plan } = rt, { ent } = s.kind === "mark" ? s.item : {}; rt.before(); if (s.kind === "plot") delete plan.plot; else plan[s.kind] = plan[s.kind].filter((x) => x !== s.item); rt.plotPick = null; rt.outdoorNewItem(); rt.modeKey([say("{a} removed. You can undo it.", { a: t }), zoneLost(rt, ent)].filter(Boolean).join(" "), true);
}
export function click(rt, what) {
  const c = chosen(rt); if (!c) return true; const i = (rt.plan[c.s.kind] || []).indexOf?.(c.s.item);
  if (what === "out" || what === "in") { stepOut(rt, c, what === "out" ? 1 : -1); focus(rt, "rtpl-" + what); }
  else if (what === "split") { split(rt, c); focus(rt, "rtpl-part"); } else if (what === "drop") { away(rt); focus(rt, "rtpl-part"); } else if (what === "away") { rt.plotPick = { kind: c.s.kind, id: c.s.id }; away(rt); focus(rt, "rtpl-pick"); }
  else if (what === "inside") { const r = moveIn(c.s, rt.plan.plot?.p); if (r) change(rt, c.s, r, {}); focus(rt, "rtpl-pick"); }
  else if (what.startsWith("join-")) {
    const d = c.s.item, j = joinsOf(d, rt.plan.deck).find((x) => "join-" + x.other.id === what); if (!j) return true; const a = name(rt, c.s), b = name(rt, { kind: "deck", item: j.other });
    rt.before(); d.p = j.p; d.stairs = j.stairs; rt.plan.deck = rt.plan.deck.filter((x) => x !== j.other); rt.plotPick = { kind: "deck", id: d.id }; rt.outdoorNewItem(); focus(rt, "rtpl-pick");
    rt.modeKey(say("{a} and {b} are one deck, {c} m². You can undo it.", { a, b, c: number(abs(surface(d.p)), 1) }), true);
  }
  else if (what === "more") { (rt.folds ||= {}).allt = true; if (c.s.kind === "plot") rt.folds["p-plot"] = true; rt.drawSide(); const e = focus(rt, { plot: "rtu-plot", mark: `rtus-${c.s.id}`, deck: `rtuh-${c.s.id}`, beds: `rtbd-nl-${i}`, lines: `rtug-lh-${i}`, tree: `rtug-th-${i}`, height: `rtug-hh-${i}` }[c.s.kind]); e?.closest?.(".rtpost")?.scrollIntoView?.({ block: "nearest" }); }
  return true;
}
export function others(rt, what, t) {
  const show = (id) => { rt.drawSide(); rt.draw(); focus(rt, id); rt.modeKey(told(rt), true); return true; };
  if (what === "pick") { const [kind, ...id] = t.value.split("."); rt.plotPick = kind ? { kind, id: id.join(".") } : null; return show("rtpl-pick"); }
  const c = chosen(rt); if (!c) return true; const { s, side } = c, base = { kind: s.kind, id: s.id };
  if (what === "part") { const k = Number(t.value.slice(1)); rt.plotPick = !t.value ? base : t.value[0] === "s" ? { ...base, side: k } : { ...base, corner: k }; return show("rtpl-part"); }
  const L = num(t.value); if (side == null) return true; const same = s.p.map((_, k) => k); let r = L >= 0.1 && L <= 100 ? null : { ok: false, why: "size" };
  if (!r) { r = s.closed ? setDeckSide({ p: s.p, stairs: null }, side, L, walls(rt, s)) : stretch(s.p, side, L); if (r.ok) r = { place: same, edge: same, ...r }; } if (r.ok && abs(L - lengths(rt, s)[side]) < 0.0005) return true;
  if (!r.ok) rt.drawSide(); change(rt, s, r, { side }); focus(rt, "rtpl-len"); return true;
}
/** A key in the drawing. True when it is taken care of. arrow: metres. */
export function key(rt, e, arrow) {
  if (!on(rt)) return false; const c = chosen(rt), K = e.key, plain = !e.ctrlKey && !e.metaKey && !e.altKey, stop = () => { e.preventDefault(); e.stopPropagation(); };
  if (K === "Escape") { if (!rt.plotPick) return false; stop(); rt.plotPick = null; rt.drawSide(); rt.draw(); rt.modeKey(say("Nothing selected."), true); return true; }
  if ((K === "s" || K === "S") && plain) { stop(); if (c?.side == null) rt.modeKey(say("Select a side first, and press S to add a corner."), true); else { const [a, b] = sideAt(c.s.p, c.side), L = hypot(b[0] - a[0], b[1] - a[1]), u = minus(b, a).map((v) => v / L), q = minus(rt.mark, a), at = dot(q, u); split(rt, c, abs(q[0] * u[1] - q[1] * u[0]) < 14 / rt.view.s && at > 0.1 && at < L - 0.1 ? at : undefined); } return true; }
  if (!arrow || !e.altKey || e.ctrlKey || e.metaKey) return false; stop(); if (!c) { rt.modeKey(say("Select something on the plot first."), true); return true; } const { s, side, corner } = c;
  if (corner != null) { const to = [s.p[corner][0] + arrow[0], s.p[corner][1] + arrow[1]]; if (change(rt, s, moveCorner(s.p, corner, to, s.closed), { corner })) rt.mark = to; }
  else if (side != null) { const N = normalOf(s.p, side), k = dot(arrow, N); if (abs(k) < 0.3 * hypot(...arrow)) rt.modeKey(say("The side moves the other way: across itself."), true); else { const r = moveSide(s.p, side, Math.sign(k) * hypot(...arrow), s.closed); change(rt, s, r, r.ok && { side: r.edge[side] }); } }
  else change(rt, s, moveAll(s.p, arrow), {}, true); return true;
}
