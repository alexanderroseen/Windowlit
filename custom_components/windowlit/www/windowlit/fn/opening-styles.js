import { bodyOf, inside } from "./planbuild.js";

/* What is round an opening: the casing, the drip sill outdoors and the window sill indoors. One choice for the whole house (plan.trim) and changes for one
   opening (opening.trim, only what differs). The drawing, the preview and the finished house all read the same pieces from here. In metres. */
export const TRIM = { casing: 0, color: "#fdfbf6", sides: "outside", ledge: false, board: 0, boardMaterial: "white" };
export const BOARD = { white: ["White", "#fdfbf6", "fm_fdfbf6"], wood: ["Wood", "#b98a5a", "fm_b98a5a__wood"], stone: ["Stone", "#77736d", "fm_77736d__stone"] };
const THICK = 0.025, METAL = "#b9bbbf";   // a drip sill without a casing and without a colour is bare metal
const LEDGE = { high: 0.03, into: 0.02, out: 0.06, past: 0.02 }, SILL = { high: 0.025, over: 0.005, past: 0.05 }, APART = 0.002, LEAST = 0.003;

export const trimOf = (plan, o) => ({ ...TRIM, ...plan.trim, ...o.trim });
const dir = (w) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; return [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; };

/** Which sides of an opening have a room: { 1: left of a to b, -1 }. A balcony and a room on posts are outdoors. */
export function indoors(plan, w, o) {
  if (w.side === "indoor") return { 1: true, "-1": true };
  const [ux, uz] = dir(w), reach = Math.max(0.3, w.t / 2 + 0.15), x = w.a[0] + ux * o.pos, z = w.a[1] + uz * o.pos;
  const at = (sd) => plan.room.some((r) => (r.storey || 0) === (w.storey || 0) && r.type !== "balcony" && !(bodyOf(plan, r) || {}).open && inside([x - uz * reach * sd, z + ux * reach * sd], r.p));
  return { 1: at(1), "-1": at(-1) };
}
/** Is there a room on both sides of the wall s metres along it? */
export function betweenRooms(plan, w, s) { const at = indoors(plan, w, { pos: s }); return !!at[1] && !!at[-1]; }

const box = (sa, sb, ya, yb) => [[sa, ya], [sb, ya], [sb, yb], [sa, yb]];
/** The corners of a shape moved out by the width of the casing. */
function around(P, width) {
  const n = P.length, area = P.reduce((s, [x, y], i) => { const [u, v] = P[(i + 1) % n]; return s + x * v - u * y; }, 0), turn = area < 0 ? -1 : 1;
  const out = P.map((p, i) => { const q = P[(i + 1) % n], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [turn * (q[1] - p[1]) / L, -turn * (q[0] - p[0]) / L]; });
  return P.map((p, i) => {
    const a = out[(i + n - 1) % n], b = out[i], k = Math.max(0.25, 1 + a[0] * b[0] + a[1] * b[1]);   // a very sharp corner is cut short
    return [p[0] + (a[0] + b[0]) / k * width, p[1] + (a[1] + b[1]) / k * width];
  });
}

/** The pieces round one opening: { kind, side, m, c, q, d0, d1 }. q = four corners [along the wall, up], d0 to d1 = from the middle of the wall towards that side.
 *  holes: all openings of the wall. H: the height of the wall. */
export function trimPieces(plan, w, o, holes, H) {
  const t = trimOf(plan, o); if (!(t.casing || t.ledge || t.board)) return [];
  const room = indoors(plan, w, o), one = room[1] !== room[-1], out = !one ? 0 : room[1] ? -1 : 1, h = w.t / 2;
  const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, y0 = o.sill || 0, y1 = o.passage === "ceiling" ? H : Math.min(H, y0 + o.height), low = y0 < 0.05;
  const before = holes.filter((x) => x !== o && x.pos < o.pos).sort((a, b) => b.pos - a.pos)[0], after = holes.filter((x) => x !== o && x.pos > o.pos).sort((a, b) => a.pos - b.pos)[0];
  const gap = [before ? s0 - before.pos - before.width / 2 : Infinity, after ? after.pos - after.width / 2 - s1 : Infinity], half = gap.map((g) => Math.max(0, g / 2 - APART));
  const res = [], both = t.sides === "both", sides = both ? [1, -1] : out ? [out] : [];
  // a shape of its own has a flat bottom, or nothing for a sill to lie on
  const P = o.type === "free" && Array.isArray(o.form) && o.form.length > 2 ? o.form.map(([u, v]) => [s0 + u, v]) : null, edge = (i) => [P[i], P[(i + 1) % P.length]];
  const flat = P ? P.findIndex((_, i) => edge(i).every((q) => Math.abs(q[1] - y0) < 0.006)) : -1, bottom = P ? (flat < 0 ? null : edge(flat).map((q) => q[0]).sort((a, b) => a - b)) : [s0, s1];
  const color = t.casing || (plan.trim && plan.trim.color) || (o.trim && o.trim.color) ? t.color : METAL, sill = (sd) => t.ledge && one && !low && bottom && !(sd !== out && t.board);
  const put = (kind, side, c, q, d0, d1, m = "foder_" + c.slice(1)) => { if (Math.max(...q.map((x) => x[0])) - Math.min(...q.map((x) => x[0])) > LEAST && Math.max(...q.map((x) => x[1])) - Math.min(...q.map((x) => x[1])) > LEAST) res.push({ kind, side, m, c, q, d0, d1 }); };
  const wide = half.map((x) => Math.min(t.casing, x));
  for (const sd of sides) {
    const ledge = sill(sd), casing = (q) => put("casing", sd, color, q, h, h + THICK);
    if (t.casing && P) {
      const least = ledge ? y0 - LEDGE.high : 0, Q = around(P, t.casing).map(([s, y]) => [Math.min(s1 + half[1], Math.max(s0 - half[0], s)), Math.min(H, Math.max(least, y))]);
      P.forEach((p, i) => { const j = (i + 1) % P.length; if (!(ledge && i === flat)) casing([p, P[j], Q[j], Q[i]]); });
    } else if (t.casing) {
      const top = Math.min(H, y1 + t.casing), foot = low ? y0 : Math.max(0, ledge ? y0 - LEDGE.high : y0 - t.casing), from = low || ledge ? foot : y0;
      casing(box(s0 - wide[0], s0, from, y1)); casing(box(s1, s1 + wide[1], from, y1)); casing(box(s0 - wide[0], s1 + wide[1], y1, top));
      if (!low && !ledge) casing(box(s0 - wide[0], s1 + wide[1], foot, y0));
    }
    if (ledge) {
      const reach = wide.map((x, i) => (x === t.casing ? Math.max(x, Math.min(x + LEDGE.past, gap[i] / 2)) : x));   // two that would run into each other meet in the middle
      put("ledge", sd, color, box(bottom[0] - reach[0], bottom[1] + reach[1], Math.max(0, y0 - LEDGE.high), y0), h - LEDGE.into, h + LEDGE.out);
    }
  }
  if (t.board && out && !low && bottom) {
    // past the opening on both sides, but not into the next sill and never into a doorway
    const [a, b] = [before, after].map((x, i) => (x ? Math.min(SILL.past, x.sill ? half[i] : Math.max(0, gap[i])) : SILL.past)), M = BOARD[t.boardMaterial] || BOARD.white;
    put("board", -out, M[1], box(bottom[0] - a, bottom[1] + b, y0 + SILL.over - SILL.high, y0 + SILL.over), 0, h + t.board, M[2]);
  }
  return res;
}

const FACES = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
/** A piece as a body: its eight corners and its triangles, all facing out. a: where the wall begins, u: which way it goes, y: its foot. */
export function solid({ q, side, d0, d1 }, a, u, y = 0) {
  const n = [-u[1] * side, u[0] * side], area = q.reduce((s, [x, v], i) => { const [x2, v2] = q[(i + 1) % 4]; return s + x * v2 - x2 * v; }, 0);
  const p = [d0, d1].flatMap((d) => q.flatMap(([s, v]) => [a[0] + u[0] * s + n[0] * d, y + v, a[1] + u[1] * s + n[1] * d]));
  const i = FACES.slice(); if (area * side < 0) for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
  return { p, i };
}
const join = (L) => { const p = [], i = []; for (const x of L) { const at = p.length / 3; for (const v of x.p) p.push(v); for (const v of x.i) i.push(v + at); } return { p, i }; };
/** Pieces of one colour in one body. → [{ m, c, p, i }] */
export function joined(L) {
  const by = new Map(); for (const x of L) (by.get(x.m) || by.set(x.m, []).get(x.m)).push(x);
  return [...by].map(([m, l]) => ({ m, c: l[0].c, ...join(l) }));
}

/** The parts of one wall in the finished house, in centimetres. On the ground floor the card draws all parts of a colour together. Upstairs it draws each part by itself,
 *  so there they are put together here: the whole wall when nobody walks through it, else one window at a time, and a door as it is, or its frame would fill the doorway. */
export function wallTrim(plan, w, holes, { a, u, y, H }) {
  const casing = [], boards = [], material = {}, walked = holes.some((o) => (o.sill || 0) < 0.05), straight = Math.min(Math.abs(u[0]), Math.abs(u[1])) < 0.02;
  for (const o of holes) {
    const parts = trimPieces(plan, w, o, holes, H).map((x) => { const b = solid(x, a, u, y); material[x.m] = { c: x.c }; return { kind: x.kind, m: x.m, c: x.c, p: b.p.map((v) => Math.round(v * 1000) / 10), i: b.i }; });
    const own = parts.filter((x) => x.kind !== "board"), board = parts.filter((x) => x.kind === "board"), out = ({ m, p, i }) => ({ m, p, i });
    if (board.length) boards.push({ n: "fonsterbrada_" + o.id, d: board.map(out), wall: true });
    casing.push(...(w.storey && (o.sill || 0) >= 0.05 && (walked || !straight) ? joined(own) : own));
  }
  const d = (w.storey && !walked && straight ? joined(casing) : casing).map(({ m, p, i }) => ({ m, p, i }));
  return { casing: d.length ? { n: "vagg_foder_" + w.id, d } : null, boards, material };
}
