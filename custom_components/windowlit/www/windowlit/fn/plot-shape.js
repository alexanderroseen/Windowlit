/* What is drawn on the plot as shapes that can be changed: a side, a corner or the whole of it moves. Only counts, in metres, and what it is given is never changed.
   A change is { ok: true, p, place, edge } or { ok: false, why }, and then nothing is done:
     place[k]: where corner k of the old shape is in the new one, -1 when it is gone     edge[k]: the same for the side from corner k
     why: "none" there is no such side or corner     "small" a side would be shorter than 0.1 m or turn round     "crosses" it would lie across itself     "few" too few corners would be left     "many" more than 64 corners */
import { crosses } from "./deck-measure.js";
import { pathOf } from "./plot-path.js";

const LEAST = 0.1, MOST = 64, JOG = Math.sin(15 * Math.PI / 180), r3 = (v) => Math.round(v * 1000) / 1000 + 0, no = (why) => ({ ok: false, why });
const dot = (a, b) => a[0] * b[0] + a[1] * b[1], minus = (a, b) => [a[0] - b[0], a[1] - b[1]], plus = (a, u, d) => [a[0] + u[0] * d, a[1] + u[1] * d], far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const way = (a, b) => { const L = far(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }, sin = (u, v) => u[0] * v[1] - u[1] * v[0], alike = (a, b) => Math.abs(a[0] - b[0]) < 0.005 && Math.abs(a[1] - b[1]) < 0.005;
const meet = (a, u, b, v) => { const w = minus(b, a); return plus(a, u, sin(w, v) / sin(u, v)); }, same = (p) => p.map((_, k) => k);

/** Everything on the plot that has a shape: { kind, id, item, p, closed, loop }. A tree and a height point are one point (dot: true). Trees and heights have no id: it is the place in the list. loop: a line that ends where it begins, and its last point is left out of p.
    A path is its line, with way: { p, w } and its outline in ring. */
export function shapesOf(plan) {
  const out = [], add = (kind, item, id, closed) => {
    if (!item || !Array.isArray(item.p) || item.p.length < (closed ? 3 : 2)) return; const loop = !closed && item.p.length > 3 && alike(item.p[0], item.p[item.p.length - 1]);
    out.push({ kind, id, item, p: loop ? item.p.slice(0, -1) : item.p, closed: closed || loop, loop });
  };
  add("plot", plan.plot, "plot", true); for (const kind of ["deck", "beds", "mark"]) for (const x of plan[kind] || []) { const way = kind === "mark" && pathOf(x); if (way) out.push({ kind, id: x.id, item: x, p: way.p, closed: false, loop: false, way, ring: x.p }); else add(kind, x, x.id, true); } for (const x of plan.lines || []) add("lines", x, x.id, false);
  (plan.tree || []).forEach((t, i) => out.push({ kind: "tree", id: String(i), item: t, p: [[t.x, t.z]], closed: false, loop: false, dot: true }));
  (plan.height || []).forEach((h, i) => { if (h.p) add("height", h, String(i), h.line !== true); else out.push({ kind: "height", id: String(i), item: h, p: [[h.x, h.z]], closed: false, loop: false, dot: true }); }); return out;
}
export const sidesOf = (p, closed) => (closed ? p.length : p.length - 1);
export const sideAt = (p, i) => [p[i], p[(i + 1) % p.length]];
/** The normal of side i, one metre long. */
export const normalOf = (p, i) => { const u = way(...sideAt(p, i)); return [-u[1], u[0]]; };
/** 1 when the normal of the sides points out of a closed shape, else -1. */
export const outwards = (p) => (p.reduce((n, a, i) => n + sin(a, p[(i + 1) % p.length]), 0) > 0 ? -1 : 1);

function check(was, p, closed, place, edge) {
  const out = p.map((q) => q.map(r3)), n = sidesOf(out, closed); if (out.length > MOST) return no("many");
  for (let k = 0; k < n; k++) if (far(...sideAt(out, k)) < LEAST - 1e-6) return no("small");
  if (closed && crosses(out) && !crosses(was)) return no("crosses"); return { ok: true, p: out, place, edge };
}
/** Side i goes d metres along its normal and stays parallel, and the sides beside it get longer or shorter. A side beside it that goes on almost straight (less than 15°) stays, with a new side between them: a part that stands out. */
export function moveSide(p, i, d, closed) {
  const n = p.length, j = (i + 1) % n; if (!p[i] || i >= sidesOf(p, closed)) return no("none"); if (Math.abs(d) < 0.0005) return { ok: true, p, place: same(p), edge: same(p) };
  const [a, b] = [p[i], p[j]], u = way(a, b), N = normalOf(p, i), A = plus(a, N, d), B = plus(b, N, d), piece = p.map((q) => [q.slice()]);
  const end = (at, to, next) => { if (!next) return [to]; const v = way(next, at); return Math.abs(sin(u, v)) < JOG ? [at.slice(), to] : [meet(to, u, at, v)]; };
  piece[i] = end(a, A, closed || i > 0 ? p[(i + n - 1) % n] : null); piece[j] = end(b, B, closed || j < n - 1 ? p[(j + 1) % n] : null).reverse();
  const place = [], edge = []; let k = 0; piece.forEach((l) => { place.push(k); k += l.length; edge.push(k - 1); }); place[j] = edge[j];
  const r = check(p, piece.flat(), closed, place, edge); if (!r.ok) return r;
  for (let m = 0; m < sidesOf(p, closed); m++) if (dot(way(...sideAt(r.p, edge[m])), way(...sideAt(p, m))) < 0) return no("small"); return r;
}
export function moveCorner(p, i, to, closed) { return p[i] ? check(p, p.map((q, k) => (k === i ? to : q)), closed, same(p), same(p)) : no("none"); }
export function moveAll(p, d) { return { ok: true, p: p.map((q) => [r3(q[0] + d[0]), r3(q[1] + d[1])]), place: same(p), edge: same(p) }; }
/** A new corner on side i, at metres from its start. Without at it is in the middle. */
export function splitSide(p, i, at, closed) {
  if (!p[i] || i >= sidesOf(p, closed)) return no("none"); const [a, b] = sideAt(p, i), L = far(a, b); if (L < 2 * LEAST) return no("small");
  const s = Math.min(L - LEAST, Math.max(LEAST, at ?? L / 2)), later = p.map((_, k) => (k > i ? k + 1 : k)); return { ...check(p, [...p.slice(0, i + 1), plus(a, way(a, b), s), ...p.slice(i + 1)], closed, later, later), split: i };
}
export function dropCorner(p, i, closed) {
  if (!p[i]) return no("none"); if (p.length <= (closed ? 3 : 2)) return no("few"); const n = p.length - 1, earlier = (k) => (k > i ? k - 1 : k);
  return check(p, p.filter((_, k) => k !== i), closed, p.map((_, k) => (k === i ? -1 : earlier(k))), p.map((_, k) => (k === i ? (i + n - 1) % n : earlier(k))));
}
/** Side i gets the length that is written, and what comes after it on an open line goes along. */
export function stretch(p, i, length) { const [a, b] = sideAt(p, i), u = way(a, b), d = length - far(a, b); return check(p, p.map((q, k) => (k > i ? plus(q, u, d) : q)), false, same(p), same(p)); }

/** The stairs of a deck stay where they were on the ground, as far as the edge still reaches. was and r: the deck before, and the change. */
export function stairsAfter(stairs, was, r) {
  if (!stairs || !was[stairs.edge]) return stairs; const [a, b] = sideAt(was, stairs.edge), at = plus(a, way(a, b), stairs.pos + stairs.width / 2);
  let e = r.edge[stairs.edge]; if (r.split === stairs.edge) { const near = (k) => { const [c, d] = sideAt(r.p, k), v = way(c, d), s = Math.min(far(c, d), Math.max(0, dot(minus(at, c), v))); return far(at, plus(c, v, s)); }, next = (e + 1) % r.p.length; if (near(next) < near(e)) e = next; }
  const [c, d] = sideAt(r.p, e), L = far(c, d), width = Math.min(stairs.width, L); return { ...stairs, edge: e, width: r3(width), pos: r3(Math.min(L - width, Math.max(0, dot(minus(at, c), way(c, d)) - width / 2))) };
}

/** A shape { p, closed } that has the very same corners or sides as the plot boundary goes along when the boundary changes from was by the change r. Gives its new points, or null when it has none of them or would lie across itself. */
export function follow(was, r, { p, closed }) {
  const n = was.length, N = r.p.length, at = p.map((q) => was.findIndex((w) => alike(w, q))), out = []; if (at.every((k) => k < 0)) return null;
  p.forEach((q, i) => {
    const k = at[i], to = k < 0 ? -1 : r.place[k]; if (k < 0) return void out.push(q.slice()); if (to < 0) return; out.push(r.p[to].slice());
    const m = closed || i < p.length - 1 ? at[(i + 1) % p.length] : -1, end = m < 0 ? -1 : r.place[m]; if (end < 0) return;
    if (m === (k + 1) % n) for (let x = (to + 1) % N; x !== end; x = (x + 1) % N) out.push(r.p[x].slice()); else if (k === (m + 1) % n) for (let x = (to + N - 1) % N; x !== end; x = (x + N - 1) % N) out.push(r.p[x].slice());
  });
  if (out.length < (closed ? 3 : 2)) return null; const c = check(p, out, closed, [], []); return c.ok ? c.p : null;
}
