// The floor of a room as one outline, the light of a room kept inside its own walls, and which rooms a picture shows.
import { translateData } from "./field-names.js";

// Boxes [x0, z0, x1, z1] in metres -> one closed outline round all of them. Rooms that do not touch are joined by a line of no width.
export function outline(boxes) {
  const key = (v) => Math.round(v * 100) / 100, B = boxes.map((b) => b.map(key)).filter((b) => b[2] > b[0] && b[3] > b[1]);
  const xs = [...new Set(B.flatMap((b) => [b[0], b[2]]))].sort((a, b) => a - b), zs = [...new Set(B.flatMap((b) => [b[1], b[3]]))].sort((a, b) => a - b);
  const full = (i, j) => i >= 0 && j >= 0 && i < xs.length - 1 && j < zs.length - 1 && B.some((b) => b[0] <= xs[i] && b[2] >= xs[i + 1] && b[1] <= zs[j] && b[3] >= zs[j + 1]);
  const next = new Map(), edge = (a, b) => { const k = a.join(); if (!next.has(k)) next.set(k, []); next.get(k).push([a, b]); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
    if (!full(i, j)) continue;
    const [a, b, c, d] = [xs[i], zs[j], xs[i + 1], zs[j + 1]];
    if (!full(i, j - 1)) edge([a, b], [c, b]); if (!full(i + 1, j)) edge([c, b], [c, d]);
    if (!full(i, j + 1)) edge([c, d], [a, d]); if (!full(i - 1, j)) edge([a, d], [a, b]);
  }
  const loops = [];
  for (const start of [...next.values()]) while (start.length) {
    const loop = []; let e = start.pop();
    while (e) { loop.push(e[0]); const l = next.get(e[1].join()); e = l && l.length ? l.pop() : null; }
    const turn = (p, q, r) => (q[0] - p[0]) * (r[1] - q[1]) !== (q[1] - p[1]) * (r[0] - q[0]);
    loops.push(loop.filter((q, n) => turn(loop[(n || loop.length) - 1], q, loop[(n + 1) % loop.length])));
  }
  if (loops.length < 2) return loops[0] || [];
  const o = loops[0]; return [...o, o[0], ...loops.slice(1).flatMap((l) => [...l, l[0], o[0]])];
}

/* The pictures look into the house from above, cut one metre up: a room is seen when its floor lies below the cut and no other such floor lies over it.
   rooms: those of the model, with y (the floor, metres) or storey. Gives the ids that are seen; all of them when none is, so that a home is never empty. */
const STOREY = 2.7, OVER = 1;
export function seenRooms(rooms, cut = 1) {
  const all = (rooms || []).filter((r) => Array.isArray(r.box)), floor = (r) => (Number.isFinite(r.y) ? r.y : (r.storey || 0) * STOREY), low = all.filter((r) => floor(r) < cut);
  const share = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const covered = (r) => low.reduce((s, q) => s + (floor(q) >= floor(r) + OVER ? share(r.box, q.box) : 0), 0) > (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]) / 2;
  const seen = low.filter((r) => !covered(r)); return new Set((seen.length ? seen : all).map((r) => r.id));
}
/** The groups that a picture shows, each with only its seen rooms, and the others: they have a name and lamps, but no place in the picture. */
export function splitGroups(groups, rooms, cut = 1) {
  const ids = seenRooms(rooms, cut), away = new Set((rooms || []).filter((r) => Array.isArray(r.box) && !ids.has(r.id)).flatMap((r) => [r.id, translateData(r.id)])); if (!away.size) return { seen: groups, elsewhere: [] };
  const seen = [], elsewhere = [];
  for (const g of groups) { const own = g.room || [], left = own.filter((id) => !away.has(id)); if (left.length || !own.length) seen.push(left.length === own.length ? g : { ...g, room: left }); else elsewhere.push(g); }
  return { seen, elsewhere };
}
/** The rooms of a saved picture. Those it does not show come last, as { id, nameLabel, light, elsewhere: true }: without a place nothing can be drawn or tapped there.
    A picture from before this was known has every room. The view is fitted to the ground floor, so a floor that begins above the picture belongs to a storey that was cut away. */
export function roomsOf(d) {
  const bare = (r) => ({ id: r.id, nameLabel: r.nameLabel, light: r.light || [], elsewhere: true }), list = d.room || [];
  if (Array.isArray(d.elsewhere)) return d.elsewhere.length ? [...list, ...d.elsewhere.map(bare)] : list;
  const above = d.fitted ? list.filter((r) => Array.isArray(r.area) && r.area.some((q) => q[1] < 0)) : [];
  return above.length && above.length < list.length ? [...list.filter((r) => !above.includes(r)), ...above.map(bare)] : list;
}

// Every group of the house, and the rooms no group has taken: a small bathroom without lights is still a room to tap.
export function allGroups(d, least = 1.5) {
  const groups = d.roomGroups || [], taken = new Set(groups.flatMap((g) => g.room || [])), size = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]);
  return [...groups, ...(d.room || []).filter((r) => Array.isArray(r.box) && !taken.has(r.id) && !groups.some((g) => g.id === r.id) && size(r) >= least).map((r) => ({ id: r.id, nameLabel: r.nameLabel || r.id, room: [r.id], light: [] }))];
}

// Keeps the part of a mask that lies inside the shapes (0-1 of the picture), with a soft edge. away: the part outside them instead.
export function clipMask(canvas, shapes, away = false) {
  const W = canvas.width, H = canvas.height, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.lineJoin = "round";
  for (const [grow, alpha] of [[2.5, 0.35], [1, 0.5], [0, 1]]) {
    x.fillStyle = x.strokeStyle = `rgba(255,255,255,${alpha})`; x.lineWidth = grow * 2;
    for (const s of shapes) { if (s.length < 3) continue; x.beginPath(); s.forEach((p, i) => x[i ? "lineTo" : "moveTo"](p[0] * W, p[1] * H)); x.closePath(); x.fill(); if (grow) x.stroke(); }
  }
  const g = canvas.getContext("2d"); g.save(); g.globalCompositeOperation = away ? "destination-out" : "destination-in"; g.drawImage(c, 0, 0); g.restore();
  const a = g.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < a.length; i += 4) if (a[i] >= 32) n++;
  return Math.round(n / (W * H) * 1e4) / 1e4;
}
