// The block around the home, close up on the map: the houses with their roofs, the streets with their width and names, the trees, the plot and the home itself.
// Nothing is fetched for it: it is what the 3D view already has round the house, turned so that north is up. Drawn with the ground, so it costs nothing while the fingers move.
import { kmAcross, kmBetween, worldOf } from "./area-math.js";

const SEEN = [2.6, 1.3];   // km across the window: from where the block begins to be seen, and where all of it is
const STREET = 4.5;        // metres: a road that is narrower is a path, and has no name
/** km across a window of w pixels at the closest, when there is a block to look at: a house is large enough to be seen on a phone too. Without a block the map stops at 0.6. */
export const closest = (w) => Math.min(0.3, w / 2200);
const { PI, abs, cos, hypot, max, min, sin } = Math, num = Number.isFinite, pair = (q) => Array.isArray(q) && num(q[0]) && num(q[1]);
const corners = ([x, z, L, W, a = 0]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + cos(a) * u * L / 2 - sin(a) * v * W / 2, z + sin(a) * u * L / 2 + cos(a) * v * W / 2]);

/** From the metres of the scene to metres east and south of the home's place. geo: surroundings.geo of the house file, north is a direction in the scene. */
export function turner(geo) {
  const [nx, nz] = pair(geo?.north) ? geo.north : [0, -1], l = hypot(nx, nz) || 1, [a, b] = [nx / l, nz / l], [x0, z0] = pair(geo?.at) ? geo.at : [0, 0];
  return ([x, z]) => [-(x - x0) * b + (z - z0) * a, -(x - x0) * a - (z - z0) * b];
}
/** What is drawn of the block, in metres east and south of its place, or null when there is no house. data: the house file. home: where the map has the home. */
export function blockOf(data, home) {
  const about = data?.surroundings || {}, geo = about.geo, to = turner(geo), ring = (p) => (Array.isArray(p) ? p.filter(pair).map(to) : []), own = (data?.room || []).map((r) => ring(r.poly)).filter((p) => p.length > 2); if (!own.length) return null;
  const said = num(geo?.lat) && num(geo?.lon) ? worldOf(geo.lat, geo.lon) : null; if (said) said.x += Math.round(home.x - said.x);
  const houses = [], trees = [], plot = ring(data.plotBoundary), whole = (Array.isArray(about.own) ? about.own : []).map(ring).filter((p) => p.length > 2);
  for (const n of about.neighbours || []) { const r = ring(n.ring); if (r.length > 2) houses.push({ p: r }); else for (const q of n.parts || []) if (Array.isArray(q) && q.length > 3 && q.slice(0, 4).every(num)) { const p = corners(q).map(to), long = q[2] >= q[3]; houses.push({ p: long ? p : [...p.slice(1), p[0]], roof: true }); } }
  for (const t of [...(data.tree || []), ...(about.tree || [])]) { const [x, z, h] = Array.isArray(t) ? t.slice(1, 4) : [t.x, t.z, t.height]; if (num(x) && num(z)) trees.push([...to([x, z]), max(0.8, min(4, (num(h) ? h : 6) * 0.22))]); }
  const roads = (about.roads || []).map((v) => ({ name: v.nameLabel || "", wide: num(v.width) ? v.width : 4, p: ring(v.p) })).filter((v) => v.p.length > 1).sort((a, b) => a.wide - b.wide);
  const Y = own.flat().map((q) => q[1]), X = own.flat().map((q) => q[0]);
  return { top: min(...Y), wide: max(...X) - min(...X), mid: (max(...X) + min(...X)) / 2, at: said && kmBetween(said, home) < 2 ? said : home, own, whole, houses, trees, roads, plot: plot.length > 2 ? plot : null };
}

/** How much of the block is seen when the window is km wide: 0 to 1. */
export const seenAt = (km, [far, near] = SEEN) => { const t = max(0, min(1, (far - km) / (far - near))); return t * t * (3 - 2 * t); };

const part = (c) => (/^#(..)(..)(..)$/.exec(c)?.slice(1).map((h) => parseInt(h, 16)) || (String(c).match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number));
const mix = (a, b, t) => { const q = part(b); return `rgb(${part(a).map((v, i) => Math.round(v + (q[i] - v) * t)).join(",")})`; };
/** C: the colours of the map. own: the colour of what is on in the theme. Over the satellite picture the roofs are their own light. */
export function blockColours(C, own, night = 0) {
  const P = C.photo, base = P ? mix("#c9c4ba", "#667085", night) : C.land, dark = P ? "#0b1118" : C.text, at = (t) => mix(base, dark, t);
  return { lane: P ? mix("#8d8f92", "#85745c", night) : at(0.26), laneEdge: P ? "rgba(11,17,24,.45)" : at(0.4), main: P ? mix("#d9c79a", "#c08d4f", night) : at(0.4), soft: P ? at(0) : at(0.1), softLine: P ? "rgba(11,17,24,.6)" : at(0.3), sun: P ? at(0) : at(0.2), lee: P ? at(0.22) : at(0.32), line: P ? "rgba(11,17,24,.75)" : at(0.55), road: P ? mix("#8d8f92", "#565b66", night) : at(C.day ? 0.13 : 0.12), edge: P ? "rgba(11,17,24,.45)" : at(0.26), tree: mix(base, "#3f7d46", P ? 0.72 : 0.42), plot: mix(base, "#5f9a55", P ? 0.6 : 0.24), own, ownLine: C.text };
}

/** Draws the block. C.sharp: how much of an aerial photo is under it, 0 to 1. The photo has the houses and the trees itself, so of the block the plot and the home are left. view, w, h: as the rest of the map. wide: the window in pixels, of which w is a little more. */
export function drawBlock(ctx, B, view, w, h, dpr, C, wide = w) {
  const metre = view.s / (kmAcross(B.at.y) * 1000), shown = seenAt(wide / 1000 / metre), sharp = C.sharp || 0, seen = shown * (1 - sharp); if (shown <= 0.01) return false;
  const x0 = (B.at.x - view.x) * view.s + w / 2, y0 = (B.at.y - view.y) * view.s + h / 2, far = hypot(w, h), ring = (p, closed = true) => { p.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x, y)); if (closed) ctx.closePath(); };
  const shape = (list, fill, line, px = 1) => { ctx.beginPath(); for (const p of list) ring(p); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (line) { ctx.strokeStyle = line; ctx.lineWidth = px / metre; ctx.stroke(); } };
  ctx.save(); ctx.setTransform(metre * dpr, 0, 0, metre * dpr, x0 * dpr, y0 * dpr); ctx.globalAlpha = seen; ctx.lineJoin = "round"; ctx.lineCap = "round"; const near = ([x, y]) => abs(x0 + x * metre - w / 2) < far && abs(y0 + y * metre - h / 2) < far;
  if (B.plot) { ctx.globalAlpha = seen * (C.photo ? 0.45 : 1); shape([B.plot], C.plot); ctx.globalAlpha = seen; }
  for (const [colour, more] of [[C.edge, 1.6], [C.road, 0]]) for (const v of B.roads) { ctx.beginPath(); ring(v.p, false); ctx.strokeStyle = colour; ctx.lineWidth = max(v.wide, 1.5 / metre) + more / metre; ctx.stroke(); }
  if (B.plot) { ctx.globalAlpha = shown; shape([B.plot], null, sharp > 0.5 ? C.ownLine : C.line, 1.2); ctx.globalAlpha = seen; }
  ctx.fillStyle = C.tree; ctx.globalAlpha = seen * 0.8; ctx.beginPath(); for (const [x, y, r] of B.trees) if (near([x, y])) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * PI); } ctx.fill(); ctx.globalAlpha = seen;
  const all = B.houses.filter((q) => near(q.p[0])); ctx.save(); ctx.translate(1.6, 1.9); ctx.globalAlpha = seen * 0.28; ctx.fillStyle = "#000"; ctx.beginPath(); for (const q of [...all.map((v) => v.p), ...B.whole, ...B.own]) ring(q); ctx.fill("nonzero"); ctx.restore();
  for (const { p, roof } of all) {
    shape([p], C.sun); if (!roof) { shape([p], null, C.line); continue; }
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a = mid(p[3], p[0]), b = mid(p[1], p[2]), low = p[0][1] + p[1][1] > p[2][1] + p[3][1] ? [p[0], p[1], b, a] : [p[3], p[2], b, a];   // the light comes from the top of the map, as on every printed one: the lower half of the roof lies in its own shade
    shape([low], C.lee); shape([p], null, C.line); ctx.beginPath(); ring([a, b], false); ctx.stroke();
  }
  if (B.whole.length) shape(B.whole, C.sun, C.line);
  ctx.globalAlpha = shown; ctx.beginPath(); for (const p of B.own) ring(p); ctx.strokeStyle = C.ownLine; ctx.lineWidth = 0.5 + 3 / metre; ctx.stroke(); ctx.strokeStyle = C.own; ctx.lineWidth = 0.5; ctx.stroke(); ctx.globalAlpha = shown * (1 - 0.7 * sharp); ctx.fillStyle = C.own; for (const p of B.own) { ctx.beginPath(); ring(p); ctx.fill(); }
  ctx.restore(); return true;
}

/** Where the mark of the home stands, [x, y] in pixels: at its place, and close up over the roof, so that it does not cover the house. x, y: its place. */
export function pinAt(B, view, w, h, x, y) {
  const metre = view.s / (kmAcross(B.at.y) * 1000), t = max(0, min(1, (B.wide * metre - 24) / 24)), bx = (B.at.x - view.x) * view.s + w / 2 + B.mid * metre, by = (B.at.y - view.y) * view.s + h / 2 + B.top * metre - 30;
  return [x + (bx - x) * t, y + (by - y) * t];
}

/** The names of the streets that have room, along them: [{ name, x, y, turn, box }] in pixels. measure(name): its width. free: rectangles nothing may lie in. */
export function streetNames(B, view, w, h, measure, free = []) {
  const metre = view.s / (kmAcross(B.at.y) * 1000); if (seenAt(w / 1000 / metre) < 0.9) return [];
  const x0 = (B.at.x - view.x) * view.s + w / 2, y0 = (B.at.y - view.y) * view.s + h / 2, taken = [...free], best = new Map();
  for (const v of B.roads) if (v.name && v.wide >= STREET) for (let i = 1; i < v.p.length; i++) {
    const [a, b] = [v.p[i - 1], v.p[i]].map(([x, y]) => [x0 + x * metre, y0 + y * metre]), long = hypot(b[0] - a[0], b[1] - a[1]), need = measure(v.name); if (long < need * 0.8) continue;
    for (const t of [0.5, 0.25, 0.75]) {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; let turn = Math.atan2(b[1] - a[1], b[0] - a[0]); if (turn > PI / 2) turn -= PI; else if (turn <= -PI / 2) turn += PI;
      const c = abs(cos(turn)) * need / 2 + abs(sin(turn)) * 9 + 3, s = abs(sin(turn)) * need / 2 + abs(cos(turn)) * 9 + 3, box = [x - c, y - s, x + c, y + s]; if (box[0] < 4 || box[1] < 4 || box[2] > w - 4 || box[3] > h - 4) continue;
      const list = best.get(v.name) || []; list.push({ name: v.name, x, y, turn, box, long }); best.set(v.name, list);
    }
  }
  return [...best.values()].map((l) => l.sort((a, b) => b.long - a.long)).sort((a, b) => b[0].long - a[0].long).flatMap((l) => { const q = l.find(({ box: r }) => !taken.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])); if (q) taken.push(q.box); return q ? [q] : []; });
}
export function drawStreetNames(ctx, names, C, dpr, font) {
  for (const n of names) { ctx.setTransform(dpr, 0, 0, dpr, n.x * dpr, n.y * dpr); ctx.rotate(n.turn); ctx.font = font; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.lineWidth = 4; ctx.strokeStyle = C.halo; ctx.fillStyle = C.text; ctx.strokeText(n.name, 0, 0); ctx.fillText(n.name, 0, 0); }
}
