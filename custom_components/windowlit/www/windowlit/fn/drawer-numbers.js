/* What somebody writes in the drawing tool, read as numbers and points in metres. */
import { number } from "../overview.js";

export const num = (v) => { const s = String(v == null ? "" : v).replace(",", ".").replace("−", "-").trim(), n = Number(s); return s && Number.isFinite(n) ? n : NaN; };
export const r2 = (x) => Math.round(x * 100) / 100;
export const lengthM = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const points = (s) => String(s).split("\n").filter((r) => r.trim()).map((r) => r.split(";").map(num));
const valid = (p, n) => (p.length === n && p.every((v) => Math.abs(v) <= 200) ? p.map(r2) : null);
export const readLine = (s, min = 2) => { const p = points(s).map((q) => valid(q, 2)); return p.length >= min && p.length <= 64 && p.every(Boolean) ? p : null; };
export const one = (s) => { const p = points(s); return p.length === 1 ? valid(p[0], 2) : null; };
export const text = (p) => p.map((q) => `${number(q[0], 2)}; ${number(q[1], 2)}`).join("\n");
/** Where a text goes without lying on another: the first of the spots [x, y] (its middle) that is free. taken: boxes [x0, y0, x1, y1], and the new one is added. must: the first spot when none is free. Gives [x, y] or null. */
export function freeSpot(taken, spots, w, h, must = false) {
  const box = ([x, y]) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2], free = (b) => !taken.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
  const at = spots.find((p) => free(box(p))) || (must ? spots[0] : null); if (at) taken.push(box(at)); return at;
}
