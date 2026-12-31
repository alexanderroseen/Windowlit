/* The shapes of what opening-look.js describes: the leaf of a door with its glass and its handle, the frame round a door or a window, and a wall of glass with posts.
 * The finished house and the 3D preview of the drawing tool read the same pieces from here. Along the wall s, up y and across it d, in centimetres; d is more than 0 on the
 * side the normal of the wall points to. A piece: { m, c, p, i }, where glass has no colour of its own. */
import { DOOR } from "./opening-look.js";
import { askew } from "./planbuild.js";

const DARK = "glass_dark", METAL = "#b9bbbf", FLOOR = 5;   // the glass of a wall begins just over the floor
export const LOOK_MAT = { [DARK]: { c: "#56677f", o: 0.8 } };
/** The same names as the casings have, so that a frame and a casing of one colour are one mesh. */
const paint = (c) => "foder_" + c.slice(1), clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const join = (L) => { const p = [], i = []; for (const x of L) { const at = p.length / 3; for (const v of x.p) p.push(v); for (const v of x.i) i.push(v + at); } return { p, i }; };
const rect = (a, b, y0, y1) => [[a, y0], [b, y0], [b, y1], [a, y1]];

/** A body with a flat front and back: P = its corners [s, y], round it one way. hole: the corners of an opening in it, the same way round, starting low and early like P does. */
function slab(P, d0, d1, hole = null) {
  const area = P.reduce((t, [x, y], k) => { const [u, v] = P[(k + 1) % P.length]; return t + x * v - u * y; }, 0); if (area < 0) P = P.slice().reverse();
  const all = hole ? [...P, ...hole] : P, n = all.length, face = [], i = [];
  if (!hole) for (let k = 1; k + 1 < P.length; k++) face.push([0, k, k + 1]);
  else {
    const mid = [0, 1].map((a) => hole.reduce((t, q) => t + q[a], 0) / hole.length), corner = hole.map(([x, y]) => (y < mid[1] ? (x < mid[0] ? 0 : 1) : x < mid[0] ? 3 : 2));
    hole.forEach((_, k) => { const e = (k + 1) % hole.length, a = corner[k], b = corner[e], u = 4 + k, v = 4 + e; if (a === b) face.push([a, v, u]); else face.push([a, b, u], [b, v, u]); });
  }
  for (const [a, b, c] of face) i.push(a + n, b + n, c + n, a, c, b);
  const side = (from, count, turn) => { for (let k = 0; k < count; k++) { const a = from + k, b = from + (k + 1) % count; i.push(...(turn ? [a, a + n, b, b, a + n, b + n] : [a, b, a + n, b, b + n, a + n])); } };
  side(0, P.length, false); if (hole) side(P.length, hole.length, true);
  return { p: [d0, d1].flatMap((d) => all.flatMap(([s, y]) => [s, y, d])), i };
}
const box = (a, b, y0, y1, d0, d1) => slab(rect(a, b, y0, y1), d0, d1);
/** A round plate, or a round hole: the corners go the same way as those of rect(). */
const circle = (s, y, r, n = 16) => Array.from({ length: n }, (_, k) => { const v = ((k + 0.5) / n + 0.5) * 2 * Math.PI; return [s + r * Math.cos(v), y + r * Math.sin(v)]; });
/** Between two outlines with the same number of corners. */
const ring = (P, Q, d0, d1) => join(P.map((p, k) => { const e = (k + 1) % P.length; return slab([p, P[e], Q[e], Q[k]], d0, d1); }));
/** The corners moved in by the width of the frame, as far as there is room for it. */
function inset(P, width) {
  const n = P.length, area = P.reduce((t, [x, y], k) => { const [u, v] = P[(k + 1) % n]; return t + x * v - u * y; }, 0), turn = area < 0 ? 1 : -1, L = P.map((p, k) => Math.hypot(P[(k + 1) % n][0] - p[0], P[(k + 1) % n][1] - p[1]) || 1);
  const w = Math.min(width, 0.5 * Math.abs(area) / L.reduce((t, x) => t + x, 0)), out = P.map((p, k) => { const q = P[(k + 1) % n]; return [turn * (q[1] - p[1]) / L[k], -turn * (q[0] - p[0]) / L[k]]; });
  return P.map((p, k) => { const a = out[(k + n - 1) % n], b = out[k], f = Math.max(0.15, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] + (a[0] + b[0]) / f * w, p[1] + (a[1] + b[1]) / f * w]; });
}

/** The leaf of a door between a and b, from y0 to y1. out: the side it opens to. outer: it leads out, and has a lock over its handle. */
function leaf(o, a, b, y0, y1, out, outer) {
  const { colour, handle, grip, thickness } = { ...DOOR, ...o }, w = b - a, h = y1 - y0, t = thickness * 50, m = paint(colour), glass = o.tint === "dark" ? DARK : "glass", parts = [], put = (m, ...L) => parts.push({ m, ...join(L) });
  const pane = (P, d) => put(glass, slab(P, -d, d)), mid = (a + b) / 2, whole = rect(a, b, y0, y1), rail = Math.min(10, w * 0.2);
  if (o.look === "full") pane(whole, Math.min(t, 1));
  else if (o.look === "half" || o.look === "rim") { const q = rect(a + rail, b - rail, o.look === "half" ? y0 + h * 0.56 : y0 + Math.min(22, h * 0.15), y1 - h * 0.09); put(m, slab(whole, -t, t, q)); pane(q, Math.min(t / 2, 1)); }
  else if (o.look === "round") { const r = Math.min(16, w * 0.24), y = y0 + h * 0.73, q = circle(mid, y, r); put(m, slab(whole, -t, t, q)); pane(q, Math.min(t / 2, 1)); put(paint(METAL), ring(circle(mid, y, r + 2.5), q, -t - 0.8, t + 0.8)); }
  else if (o.look === "panes") {   // three small windows in one frame, beside each other
    const s = Math.min(18, w * 0.217), f = 2.8, y = y0 + h * 0.777, q = rect(mid - s, mid + s, y - 8.5, y + 8.5), inner = rect(mid - s + f, mid + s - f, y - 8.5 + f, y + 8.5 - f), third = (2 * s - 2 * f) / 3;
    put(m, slab(whole, -t, t, q)); pane(inner, Math.min(t / 2, 0.6)); put(paint(o.frame_colour || colour), ring(q, inner, -t - 0.8, t + 0.8), ...[-0.5, 0.5].map((k) => box(mid + k * third - 1, mid + k * third + 1, y - 8.5 + f, y + 8.5 - f, -t - 0.8, t + 0.8)));
  } else put(m, slab(whole, -t, t));
  if (handle === "none") return parts;
  const face = o.look === "full" ? Math.min(t, 1) : t;
  if (grip === "bar") {   // a bar that lies across the door, on the side it is pulled from
    const long = w * 0.4, y = y0 + h * 0.51, d1 = face + 3.4, d2 = d1 + 2.5, across = (u, v) => (out > 0 ? [u, v] : [-v, -u]);
    put(paint(o.frame_colour || colour), box(mid - long, mid + long, y - 4.5, y + 4.5, ...across(d1, d2)), ...[-1, 1].map((k) => box(mid + k * (long - 3) - 1.5, mid + k * (long - 3) + 1.5, y - 1.5, y + 1.5, ...across(face, d1))));
    return parts;
  }
  const from = handle === "start" ? a : b, way = handle === "start" ? 1 : -1, s = from + way * Math.min(5.4, w * 0.1), y = y0 + h * 0.495, L = [], end = s + way * Math.min(13, w * 0.3);
  for (const k of [-1, 1]) {
    const d = (u, v) => (k < 0 ? [-v, -u] : [u, v]);
    L.push(slab(circle(s, y, 2.4, 8), ...d(face, face + 0.8)), box(s - 0.9, s + 0.9, y - 0.9, y + 0.9, ...d(face + 0.8, face + 3.2)), box(Math.min(s - way * 0.9, end), Math.max(s - way * 0.9, end), y - 0.9, y + 0.9, ...d(face + 3.2, face + 5)));
    if (outer) L.push(slab(circle(s, y + 9, 2.4, 8), ...d(face, face + 1)));
  }
  put(paint(METAL), ...L); return parts;
}

/** How deep the frame of a window is: as deep as a thin wall and a little more, or 10 cm in the middle of a thick one. t: the wall, in metres. */
const depth = (t) => (t <= 0.2 ? t * 50 + 0.5 : 5);
/** One opening. x: { s0, s1 (m along the wall), y0, y1 (cm), t, out, outer }. leaf: what swings with the door. frame: what stays. kept: false when the leaf is drawn here and not in opening-build.js. */
export function openingPieces(o, { s0, s1, y0, y1, t, out = 1, outer = false }) {
  const a = s0 * 100, b = s1 * 100, c = o.frame_colour, frame = [], put = (...L) => frame.push({ m: paint(c), ...join(L) });
  if (o.type !== "door") {
    const d = depth(t); if (!c) return { leaf: null, frame };
    if (o.type === "free") { const P = o.form.map(([u, v]) => [a + u * 100, Math.min(y1, v * 100)]); put(ring(P, inset(P, 4.6), -d, d)); }
    else if (o.type === "windowPane") { const P = rect(a, b, y0, y1); put(ring(P, inset(P, 4.6), -d, d)); }
    return { leaf: null, frame };
  }
  if (o.passage) return { leaf: [], frame };
  const f = c ? Math.min(6, (b - a) * 0.12) : 0.1, d = Math.max(3, (o.thickness || DOOR.thickness) * 50 + 0.5), low = c && o.look === "full" ? y0 + 8 : y0 + 0.6, high = y1 - (c ? f : 0.6);
  if (c) put(box(a, a + f, y0, y1, -d, d), box(b - f, b, y0, y1, -d, d), box(a + f, b - f, high, y1, -d, d), ...(o.look === "full" ? [box(a + f, b - f, y0, low, -d, d)] : []));
  return { leaf: leaf(o, a + f + (c ? 0.2 : 0), b - f - (c ? 0.2 : 0), low, high - (c ? 0.2 : 0), out, outer), frame };
}
/** The pieces from along the wall to where they stand. a: where the wall begins, u: which way it goes (m), y: its foot (cm). */
export function placed(L, a, u, y) {
  return L.map((x) => ({ m: x.m, i: x.i.slice(), p: x.p.map((_, k, p) => { const j = k - k % 3, s = p[j] / 100, d = p[j + 2] / 100; return Math.round((k % 3 === 0 ? a[0] + u[0] * s - u[1] * d : k % 3 === 2 ? a[1] + u[1] * s + u[0] * d : (y + p[j + 1]) / 100) * 1000) / 10; }) }));
}
export const colourOf = (m) => (LOOK_MAT[m] || { c: "#" + m.slice(6) }).c;
const materials = (L, to) => { for (const { m } of L) if (m !== "glass") to[m] = LOOK_MAT[m] || { c: colourOf(m) }; };

/** Puts the look on g, what planbuild.js or opening-build.js made of the opening: the leaf takes the place of the grey one, and the frames there have the colour that was chosen.
 *  Gives the frame, which is an object of its own and stays when the door swings. Its name begins as the fixed glass of a sliding door does: nobody bumps into it, and it is no door. */
export function dress(g, o, x, { a, u, Y, material }) {
  const { leaf, frame } = openingPieces(o, x), at = (L) => { materials(L, material); return placed(L, a, u, Y); };
  if (leaf && g.object[0]) g.object[0].d = at(leaf);
  if (o.frame_colour) for (const q of g.object) for (const part of q.d) if (part.m === "frame") { part.m = paint(o.frame_colour); material[part.m] = { c: o.frame_colour }; }
  return frame.length ? [{ n: "glas_karm_" + o.id, d: at(frame) }] : [];
}

const dir = (w) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; return [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; };
const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.011, isGlassWall = (w) => w.glass && w.side !== "neighbour";
/** The pieces of a wall of glass. holes: its openings, H: its height (cm). Two glass walls that meet share the post in the corner: the first of them draws it. */
export function wallPieces(plan, w, holes, H) {
  const g = w.glass, L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) * 100, u = dir(w), t = w.t * 50, h = g.post * 50, top = Math.max(60, H - g.header * 100), all = plan.wallList.filter((v) => (v.storey || 0) === (w.storey || 0)), body = [];
  const put = (c, ...P) => { if (P.length) body.push({ m: paint(c), ...join(P) }); };
  /* A post stands along the first straight wall that meets it there, or along its own wall. */
  const post = (s, at) => {
    const near = at ? all.filter((v) => v !== w && (same(v.a, at) || same(v.b, at))) : [], line = [...near.filter((v) => !v.glass), w, ...near].find((v) => { const e = dir(v); return Math.min(Math.abs(e[0]), Math.abs(e[1])) < 0.02; }) || w, e = dir(line), c = e[0] * u[0] + e[1] * u[1], q = e[0] * -u[1] + e[1] * u[0];
    const P = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => [s + x * c - y * q, x * q + y * c]), p = [0, H - 0.4].flatMap((y) => P.flatMap(([x, d]) => [x, y, d]));
    return { p, i: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, ...[0, 1, 2, 3].flatMap((k) => { const n = (k + 1) % 4; return [k, k + 4, n, n, k + 4, n + 4]; })] };
  };
  const total = w.of ? w.long * 100 : L, from = w.of ? w.from * 100 : 0, first = (at) => !all.slice(0, all.indexOf(w)).some((v) => isGlassWall(v) && (same(v.a, at) || same(v.b, at)));
  const inHole = (s) => holes.some((o) => s + h > (o.pos - o.width / 2) * 100 && s - h < (o.pos + o.width / 2) * 100), posts = [];
  if (from < 0.01 && first(w.a)) posts.push(post(0, w.a)); if ((!w.of || w.last) && first(w.b)) posts.push(post(L, w.b));
  for (let k = 1; k <= (g.posts || 0); k++) { const s = total * k / (g.posts + 1) - from; if (!(w.of && (s < 0 || s >= w.wide * 100)) && !inHole(s)) posts.push(post(s)); }
  for (const o of holes) for (const k of [-1, 1]) { const s = (o.pos + k * o.width / 2) * 100 + k * h; if (s + from > 2 * h && s + from < total - 2 * h) posts.push(post(s)); }   // a door hangs on a post
  put(g.colour, ...posts); if (g.header) put(g.header_colour, box(0, L, top, H - 0.2, -t, t));
  const panes = []; let s = 0; const pane = (a, b, y0, y1) => { if (b - a > 1 && y1 - y0 > 1) panes.push(box(a, b, y0, y1, -1, 1)); };
  for (const o of [...holes].sort((a, b) => a.pos - b.pos)) { const a = (o.pos - o.width / 2) * 100, b = (o.pos + o.width / 2) * 100, y0 = (o.sill || 0) * 100, y1 = o.passage === "ceiling" ? H : y0 + o.height * 100; pane(s, a, FLOOR, top); pane(a, b, FLOOR, y0); pane(a, b, y1, top); s = Math.max(s, b); }
  pane(s, L, FLOOR, top);
  if (w.cut) for (const { p } of [...panes, ...body.slice(posts.length ? 1 : 0)]) for (let i = 0; i < p.length; i += 3) p[i] += askew(w, L / 100, p[i] / 100, p[i + 2] / 100) * 100;
  return { body, glass: panes.length ? [{ m: "glass", ...join(panes) }] : [] };
}
/** A wall of glass in the finished house: { d: posts and header, glass: the object of the panes }. */
export function glassWall(plan, w, holes, H, { a, u, Y, material }) {
  if (!isGlassWall(w)) return null; const { body, glass } = wallPieces(plan, w, holes, H); materials(body, material);
  return { d: placed(body, a, u, Y), glass: glass.length ? { n: "vagg_glas_" + w.id, d: placed(glass, a, u, Y) } : null };
}
