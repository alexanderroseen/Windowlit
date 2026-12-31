/* One picture of what is different between two drawings, for everybody who shows it: a change from an assistant (plan-edit-view.js), a drawing that was saved under a name (drawing-names-view.js) and a paper that is
   old (drawing-paper.js). Before and after lie on each other, and what is said about it is counted out by difference() in plan-diff.js: every row there has a number here.
   Told with lines and words, never with colour alone: dashed is how it was, thick is how it is after, hatched is new, a cross is gone, and a measure goes from the one to the other.
   30 cm is hardly seen in a whole house on a phone. So a change that would be smaller than SEEN there is drawn once more, closer up.
   Only counts and gives text: nothing here knows about the page. */
import { compare, difference } from "./plan-diff.js";
import { say } from "./lang.js";
import { storeyNames } from "./storey-name.js";
import { esc, number } from "../overview.js";
import { arcOf, curveOf, on as onWall, openingAt, pieces } from "./wall-arc.js";

/** In pixels of a phone that is 390 wide: how wide a picture is there, how high it may be, and how large a change has to be. */
export const WIDE = 340, HIGH = 300, SEEN = 16;
const CLOSER = 26, THING = 90, NEAREST = 1, CLOSE_UPS = 6, WORDS = 6, SAME = 0.002;   // px, px, metres, pictures on one floor, marks with a word, metres
const { abs, hypot, max, min, round } = Math, level = (x) => x.storey || 0, big = (s) => s.charAt(0).toUpperCase() + s.slice(1), text = JSON.stringify;
const far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n3 = (v) => round(v * 1000) / 1000 + 0, points = (P) => P.map((p) => `${n3(p[0])},${n3(p[1])}`).join(" ");

// ---------- where a thing is ----------
const wallOf = (plan, o) => plan.wallList.find((w) => w.id === o.wall), listOf = (plan, type) => (type === "wall" ? plan.wallList : type === "room" ? plan.room : plan.openings) || [];
function gapOf(w, o) { if (arcOf(w)) { const { a, b } = openingAt(w, o); return [a, b]; } const L = far(w.a, w.b) || 1, at = (d) => [w.a[0] + (w.b[0] - w.a[0]) * d / L, w.a[1] + (w.b[1] - w.a[1]) * d / L]; return [at(o.pos - o.width / 2), at(o.pos + o.width / 2)]; }
/** The middle of a wall as points, and as an outline with its thickness: a round one is round. more: metres beyond each end. */
const steps = (w) => 2 * Math.ceil(pieces(w).length / 2), lineOf = (w) => { if (!arcOf(w)) return [w.a, w.b]; const c = curveOf(w), n = steps(w); return Array.from({ length: n + 1 }, (_, i) => onWall(c, c.length * i / n).p); }, middleOf = (w) => { const c = curveOf(w); return onWall(c, c.length / 2).p; };
function band(w, t) { const c = curveOf(w), n = steps(w), at = Array.from({ length: n + 1 }, (_, i) => onWall(c, -t / 2 + (c.length + t) * i / n)), side = (k) => at.map(({ p, n: q }) => [p[0] + q[0] * t / 2 * k, p[1] + q[1] * t / 2 * k]); return [...side(1), ...side(-1).reverse()]; }
/** The holes in the floor of a room that are not in the other one. */
const otherHoles = (r, q) => { const have = new Set((q?.holes || []).map((h) => text(h.p))); return (r?.holes || []).filter((h) => !have.has(text(h.p))); };
/** { p: its points, closed, storey } of a wall, a room, a door or a window; null when it is not in that drawing. */
export function shapeOf(plan, type, id) {
  const x = listOf(plan, type).find((q) => q.id === id); if (!x) return null; if (type === "wall") return { p: lineOf(x), mid: middleOf(x), storey: level(x) }; if (type === "room") return { p: x.p, closed: true, storey: level(x) };
  const w = wallOf(plan, x); return w && { p: gapOf(w, x), storey: level(w) };
}
/** Something outdoors: a surface, a line or a point. */
const outdoor = (x) => (Array.isArray(x.p) ? { p: x.p, closed: !["fence", "hedge", "masonry", "privacyScreen", "lightString", "kerb"].includes(x.sort) } : { p: [[x.x || 0, x.z || 0]] });
function nearest(p, S) {
  let best = { d: Infinity, q: S.p[0] }; const n = S.p.length; if (n === 1) return { d: far(p, S.p[0]), q: S.p[0] };
  for (let i = 0; i < (S.closed ? n : n - 1); i++) { const a = S.p[i], b = S.p[(i + 1) % n], u = [b[0] - a[0], b[1] - a[1]], l = u[0] ** 2 + u[1] ** 2 || 1, s = max(0, min(1, ((p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]) / l)), q = [a[0] + u[0] * s, a[1] + u[1] * s], d = far(p, q); if (d < best.d) best = { d, q }; }
  return best;
}
/** How far a shape has gone, { by, from, to }: from its middle when all of it went the same way, else where it went the furthest. */
export function moveOf(A, B) {
  const go = A.p.length === B.p.length && A.p.map((p, i) => [B.p[i][0] - p[0], B.p[i][1] - p[1]]), one = go && go.every((g) => far(g, go[0]) < 0.006);
  if (one && hypot(...go[0]) <= SAME) return { by: 0, from: B.p[0], to: B.p[0] }; if (one && !A.closed) { const from = A.p.length > 1 ? mid(A.p[0], A.p[1]) : A.p[0]; return { by: hypot(...go[0]), from, to: [from[0] + go[0][0], from[1] + go[0][1]] }; }
  let best = { by: 0, from: B.p[0], to: B.p[0] }; for (const p of A.p) { const { d, q } = nearest(p, B); if (d > best.by) best = { by: d, from: p, to: q }; } for (const p of B.p) { const { d, q } = nearest(p, A); if (d > best.by) best = { by: d, from: q, to: p }; }
  return best.by > SAME ? best : { ...best, by: 0 };
}
const centre = (S) => (S.mid ? S.mid : S.closed ? [0, 1].map((k) => (min(...S.p.map((p) => p[k])) + max(...S.p.map((p) => p[k]))) / 2) : S.p.length > 1 ? mid(S.p[0], S.p[S.p.length - 1]) : S.p[0]);
const sizeOf = (S) => (S.p.length < 2 ? 1 : max(...[0, 1].map((k) => max(...S.p.map((p) => p[k])) - min(...S.p.map((p) => p[k])))));
function mark(n, t, type, id, A, B, storey) {
  if (!A && !B) return null; const kind = !A ? "new" : !B ? "gone" : "", m = kind ? null : moveOf(A, B), S = B || A, own = kind || (m.by ? "moved" : "changed"), cm = m?.by ? [say("{n} cm", { n: number(m.by * 100, 0) }), say("{n} cm", { n: number(m.by * 100, 1) }), `${number(m.by, 2)} m`].find((s) => t.includes(s)) : "";
  return { n, type, id, storey, kind: own, was: A && A.p, now: B && B.p, closed: !!S.closed, at: m?.by ? mid(m.from, m.to) : centre(S), ...(m?.by && { by: m.by, from: m.from, to: m.to }), size: m?.by || sizeOf(S), word: cm || say(own === "new" ? "new" : own === "gone" ? "gone" : own === "moved" ? "moved" : "changed") };
}
/** Everything that difference() is about, with its place: [{ n: the number of the row, type, id, storey, kind: "new" | "gone" | "moved" | "changed", was, now: its points, at, by: metres, from, to, word }]. storey "out": outdoors. */
export function marksOf(was, now, parts) {
  const out = [];
  parts.forEach(({ t, at, out: yard, own }, i) => {
    const seen = new Set(); for (const q of own || []) out.push(mark(i + 1, t, "thing", q.id, q.was, q.now, q.storey));
    for (const { type, id, hole } of at) { const key = `${type}:${id}`; if (seen.has(key)) continue; seen.add(key);
      if (hole) { const [a, b] = [was, now].map((p) => p.room.find((r) => r.id === id)), one = (l) => l[0] && { p: l[0].p, closed: true }, m = mark(i + 1, t, type, id, one(otherHoles(a, b)), one(otherHoles(b, a)), level(b || a)); if (m) out.push({ ...m, hole }); continue; }
      const A = shapeOf(was, type, id), B = shapeOf(now, type, id), m = mark(i + 1, t, type, id, A, B, (B || A)?.storey); if (m) out.push(m); }
    if (yard) for (const x of new Set([...yard.was, ...yard.now])) { if (yard.now.includes(x) && x.id != null && yard.was.some((q) => q.id === x.id)) continue; const A = yard.was.includes(x) ? x : null, B = A ? (yard.list === "plot" ? yard.now[0] : x.id != null && yard.now.find((q) => q.id === x.id)) : x; if (yard.list === "plot" && !A && yard.was.length || yard.list === "underlay") continue; out.push(mark(i + 1, t, yard.list, x.id ?? "", A && outdoor(A), B ? outdoor(B) : null, "out")); }
  });
  return out.filter(Boolean);
}

// ---------- the picture ----------
let count = 0;
/** Where a label is tried, in degrees: beside a wall that stands, over one that lies. */
const BESIDE = [0, 180, -30, 30, 150, 210, -60, 60, 120, 240, -90, 90];
/** What a line is: its class, and how wide in pixels. The colours are in STYLE. */
const LINE = { new: 2.2, gone: 1.6, was: 1.6, now: 2.2 };
function pen(u) {
  const w = (k) => `stroke-width="${n3(LINE[k] * u)}"${k === "gone" || k === "was" ? ` stroke-dasharray="${n3(5 * u)} ${n3(3.5 * u)}"` : ""}`;
  const slab = (a, b, t) => { const L = far(a, b) || 1, n = [-(b[1] - a[1]) / L * t / 2, (b[0] - a[0]) / L * t / 2], e = [(b[0] - a[0]) / L * t / 2, (b[1] - a[1]) / L * t / 2]; return [[a[0] + n[0] - e[0], a[1] + n[1] - e[1]], [b[0] + n[0] + e[0], b[1] + n[1] + e[1]], [b[0] - n[0] + e[0], b[1] - n[1] + e[1]], [a[0] - n[0] - e[0], a[1] - n[1] - e[1]]]; };
  return { w, slab, wall: (x) => { const t = max(x.t || 0.1, 3 * u); return arcOf(x) ? band(x, t) : slab(x.a, x.b, t); }, thick: (x) => max(x.t || 0.1, 3 * u), line: (P, c, k, more = "") => `<polyline class="${c}" points="${points(P)}" ${w(k)}${more}/>`, area: (P, c, k, more = "") => `<polygon class="${c}" points="${points(P)}" ${k ? w(k) : ""}${more}/>`,
    cross: (p) => `<path class="dfg" d="M${n3(p[0] - 5 * u)} ${n3(p[1] - 5 * u)}l${n3(10 * u)} ${n3(10 * u)}m0 ${n3(-10 * u)}l${n3(-10 * u)} ${n3(10 * u)}" stroke-width="${n3(2.4 * u)}"/>`,
    /** From how it was to how it is, with a line across at both ends: is read also when they are a millimetre apart. */
    measure(p, q) { const L = far(p, q), e = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], n = [-e[1] * 6 * u, e[0] * 6 * u], s = 9 * u, tick = (r) => `M${n3(r[0] - n[0])} ${n3(r[1] - n[1])}L${n3(r[0] + n[0])} ${n3(r[1] + n[1])}`; return `<path class="dfm" d="M${n3(p[0] - e[0] * s)} ${n3(p[1] - e[1] * s)}L${n3(q[0] + e[0] * s)} ${n3(q[1] + e[1] * s)}${tick(p)}${tick(q)}" stroke-width="${n3(1.6 * u)}"/>`; } };
}
/** One floor in a window { x, z, w, h }. u: metres for one pixel of a phone. */
function floor(was, now, s, W, marks, title, close, around = []) {
  const u = max(W.w / WIDE, W.h / HIGH), P = pen(u), id = `dfh${++count}`, on = (l) => (l || []).filter((x) => level(x) === s), V = compare(on(was.wallList), on(now.wallList)), out = [], wide = marks.length <= WORDS || close;
  const place = (plan, o) => { const w = wallOf(plan, o); return w && level(w) === s ? { w, p: gapOf(w, o) } : null; }, O = compare((was.openings || []).filter((o) => place(was, o)), (now.openings || []).filter((o) => place(now, o)));
  const numbers = new Map(); for (const m of marks) if (!m.hole) numbers.set(`${m.type}:${m.id}`, m); const tag = (type, x, kind) => ` data-df="${kind}" data-type="${type}" data-id="${esc(x.id)}"`;
  // the rooms, and those that are new or gone or have another shape
  const R = compare(on(was.room), on(now.room)), names = [];
  for (const r of on(now.room)) { out.push(P.area(r.p, "dfr")); if (r.nameLabel) names.push(r); } for (const r of R.added) out.push(P.area(r.p, "dfnr", "now", tag("room", r, "new"))); for (const r of R.gone) out.push(P.area(r.p, "dfwr", "gone", tag("room", r, "gone")));
  for (const [a, b] of R.changed) if (numbers.has(`room:${b.id}`)) { if (text(a.p) !== text(b.p)) out.push(P.area(a.p, "dfwr", "was", tag("room", a, "was"))); out.push(P.area(b.p, "dfnr", "now", tag("room", b, "now"))); }
  // the holes in a floor
  const before = new Map(on(was.room).map((r) => [r.id, r])), after = new Map(on(now.room).map((r) => [r.id, r]));
  for (const r of on(now.room)) { const mine = new Set(before.has(r.id) ? otherHoles(r, before.get(r.id)) : []); for (const h of r.holes || []) out.push(P.area(h.p, "dfho"), ...(mine.has(h) ? [`<polygon class="dfn" points="${points(h.p)}" fill="url(#${id})" ${P.w("new")}${tag("room", r, "new")}/>`] : [])); }
  for (const r of on(was.room)) if (after.has(r.id)) for (const h of otherHoles(r, after.get(r.id))) out.push(P.area(h.p, "dfw dfa", "gone", ` fill="none"${tag("room", r, "gone")}`), P.cross(centre({ p: h.p, closed: true })));
  // the walls: as they are, and dashed where they were
  const fresh = new Set(V.added), other = new Map(V.changed.map(([a, b]) => [b, a])), shifted = (a, b) => far(a.a, b.a) > SAME || far(a.b, b.b) > SAME || abs((a.t || 0) - (b.t || 0)) > 1e-4 || arcOf(a) !== arcOf(b);
  for (const w of on(now.wallList)) {
    const a = other.get(w), told = numbers.has(`wall:${w.id}`), slab = P.wall(w); out.push(P.area(slab, "dfv"));
    if (fresh.has(w)) out.push(`<polygon class="dfn" points="${points(slab)}" fill="url(#${id})" ${P.w("new")}${tag("wall", w, "new")}/>`); else if (told || (a && shifted(a, w))) out.push(P.area(slab, told ? "dfn" : "dff", "now", ` fill="none"${tag("wall", w, "now")}`));
  }
  const lines = []; for (const [a, b] of V.changed) if (shifted(a, b)) lines.push(P.area(P.wall(a), "dfw", "was", ` fill="none"${tag("wall", a, "was")}`)); for (const w of V.gone) lines.push(P.area(P.wall(w), "dfw dfa", "gone", ` fill="none"${tag("wall", w, "gone")}`), P.cross(middleOf(w)));
  // the doors and windows
  const glass = (o) => !/oor/.test(o.type) || o.type === "glazing", gap = (q, o, c, k, more) => { const t = P.thick(q.w) * 1.15; return `<polygon class="${c}${glass(o) ? " dfgl" : ""}" points="${points(P.slab(q.p[0], q.p[1], t))}" ${k ? P.w(k) : ""}${more || ""}/>`; };
  const newOnes = new Set(O.added), otherOnes = new Map(O.changed.map(([a, b]) => [b, a]));
  for (const o of now.openings || []) { const q = place(now, o); if (!q) continue; const a = otherOnes.get(o), told = numbers.has(`opening:${o.id}`); out.push(gap(q, o, "dfo")); if (newOnes.has(o)) out.push(gap(q, o, "dfn", "new", tag("opening", o, "new"))); else if (a && told) out.push(gap(q, o, "dfn", "now", tag("opening", o, "now"))); }
  for (const [a, b] of O.changed) { const p = place(was, a), q = place(now, b); if (p && q && (far(p.p[0], q.p[0]) > SAME || far(p.p[1], q.p[1]) > SAME)) lines.push(gap(p, a, "dfw", "was", ` fill="none"${tag("opening", a, "was")}`)); }
  for (const o of O.gone) { const q = place(was, o); if (q) lines.push(gap(q, o, "dfw dfa", "gone", ` fill="none"${tag("opening", o, "gone")}`), P.cross(mid(...q.p))); }
  // the furniture, when it is told about: what is the same is only an outline
  for (const q of around) if (level(q) === s) out.push(P.area(q.p, "dft", "now", ' fill="none"'));
  for (const m of marks) if (m.type === "thing") { if (m.was) lines.push(P.area(m.was, m.now ? "dfw" : "dfw dfa", m.now ? "was" : "gone", ` fill="none"${tag("thing", m, m.now ? "was" : "gone")}`)); if (m.now) lines.push(m.was ? P.area(m.now, "dfn", "now", ` fill="none"${tag("thing", m, "now")}`) : `<polygon class="dfn" points="${points(m.now)}" fill="url(#${id})" ${P.w("new")}${tag("thing", m, "new")}/>`); else lines.push(P.cross(m.at)); }
  return frame(W, u, id, out.join("") + lines.join(""), marks, title, names, wide, P);
}
/** The plot, with the house as it is. */
function plot(was, now, W, marks, title) {
  const u = max(W.w / WIDE, W.h / HIGH), P = pen(u), id = `dfh${++count}`, out = [], ground = [...new Set(now.wallList.map(level))].sort((a, b) => a - b)[0];
  const draw = (S, c, k, more) => (S.p.length < 2 ? `<circle class="${c}" cx="${n3(S.p[0][0])}" cy="${n3(S.p[0][1])}" r="${n3(max(0.6, 6 * u))}" ${k ? P.w(k) : ""}${more || ""}/>` : S.closed ? P.area(S.p, c, k, more) : P.line(S.p, c, k || "was", more));
  for (const k of ["plot", "mark", "deck", "beds", "lines", "tree", "height"]) for (const x of k === "plot" ? (now.plot?.p ? [now.plot] : []) : now[k] || []) out.push(draw(outdoor(x), "dft", "now", ' fill="none"'));
  for (const w of now.wallList) if (level(w) === ground) out.push(P.area(P.wall(w), "dfv"));
  for (const m of marks) { const tag = (k) => ` fill="none" data-df="${k}" data-type="${m.type}" data-id="${esc(m.id)}"`; if (m.was) out.push(draw({ p: m.was, closed: m.closed }, "dfw", m.now ? "was" : "gone", tag(m.now ? "was" : "gone"))); if (m.now) out.push(draw({ p: m.now, closed: m.closed }, "dfn", "now", tag(m.was ? "now" : "new"))); if (!m.now) out.push(P.cross(m.at)); }
  return frame(W, u, id, out.join(""), marks, title, [], marks.length <= WORDS, P);
}
/** The labels on the drawing, none on top of another: a number and a word each, with a line to what it is about when it had to go aside. */
function frame(W, u, id, body, marks, title, names, wide, P) {
  const taken = [], hits = (b) => taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]), in_ = (b) => b[0] >= W.x && b[1] >= W.z && b[2] <= W.x + W.w && b[3] <= W.z + W.h, inView = (p) => p[0] >= W.x && p[0] <= W.x + W.w && p[1] >= W.z && p[1] <= W.z + W.h;
  const top = [], here = marks.filter((m) => inView(m.at)); for (const m of here) if (m.by) top.push(P.measure(m.from, m.to));
  for (const m of here) {
    const t = wide ? `${m.n}: ${m.word}` : `${m.n}`, w = (t.length * 6.7 + 10) * u, h = 18 * u; let best = null;
    const S = m.now || m.was, lies = abs(S[S.length - 1][0] - S[0][0]) > abs(S[S.length - 1][1] - S[0][1]), go = m.by ? [(m.to[0] - m.from[0]) / m.by, (m.to[1] - m.from[1]) / m.by] : [0, 0], long = m.by ? m.by / 2 / u + 15 : 0;
    for (const more of [0, 12, 26, 44, 66]) { for (const v of lies ? BESIDE.map((x) => x - 90) : BESIDE) { if (best) break; const a = v * Math.PI / 180, r = more + max(14, abs(Math.cos(a) * go[0] + Math.sin(a) * go[1]) > 0.6 ? long : 0), c = [m.at[0] + Math.cos(a) * (r * u + w / 2 * abs(Math.cos(a))), m.at[1] + Math.sin(a) * r * u], b = [c[0] - w / 2, c[1] - h / 2, c[0] + w / 2, c[1] + h / 2]; if (in_(b) && !hits(b)) best = { b, c, r: more + 14 }; } if (best) break; }
    if (!best) { const c = [max(W.x + w / 2, min(W.x + W.w - w / 2, m.at[0])), max(W.z + h / 2, min(W.z + W.h - h / 2, m.at[1]))]; best = { c, b: [c[0] - w / 2, c[1] - h / 2, c[0] + w / 2, c[1] + h / 2], r: 0 }; }
    taken.push(best.b); if (best.r > 26) top.push(`<path class="dfl" d="M${n3(m.at[0])} ${n3(m.at[1])}L${n3(best.c[0])} ${n3(best.c[1])}" stroke-width="${n3(u)}"/>`);
    top.push(`<g class="dft-${m.kind}" data-n="${m.n}"><rect class="dfb" x="${n3(best.b[0])}" y="${n3(best.b[1])}" width="${n3(w)}" height="${n3(h)}" rx="${n3(4 * u)}" stroke-width="${n3(1.4 * u)}"/><text x="${n3(best.c[0])}" y="${n3(best.c[1])}" font-size="${n3(12 * u)}">${esc(t)}</text></g>`);
  }
  const under = names.map((r) => { const c = centre({ p: r.p, closed: true }), room = (max(...r.p.map((p) => p[0])) - min(...r.p.map((p) => p[0]))) / u, most = Math.floor(room / 6), t = r.nameLabel.length > most ? r.nameLabel.slice(0, most - 1) + "…" : r.nameLabel, w = t.length * 6 * u, b = [c[0] - w / 2, c[1] - 7 * u, c[0] + w / 2, c[1] + 7 * u]; return most > 3 && in_(b) && !hits(b) ? `<text class="dfs" x="${n3(c[0])}" y="${n3(c[1])}" font-size="${n3(11 * u)}">${esc(t)}</text>` : ""; }).join("");
  const step = n3(5 * u); return `<svg viewBox="${n3(W.x)} ${n3(W.z)} ${n3(W.w)} ${n3(W.h)}" role="img" aria-label="${esc(title)}"><defs><pattern id="${id}" width="${step}" height="${step}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="dfp" d="M0 0V${step}" stroke-width="${n3(2.2 * u)}"/></pattern></defs>${body}${under}${top.join("")}</svg>`;
}
const boxOf = (P, by) => { const x = P.map((p) => p[0]), z = P.map((p) => p[1]), a = min(...x) - by, b = min(...z) - by; return { x: a, z: b, w: max(...x) + by - a, h: max(...z) + by - b }; }, scale = (W) => max(W.w / WIDE, W.h / HIGH);
/** What has to be drawn once more, closer up: the first place of each row that would not be seen. */
function closeUps(marks, u) {
  const out = []; for (const m of marks) { if (m.size / u >= SEEN || out.some((x) => x.m.n === m.n)) continue; const w = max(NEAREST, m.size * WIDE / (m.by ? CLOSER : THING)); if (w < u * WIDE * 0.8) out.push({ m, W: { x: m.at[0] - w / 2, z: m.at[1] - w / 4, w, h: w / 2 } }); }
  return out;
}

export const STYLE = `<style>.dfbild{display:flex;flex-wrap:wrap;gap:12px;margin:0 0 8px}.dfbild figure{flex:1 1 260px;margin:0;min-width:0;max-width:100%}.dfbild svg{display:block;width:100%;max-height:${HIGH}px;background:var(--sg-kontroll);border-radius:var(--sg-r)}.dfbild figcaption{color:var(--sg-text-2);text-align:center}
.dfr{fill:var(--sg-text);fill-opacity:.05}.dfv{fill:var(--sg-text);fill-opacity:.38}.dfo,.dfho{fill:var(--sg-yta-panel)}.dfho{stroke:var(--sg-text-2)}.dfo.dfgl{fill:var(--sg-info);fill-opacity:.55}.dfw,.dfwr{fill:none;stroke:var(--sg-text)}.dfn,.dfnr{stroke:var(--sg-text)}.dfn:not([fill]){fill:none}.dfnr{fill:none}.dff{stroke:var(--sg-text-2)}.dft{stroke:var(--sg-text-2);stroke-opacity:.5}.dfp,.dfg,.dfm,.dfl{fill:none;stroke:var(--sg-text)}.dfg{stroke:var(--sg-fara-kant)}.dfa{stroke:var(--sg-fara-kant)}.dfl{stroke-opacity:.7}.dfb{fill:var(--sg-yta-panel);stroke:var(--sg-text)}.dft-gone .dfb{stroke:var(--sg-fara-kant)}
.dfbild text{fill:var(--sg-text);text-anchor:middle;dominant-baseline:central;font-family:inherit;font-weight:600}.dfbild text.dfs{fill:var(--sg-text-2);font-weight:400}.dfkod{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 8px;padding:0;list-style:none}.dfkod li{display:flex;align-items:center;gap:6px;margin:0}.dfkod svg{flex:none;width:26px;height:14px}.dfrad{margin:0 0 8px;padding:0 0 0 26px}.dfrad li{margin:0 0 4px;overflow-wrap:anywhere}</style>`;
const sample = (s) => `<svg viewBox="0 0 26 14" aria-hidden="true">${s}</svg>`;
/** What the lines mean, only those that are in the picture. */
function legend(html, before, after) {
  const has = (k) => new RegExp(`data-df="(${k})"`).test(html), row = (s, t) => `<li>${sample(s)}${esc(t)}</li>`, l = [];
  if (has("was|gone")) l.push(row('<rect class="dfw" x="1" y="3" width="24" height="8" stroke-width="1.6" stroke-dasharray="5 3.5"/>', before)); if (has("now")) l.push(row('<rect class="dfn" x="1" y="3" width="24" height="8" fill="none" stroke-width="2.2"/>', after));
  if (has("new")) l.push(row('<rect class="dfn" x="1" y="3" width="24" height="8" fill="none" stroke-width="2.2"/><path class="dfp" d="M5 11l5-8M11 11l5-8M17 11l5-8" stroke-width="1.6"/>', big(say("new")))); if (has("gone")) l.push(row('<path class="dfg" d="M8 2l10 10m0-10l-10 10" stroke-width="2.4"/>', big(say("gone"))));
  return l.length ? `<ul class="dfkod">${l.join("")}</ul>` : "";
}
/** The rows with the numbers that are in the picture. */
export const numbered = (rows) => (rows.length ? `<ol class="dfrad">${rows.map((t) => `<li>${esc(big(t))}</li>`).join("")}</ol>` : "");

/** The picture of what is different, { html, parts, marks, closer: how many are drawn closer up }. html is "" when nothing of it is seen from above, as another roof or another name.
    o: nameOf, kindOf and areaOf as in difference(); parts: other rows than those of difference() between the two, [{ t, at, out, own: [{ id, storey, was, now }] for furniture }]; pieces: furniture that is the same, [{ p, storey }]; before and after: what the two drawings are called. */
export function changePicture(was, now, o = {}) {
  const parts = o.parts || difference(was, now, o)?.parts || [], marks = marksOf(was, now, parts), title = storeyNames(level(now.wallList.at(-1) || {}) >= level(was.wallList.at(-1) || {}) ? now : was), figures = []; let closer = 0;
  const all = (k) => [...(was[k] || []), ...(now[k] || [])], wallsOn = (s) => all("wallList").filter((w) => level(w) === s), differs = (s) => { const on = (p, k) => (p[k] || []).filter((x) => level(x) === s).map((x) => (k === "room" ? { ...x, area_id: 0, noArea: 0, areaByName: 0 } : x)), doors = (p) => (p.openings || []).filter((q) => level(wallOf(p, q) || {}) === s).map((q) => ({ ...q, ent: 0 })); return ["wallList", "room"].some((k) => text(on(was, k)) !== text(on(now, k))) || text(doors(was)) !== text(doors(now)); };
  const floors = [...new Set([...all("wallList"), ...all("room")].map(level))].sort((a, b) => a - b), shown = floors.filter((s) => marks.some((m) => m.storey === s) || differs(s)), figure = (svg, t) => figures.push(`<figure>${svg}${t ? `<figcaption>${esc(t)}</figcaption>` : ""}</figure>`), said = (l) => [...new Set(l.map((m) => m.n))].map((n) => `${n}: ${parts[n - 1].t}`).join(", ") || say("The drawing");
  for (const s of shown) {
    const P = [...wallsOn(s).flatMap(lineOf), ...all("room").filter((r) => level(r) === s).flatMap((r) => r.p)]; if (!P.length) continue;
    const W = boxOf(P, 0.8), u = scale(W), here = marks.filter((m) => m.storey === s), name = floors.length > 1 ? title(s) : ""; figure(floor(was, now, s, W, here, (name ? name + ". " : "") + said(here), false, o.pieces), name);
    const near = closeUps(here, u), first = near.slice(0, CLOSE_UPS); for (const { m, W: w } of first) { closer++; figure(floor(was, now, s, w, here, say("Number {n}, closer up", { n: m.n }), true, o.pieces), say("Number {n}, closer up", { n: m.n })); }
    if (near.length > first.length) figures.push(`<p>${esc(say("{n} more small changes are only marked with their numbers.", { n: near.length - first.length }))}</p>`);
  }
  const out = marks.filter((m) => m.storey === "out"); if (out.length) { const P = [...out.flatMap((m) => [...(m.was || []), ...(m.now || [])]), ...now.wallList.flatMap((w) => [w.a, w.b])]; figure(plot(was, now, boxOf(P, 1.5), out, say("The plot") + ". " + said(out)), say("The plot")); }
  const html = figures.join(""); return { html: html ? `${STYLE}<div class="dfbild">${html}</div>${legend(html, o.before || say("Before"), o.after || say("After"))}` : "", parts, marks, closer, drawnFloors: shown };
}
