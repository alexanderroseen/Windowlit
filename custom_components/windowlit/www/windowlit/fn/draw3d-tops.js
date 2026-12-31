/* The 3D preview of the drawing tool: walls whose top is not level, and floors with a hole. The shapes only, in metres, as triangles: draw3d.js shows them. How high a wall goes is counted in wall-top.js and roof-reach.js. */
import { bodyOf, triangles } from "./planbuild.js";
import { outline } from "./drawer-tops.js";
import { holesOf, ringOf } from "./floor-holes.js";
import { THICK, roofOver } from "./roof-reach.js";
import { wantsUp } from "./tall-windows.js";
import { leanIn } from "./wall-top.js";

const { abs, hypot, max, min } = Math, level = (x) => x.storey || 0;

/** How the tops of the walls of a drawing go: line(w) gives [[metres along it, height over its floor], …] or null for a level wall. In a building with a window high up under its roof the walls that go on up into the roof are drawn all the way; elsewhere the roof has its gables. */
export function topsOf(plan) {
  const roofs = new Map(), high = plan.openings.length ? new Set(plan.openings.map((o) => { const w = plan.wallList.find((x) => x.id === o.wall); return w && !w.of && !w.arc && wantsUp(plan, o, w) ? bodyOf(plan, w) : null; }).filter(Boolean)) : new Set();
  const roof = (k) => { if (!roofs.has(k)) roofs.set(k, high.has(k) ? roofOver(plan, k) : null); return roofs.get(k); };
  const up = (w) => { if (w.of || w.arc) return null; const R = roof(bodyOf(plan, w)); return R && R.goesUp(w) ? R : null; };
  return { up, line: (w) => (w.of || w.arc ? null : outline(plan, w, hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), up(w), THICK)) };
}
/** The height of a line at s. */
export const heightAt = (line, s) => { let i = 1; while (i < line.length - 1 && line[i][0] < s) i++; const [a, b] = [line[i - 1], line[i]]; return b[0] - a[0] < 1e-9 ? b[1] : a[1] + (b[1] - a[1]) * min(1, max(0, (s - a[0]) / (b[0] - a[0]))); };
/** A piece of a wall from s0 to s1 with its foot at y0 and its top along the line: [[s0, s1, y0, height at s0, height at s1], …], and nothing where the wall is lower than y0. */
export function underLine(line, s0, s1, y0) {
  const S = [s0, ...line.map((q) => q[0]).filter((s) => s > s0 + 1e-6 && s < s1 - 1e-6), s1], out = [];
  for (let i = 0; i + 1 < S.length; i++) {
    let [a, b] = [S[i], S[i + 1]], p = heightAt(line, a), q = heightAt(line, b); if (p <= y0 && q <= y0) continue;
    if (p < y0) { a += (b - a) * (y0 - p) / (q - p); p = y0; } else if (q < y0) { b = a + (b - a) * (p - y0) / (p - q); q = y0; }
    out.push([a, b, y0, p, q]);
  }
  return out;
}
/** Is a piece of a roof (its corners x, y, z after each other) the gable that stands in one of these walls? */
export const inWall = (p, walls) => walls.some((w) => { const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L]; for (let i = 0; i < p.length; i += 3) { const x = p[i] - w.a[0], z = p[i + 2] - w.a[1]; if (abs(z * u[0] - x * u[1]) > w.t / 2 + 0.03) return false; } return true; });

/** The floor of a room as triangles with the holes left out, or null for a room without any: { p: [x, 0, z, …], i }. */
export function floorWithHoles(room) {
  if (!holesOf(room).length) return null; const R = ringOf(room); return { p: R.flatMap(([x, z]) => [x, 0, z]), i: triangles(R) };
}
/** Between two heights over a room whose ceiling leans, lo(h) and hi(h) of the height of the ceiling at each of its corners: { p, i } with the triangles turned outwards, or null for a level one. */
export function leaningBody(plan, room, lo, hi) {
  const f = leanIn(plan)?.rooms.get(room.id); if (!f) return null; const n = f.V.length, p = [lo, hi].flatMap((at) => f.V.flatMap(([x, z], k) => [x, at(f.H[k]), z])), i = [], turn = (a, b, c) => (f.V[b][0] - f.V[a][0]) * (f.V[c][1] - f.V[a][1]) - (f.V[b][1] - f.V[a][1]) * (f.V[c][0] - f.V[a][0]);
  for (const t of f.tri) { const [a, b, c] = turn(...t) < 0 ? t : [t[0], t[2], t[1]]; i.push(a, c, b, a + n, b + n, c + n); }   // from above x goes to the right and z down
  const way = f.V.reduce((s, a, k) => { const b = f.V[(k + 1) % n]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0; for (let k = 0; k < n; k++) { const j = (k + 1) % n, [a, b] = way ? [k, j] : [j, k]; i.push(a, b, b + n, a, b + n, a + n); } return { p, i };
}
/** The flat roof over such a room, so thick. */
export const leaningLid = (plan, room, thick) => leaningBody(plan, room, (h) => h, (h) => h + thick);
