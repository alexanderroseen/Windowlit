
import { inRing } from "./room-at.js";

// what a facade can be made of: its name, its colour until another is chosen, and the surface texture
export const FACADES = { panel: ["Vertical boards", "#b9503a", "shed"], lap: ["Horizontal boards", "#b9503a", "lap"], brick: ["Brick", "#a5523c", "brick"], puts: ["Render", "#ece4d2", "wall"], stone: ["Stone", "#8f8c85", "stone"] };
export const FLOOR_MAT = { parquet: ["Parquet", "floor"], tile: ["Floor tiles", "floor_tile", "#c9ccd0"], slate: ["Slate tiles", "floor_slate", "#2e2b2a"], slate_square: ["Square slate tiles", "floor_slate_square", "#2e2b2a"], concrete: ["Concrete", "concrete"], paint: ["Painted floor", "floor_paint", "#9a9d9f"], rug: ["Carpet", "golv_matta", "#8a8f98"] };
export function facade(w, extraMat) {
  const n = "fasad_" + w.facade + (w.colour ? w.colour.slice(1) : "") + "__" + FACADES[w.facade][2]; extraMat[n] = { c: w.colour || FACADES[w.facade][1] }; return n;
}

/** Which side of a wall is outdoors: 1 (left of a to b), -1, or 0 when both or neither are. room: the rooms, m: from the drawing to where they are compared. */
export function outerSide(w, rooms, m = (q) => q) {
  const [ax, az] = m(w.a), [bx, bz] = m(w.b), L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, d = w.t / 2 + 0.15;
  const near = rooms.filter((r) => (r.storey || 0) === (w.storey || 0) && r.type !== "balcony").map((r) => r.p.map(m));
  const room = (sd) => [0.2, 0.5, 0.8].some((s) => near.some((p) => inRing(p, ax + ux * L * s - uz * d * sd, az + uz * L * s + ux * d * sd)));
  const left = room(1), right = room(-1); if (!left && !right && w.storey > 0) return outerSide({ ...w, storey: w.storey - 1 }, rooms, m);   // beside a loft: the room below says it
  return left === right ? 0 : left ? -1 : 1;
}
/** The outer walls of the house, or of one building in it. */
export const outerWalls = (plan, body) => plan.wallList.filter((w) => w.side !== "neighbour" && w.side !== "indoor" && (!body || body(w)) && (w.side === "outdoor" || outerSide(w, plan.room) !== 0));

const SKIN = 0.03;
/** The facade is on the outside only: each piece of the wall becomes a skin outdoors and a wall as any other indoors. At the ends of the wall
 *  the inner part stops short, or it would show in the corner on the facade of the next wall. core: where it ends at the latest (wall-meet.js). */
export function skin(w, parts, m, side, a, u, L, core = [-9, L + 9]) {
  if (!side) return parts.map((d) => ({ m, ...d }));
  const h = w.t / 2, fine = w.cut ? 100 : 10, along = (q) => (q[0] / 100 - a[0]) * u[0] + (q[1] / 100 - a[1]) * u[1];
  return parts.flatMap((d) => {
    if (!d.p || d.p.length !== 24) return [{ m, ...d }];   // a slanting piece beside an opening with a shape of its own
    const c = [0, 1, 2, 3].map((i) => [d.p[i * 3], d.p[i * 3 + 2]]), thick = w.cut ? w.t : Math.hypot(c[0][0] - c[1][0], c[0][1] - c[1][1]) / 100; if (thick < 2 * SKIN) return [{ m, ...d }];
    const f = SKIN / thick, mix = (p, q) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], pull = (q, first) => { if (w.cut?.[first ? 0 : 1]) return q; const s = along(q), n = first ? (s < 0.01 - h ? SKIN : 0) : s > L + h - 0.01 ? -SKIN : 0; const by = Math.min(Math.max(s + n, core[0]), core[1]) - s; return [q[0] + u[0] * by * 100, q[1] + u[1] * by * 100]; };
    const cut = side > 0 ? [mix(c[0], c[1]), mix(c[3], c[2])] : [mix(c[1], c[0]), mix(c[2], c[3])];
    const out = side > 0 ? [c[0], cut[0], cut[1], c[3]] : [cut[0], c[1], c[2], cut[1]], inn = side > 0 ? [cut[0], c[1], c[2], cut[1]] : [c[0], cut[0], cut[1], c[3]];
    const own = Array.from({ length: 8 }, (_, k) => c.findIndex(([x, z]) => x === d.p[k * 3] && z === d.p[k * 3 + 2]));   // the corners at the top go the other way round than those at the bottom, and a side between the wrong two leans through the wall
    const piece = (name, q) => ({ ...d, m: name, p: d.p.map((v, i) => (i % 3 === 1 ? v : Math.round(q[own[(i / 3) | 0]][i % 3 ? 1 : 0] * fine) / fine)) });
    const inner = piece("wall", inn.map((q, i) => pull(q, i < 2))), hid = side > 0 ? [0, 3] : [1, 2];   // its side against the skin is left out: both would lie in the same place, seen where a wall is cut open (the rooms apart)
    if (inner.i) inner.i = inner.i.filter((_, k, l) => { const t = k - k % 3; return ![0, 1, 2].every((j) => hid.includes(own[l[t + j]])); });
    return [piece(m, out), inner];
  });
}

const STEP = 0.3, WIDTH = 0.04, PROUD = 1.5;
export function battens(w, parts, a, u, h, indoor, extraMat) {
  const n = [-u[1], u[0]], len = (p) => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1];
  const spans = parts.filter((d) => d.p && d.p.length === 24).flatMap((d) => [0, 1, 2, 3].map((i) => len([d.p[i * 3] / 100, d.p[i * 3 + 2] / 100])));
  if (!spans.length) return [];
  const half = (Math.min(...spans) + Math.max(...spans)) / 2, mid = (off) => [a[0] + u[0] * half + n[0] * off, a[1] + u[1] * half + n[1] * off];
  const out = [1, -1].filter((sd) => !indoor(mid(sd * (h + 0.3))));
  if (out.length !== 1) return [];
  const sd = out[0], base = w.colour || FACADES.panel[1], name = "fasadlakt" + base.slice(1);
  extraMat[name] = { c: "#" + [1, 3, 5].map((i) => Math.round(parseInt(base.slice(i, i + 2), 16) * 0.8).toString(16).padStart(2, "0")).join("") };
  const res = [];
  for (const d of parts) {
    if (!d.p || d.p.length !== 24) continue;
    const at = (i) => [d.p[i * 3] / 100, d.p[i * 3 + 2] / 100], c = [0, 1, 2, 3].map(at), s = c.map(len), y0 = d.p[1], y1 = d.p[13];
    const from = Math.min(...s), to = Math.max(...s), whole = w.cut ? (v) => Math.round(v * 100) / 100 : (v) => Math.round(v + 1e-6);   // half a centimetre goes the same way as in the wall (planbuild.js)
    // along a round wall they go on from piece to piece, and one that would stand in a joint moves to the side of it
    for (let k = Math.ceil(((w.of ? w.from + Math.max(from, 0) : from - WIDTH / 2)) / STEP); w.of ? k * STEP - w.from < Math.min(to, w.wide) : k * STEP + WIDTH / 2 <= to + 0.001; k++) {
      const mid_ = w.of ? Math.min(Math.max(k * STEP - w.from, WIDTH / 2), w.wide - WIDTH / 2) : k * STEP, s0 = mid_ - WIDTH / 2, s1 = mid_ + WIDTH / 2; if (s0 < from - 0.001 || (w.of && s1 > to + 0.001)) continue;
      const q = [[s0, h + PROUD / 100], [s0, h], [s1, h], [s1, h + PROUD / 100]].map(([t, off]) => [whole((a[0] + u[0] * t + n[0] * off * sd) * 100), whole((a[1] + u[1] * t + n[1] * off * sd) * 100)]);
      res.push({ m: name, p: [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]].flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: d.i.slice() });
    }
  }
  return res;
}
export function floor(r, extraMat) {
  const g = FLOOR_MAT[r.floor_mat]; if (!g) return "floor";
  if (g[2]) extraMat[g[1]] = { c: g[2] };
  return g[1];
}
export function groups(roomGroups, room) {
  const per = {};
  for (const r of room) if (r.group) (per[r.group] ||= []).push(r.id);
  for (const [nameLabel, ids] of Object.entries(per)) {
    const g = roomGroups.filter((x) => ids.includes(x.id)), f = g[0]; if (!f) continue;
    f.nameLabel = nameLabel; f.room = g.flatMap((x) => x.room);
    for (const x of g.slice(1)) roomGroups.splice(roomGroups.indexOf(x), 1);
  }
}
