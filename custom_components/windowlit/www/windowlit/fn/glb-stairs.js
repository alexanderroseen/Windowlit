/* Stairs in a house that comes as one model. Solid steps reach the cut that finds the rooms and would count as walls. They are known by their shape, not by a name:
   level treads, each a step higher than the one before and a step further on. A shelf has its boards right above each other and is none. */

const RISE = [0.12, 0.26], ON = [0.12, 0.6], TREAD = [0.08, 1.4], FEWEST = 6, WIDEST = 10;   // metres, m², steps, m²: a part that covers more than this is more than stairs

/** The level surfaces of a part that one can put a foot on: [{ y, b: [x0, z0, x1, z1] }]. */
function treads(pos) {
  const by = new Map();
  for (let i = 0; i < pos.length; i += 9) {
    const y = pos[i + 1]; if (Math.abs(pos[i + 4] - y) > 0.01 || Math.abs(pos[i + 7] - y) > 0.01) continue;
    const k = Math.round(y / 0.02), b = by.get(k) || by.set(k, [Infinity, Infinity, -Infinity, -Infinity, y]).get(k);
    for (let q = i; q < i + 9; q += 3) { b[0] = Math.min(b[0], pos[q]); b[1] = Math.min(b[1], pos[q + 2]); b[2] = Math.max(b[2], pos[q]); b[3] = Math.max(b[3], pos[q + 2]); }
  }
  return [...by.values()].map((b) => ({ y: b[4], b })).filter(({ b }) => { const a = (b[2] - b[0]) * (b[3] - b[1]); return a >= TREAD[0] && a <= TREAD[1]; });
}
const follows = ({ y, b }, { y: v, b: c }) => {
  const on = Math.hypot((c[0] + c[2] - b[0] - b[2]) / 2, (c[1] + c[3] - b[1] - b[3]) / 2);
  return v - y >= RISE[0] && v - y <= RISE[1] && on >= ON[0] && on <= ON[1] && Math.max(b[0], c[0]) - Math.min(b[2], c[2]) < 0.1 && Math.max(b[1], c[1]) - Math.min(b[3], c[3]) < 0.1;
};

/** The parts, each triangles as nine numbers in metres, that are steps of a stair. */
export function steps(parts) {
  const all = [];
  for (const p of parts) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
    if ((x1 - x0) * (z1 - z0) <= WIDEST) for (const t of treads(p)) all.push({ ...t, p, n: 1, from: null });
  }
  all.sort((a, b) => a.y - b.y); let low = 0; const found = new Set();
  all.forEach((t, i) => { while (all[low].y < t.y - RISE[1]) low++; for (let k = low; k < i; k++) if (all[k].n >= t.n && follows(all[k], t)) { t.n = all[k].n + 1; t.from = all[k]; } });
  for (const t of all) if (t.n >= FEWEST) for (let q = t; q && !found.has(q); q = q.from) found.add(q);
  return new Set([...found].map((t) => t.p));
}
