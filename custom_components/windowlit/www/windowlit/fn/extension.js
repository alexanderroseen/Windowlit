/* Try an extension on the house, for now a deck, without changing the house (UTB-1). Fetched when somebody opens it.

   - A proposal is a layer of its own: one group in the scene that only this file builds and releases. The home (k._data) and the drawing are
     only read, so with the proposal off everything is as before.
   - The model: { id, nameLabel, house, parts: [{ type: "deck", x, z, angle, width, depth, height, rail: { height, sides }, stairs: { side, pos, width } | null }] }
     in metres and degrees. x, z = the middle of the edge towards the house, angle = the direction away from the house (0 = +x, 90 = +z), height =
     above the ground at x, z. Left and right are as seen when looking at the house. A list of parts, so that an L-shape or a roof needs no new format.
   - Where it can start: at an outer door on the ground floor (the wall and the free space beside it are measured with rays), or two corners on the ground.
   - Saved proposals are kept beside the home, see "saved proposals". Nothing here writes to a key that belongs to the home. */
import { esc, number, release, styleEl, textSign, THREE } from "../overview.js";
import { groundAt, within } from "./ground-height.js";
import { hhmm, loadLanguage, t } from "./lang.js";
import { obstacle } from "./rays.js";
import { ask } from "./style.js";
import { compassPoint, sunGeo, sunMode } from "./sun.js";
import { drawFloor, sunOnTheFloor } from "./sun-in.js";
import { button } from "./ui/ui.js";

const CSS = `
  .sgext,.sgext>.body{display:flex;flex-direction:column;gap:12px;overflow-wrap:anywhere}
  .sgext{padding-top:4px}
  .sgext p{margin:0}
  .sgext [hidden]{display:none}
  .sgext .dim{color:var(--sg-text-2)}
  .sgext :is(.warn,.say):empty{display:none}
  .sgext .warn{padding:8px 12px;border:2px solid var(--sg-fara-kant);border-radius:var(--sg-r);background:var(--sg-fara-yta);color:var(--sg-fara-text);font-weight:600}
  .sgext .sum b{font-size:var(--sg-fs-xl,1.5em)}
  .sgext-row{display:flex;flex-wrap:wrap;gap:8px}
  .sgext-row .sg-knapp{flex:1 1 auto}
  .sgext-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr));gap:8px}
  .sgext .sg-segval{align-self:flex-start}
  .sgext .sg-segval>button{min-height:44px;min-width:88px;justify-content:center;font:inherit;cursor:pointer;border-radius:var(--sg-r)}
  .sgext fieldset{margin:8px 0 0;padding:0;border:0;min-width:0;display:flex;flex-direction:column;gap:8px}
  .sgext legend{padding:0;margin-bottom:6px;font-weight:600;color:var(--sg-text-2)}
  .sgext-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
  .sgext-line>label{flex:1 1 10em;min-width:0}
  .sgext-num{display:flex;align-items:center;gap:6px}
  .sgext-num button{width:44px;height:44px;padding:0;font-size:var(--sg-fs-l)}
  .sgext input[type=text]{box-sizing:border-box;min-height:44px;max-width:100%;font:inherit;font-size:var(--sg-fs);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);padding:0 8px}
  .sgext .sgext-num input{width:4.6em;text-align:end}
  .sgext .sgext-name{flex:1 1 12em;min-width:0}
  .sgext input[aria-invalid=true]{border-color:var(--sg-fara-kant);box-shadow:0 0 0 2px var(--sg-fara-kant)}
  .sgext input[type=range]{flex:1 1 12em;min-height:44px;margin:0;accent-color:var(--sg-aktiv)}
  .sgext-ticks{display:flex;flex-wrap:wrap;gap:0 16px}
  .sgext-ticks label{display:flex;align-items:center;gap:8px;min-height:44px;cursor:pointer}
  .sgext-ticks input{width:24px;height:24px;margin:0;accent-color:var(--sg-aktiv)}
  .sgext ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
  .sgext li{display:flex;flex-direction:column;gap:6px}
`;

const SIDES = [["front", "Front"], ["left", "Left"], ["right", "Right"], ["house", "Towards the house"]];
const LIMIT = { width: [0.5, 20, 0.1], depth: [0.5, 12, 0.1], height: [0.05, 2.5, 0.05], railHeight: [0.5, 1.8, 0.05], stairWidth: [0.6, 5, 0.1] };
const RISE = 0.18, TREAD = 0.28, WOOD = 0xa9835a, FRAME = 0x7d5d3e, WHITE = 0xefede6, SAND = 0xefe4d0;
const DAYS = [["", "The time now"], ["now", "Today"], ["3-20", "Spring equinox"], ["6-21", "Midsummer"], ["9-22", "Autumn equinox"], ["12-21", "Winter solstice"]];
const SEASON_DAYS = [["", "The time now"], ["now", "The season in the picture"]];   // a chosen season decides the date of the sun in the whole card
const num = (v) => number(v, 2).replace("−", "-").replace(/([.,]\d*?)0+$/, "$1").replace(/[.,]$/, "");   // 5.2 and not 5.20
const round = (v) => Math.round(v * 100) / 100, clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));

// ---------- the model ----------
/** n = away from the house, u = to the right when looking at the house */
export const axesOf = (q) => { const a = q.angle * Math.PI / 180, nx = Math.cos(a), nz = Math.sin(a); return { nx, nz, ux: nz, uz: -nx }; };
/** the point u metres to the right and v metres out, in the coordinates of the house */
export const pointAt = (q, u, v) => { const a = axesOf(q); return [q.x + u * a.ux + v * a.nx, q.z + u * a.uz + v * a.nz]; };
const deckAt = (x, z, angle, width, depth, height) => ({
  type: "deck", x: round(x), z: round(z), angle: round(((angle % 360) + 360) % 360), width: round(width), depth: round(depth), height: clamp(round(height), LIMIT.height),
  rail: { height: 0.9, sides: ["front", "left", "right"] }, stairs: { side: "front", pos: 0.5, width: clamp(round(Math.min(1.2, width)), LIMIT.stairWidth) },
});
/** the number of steps up, counted from the ground to the deck */
export const risers = (q) => Math.max(1, Math.ceil(q.height / RISE - 1e-6));
const sideLength = (q, side) => (side === "left" || side === "right" ? q.depth : q.width);
/** where the stairs are along their side: [from, to] in metres from the left end (front, house) or from the house (left, right) */
export function stairSpan(q) {
  const s = q.stairs; if (!s) return null;
  const L = sideLength(q, s.side), w = Math.min(s.width, L), a = (L - w) * s.pos; return [a, a + w];
}
/** the pieces of the railing along a side, with a gap for the stairs: [[from, to], …] */
function railParts(q, s) {
  const L = sideLength(q, s), gap = q.stairs && q.stairs.side === s && stairSpan(q);
  return (gap ? [[0, gap[0]], [gap[1], L]] : [[0, L]]).filter(([a, b]) => b - a >= 0.12);
}
/** { area (without the stairs), rail (metres), steps } */
export const measure = (q) => ({ area: round(q.width * q.depth), rail: round(q.rail.sides.reduce((m, s) => m + railParts(q, s).reduce((n, [a, b]) => n + b - a, 0), 0)), steps: q.stairs ? risers(q) : 0 });

// ---------- saved proposals ----------
// { v: 1, list: [proposal], gone: [the last removed, newest first] }: the key and the format of the older card, so that what was saved there is here too.
// house = "#" + the id of the home, since the place only fits that home ("#" keeps an id like "hem" from being read as an old Swedish field value).
// The key is a part of sg_utkast, the drafts in Plan: never in the twin file of the home, and the drafts themselves are not touched.
export const STORE = "sg_utkast" + "__forslag";
export const MAX = 20, NAME = 40, GONE = 5;
export const houseOf = () => { try { const id = localStorage.sg_hus_id || ""; return "#" + (/^[a-z0-9]{1,12}$/.test(id) ? id : ""); } catch { return "#"; } };
const tidyName = (s) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, NAME);
/** a proposal with every type checked, or null. What is not understood is not shown, but it stays in the store. */
export function normProposal(p) {
  if (!p || typeof p !== "object" || !/^[a-z0-9]{1,24}$/.test(p.id) || !Array.isArray(p.parts) || !p.parts.length) return null;
  const parts = p.parts.map((q) => {
    if (!q || q.type !== "deck" || ![q.x, q.z, q.angle, q.width, q.depth, q.height].every(Number.isFinite) || Math.abs(q.x) > 1000 || Math.abs(q.z) > 1000) return null;
    const L = (v, key, or) => clamp(round(Number.isFinite(v) ? v : or), LIMIT[key]), rail = q.rail || {}, sides = Array.isArray(rail.sides) ? rail.sides : [], st = q.stairs;
    return { type: "deck", x: round(q.x), z: round(q.z), angle: round(q.angle), width: L(q.width, "width"), depth: L(q.depth, "depth"), height: L(q.height, "height"),
      rail: { height: L(rail.height, "railHeight", 0.9), sides: SIDES.map((x) => x[0]).filter((x) => sides.includes(x)) },
      stairs: st && SIDES.some((x) => x[0] === st.side) ? { side: st.side, pos: clamp(Number.isFinite(st.pos) ? st.pos : 0.5, [0, 1]), width: L(st.width, "stairWidth", 1.2) } : null };
  });
  return parts.every(Boolean) ? { id: p.id, nameLabel: tidyName(p.nameLabel), house: typeof p.house === "string" ? p.house : "#", parts } : null;
}
const same = (p) => JSON.stringify(normProposal(p)), rowsOf = (v, key) => (v && Array.isArray(v[key]) ? v[key] : []);
const mine = (L, house) => L.map(normProposal).filter((p) => p && p.house === house);
const both = (v, house) => ({ list: mine(rowsOf(v, "list"), house), gone: mine(rowsOf(v, "gone"), house) });
const newId = () => "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** { list, gone } for one home */
export const readProposals = async (k, house = houseOf()) => both(await k._readOut(STORE), house);
// Every change reads the store again and changes only its own row, so other homes, other screens and newer formats are left as they are.
async function edit(k, house, change) {
  return both(await k._others(STORE, (d) => { const list = rowsOf(d, "list").slice(), gone = rowsOf(d, "gone").slice(); change(list, gone); return { write: { ...d, v: 1, list, gone } }; }), house);
}
/** Saves p. base = what it looked like when it was read (null = never saved). Changed on another screen since then: both are kept, p under a new id. */
export async function saveProposal(k, p, base) {
  let row = normProposal(p), copy = false; if (!row) throw new Error("not a proposal");
  const S = await edit(k, row.house, (L) => {
    const i = L.findIndex((x) => x && x.id === row.id), now = i < 0 ? null : same(L[i]); copy = i >= 0 && now !== base && now !== same(row);
    if ((i < 0 || copy) && mine(L, row.house).length >= MAX) throw Object.assign(new Error("full"), { full: true });
    if (copy) row = { ...row, id: newId() };
    if (i < 0 || copy) L.push(row); else L[i] = row;
  });
  return { ...S, row, copy };
}
/** Takes away one saved proposal. The last ones removed stay in the store, so that it can be undone after a reload too. */
export const removeProposal = (k, id, house = houseOf()) => edit(k, house, (L, G) => {
  const i = L.findIndex((x) => x && x.id === id && normProposal(x)?.house === house); if (i < 0) return;
  G.unshift(...L.splice(i, 1)); let n = 0;
  for (let j = 0; j < G.length; j++) if (normProposal(G[j])?.house === house && ++n > GONE) G.splice(j--, 1);
});
export const restoreProposal = (k, id, house = houseOf()) => edit(k, house, (L, G) => {
  const i = G.findIndex((x) => x && x.id === id); if (i < 0) return;
  const [x] = G.splice(i, 1); if (!L.some((y) => y && y.id === id)) L.push(x);
});

// ---------- the home, only read ----------
/** A flat in the middle of a building has no ground of its own in the model: there is nothing to stand a deck on. */
export const hasGround = (k) => { const m = k._data.mark; return !(k._isLgh() && (!m || m.visible === false)); };
const groundOf = (k, q) => groundAt(k._data, q.x, q.z);
const floorY = (r) => r.y || 0;
const innerRooms = (k) => (k._data.room || []).filter((r) => r.box && !r.outdoor && r.type !== "balcony" && !(r.storey > 0) && floorY(r) < 1);
const cornersOf = (r) => (Array.isArray(r.poly) && r.poly.length > 2 && Array.isArray(r.poly[0]) ? r.poly : [[r.box[0], r.box[1]], [r.box[2], r.box[1]], [r.box[2], r.box[3]], [r.box[0], r.box[3]]]);
/** the nearest point on the outline of a room: { d, x, z, dx, dz } with the direction of that edge */
function nearestEdge(r, x, z) {
  const P = cornersOf(r); let best = null;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], ex = P[i][0] - ax, ez = P[i][1] - az, L = Math.hypot(ex, ez); if (L < 1e-6) continue;
    const s = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (L * L))), px = ax + s * ex, pz = az + s * ez, d = Math.hypot(px - x, pz - z);
    if (!best || d < best.d) best = { d, x: px, z: pz, dx: ex / L, dz: ez / L };
  }
  return best;
}
const roomNear = (k, x, z, m) => innerRooms(k).find((r) => {   // the outline and not the box: the corner of an L-shaped home is outside
  if (x < r.box[0] - m || x > r.box[2] + m || z < r.box[1] - m || z > r.box[3] + m) return false;
  return within(x, z, cornersOf(r)) || (m > 0 && (nearestEdge(r, x, z) || { d: Infinity }).d < m);
});
/** true when some part of the deck is inside the house */
export function goesIn(k, q) {
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const [x, z] = pointAt(q, (i / 8 - 0.5) * (q.width - 0.1), 0.15 + (j / 8) * Math.max(0, q.depth - 0.2)); if (roomNear(k, x, z, 0.1)) return true; }
  return false;
}
/** the lowest and the highest ground under the deck, in metres from the ground at its edge: [0, 0] on flat ground */
export function slopeUnder(k, q) {
  const g = groundOf(k, q); let low = 0, high = 0;
  for (const u of [-0.5, 0, 0.5]) for (const v of [0, 0.5, 1]) { const d = groundAt(k._data, ...pointAt(q, u * q.width, v * q.depth)) - g; low = Math.min(low, d); high = Math.max(high, d); }
  return [low, high];
}
const ray = new THREE.Ray(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), H = new THREE.Vector3();
function hit(k, x, y, z, dx, dz, max) {   // metres to the nearest wall or thing, at most max
  ray.origin.set(x, y, z); ray.direction.set(dx, 0, dz); let best = max;
  for (const o of obstacle(k)) {
    if (!ray.intersectsBox(o.box)) continue;
    for (let j = 0, T = o.tri; j < T.length; j += 9) if (ray.intersectTriangle(A.fromArray(T, j), B.fromArray(T, j + 3), C.fromArray(T, j + 6), false, H)) best = Math.min(best, H.distanceTo(ray.origin));
  }
  return best;
}
/** The doors of the ground floor that lead out: { n, x, z, angle, width, room }. A door between two rooms has a room on both sides, one upstairs has no
 *  floor to stand on. The direction comes from the largest surface, so a slanting wall and a door that stands open work too. */
export function outerDoors(k) {
  const out = [];
  for (const o of k._data.object || []) {
    if (!/^(ytterdorr$|dorr_|altandorr_)/.test(o.n) || !o.d) continue;
    const P = o.d.flatMap((d) => d.i.map((i) => [d.p[i * 3] / 100, d.p[i * 3 + 1] / 100, d.p[i * 3 + 2] / 100])), by = {}; if (!P.length) continue;
    for (let i = 0; i < P.length; i += 3) {
      A.set(...P[i]); B.set(...P[i + 1]).sub(A); C.set(...P[i + 2]).sub(A); B.cross(C); const s = Math.hypot(B.x, B.z); if (s < 1e-6 || Math.abs(B.y) > s) continue;
      const g = Math.round(((Math.atan2(B.z, B.x) * 180 / Math.PI) % 180 + 180) % 180) % 180; by[g] = (by[g] || 0) + s;
    }
    let angle = Number(Object.keys(by).sort((a, b) => by[b] - by[a])[0]); if (!Number.isFinite(angle)) continue;
    let { ux, uz, nx, nz } = axesOf({ angle });
    const U = P.map((p) => p[0] * ux + p[2] * uz), N = P.map((p) => p[0] * nx + p[2] * nz), mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
    const u = mid(U), n = mid(N), width = Math.max(...U) - Math.min(...U), x = u * ux + n * nx, z = u * uz + n * nz;
    const plus = roomNear(k, x + nx * 0.6, z + nz * 0.6, 0), minus = roomNear(k, x - nx * 0.6, z - nz * 0.6, 0); if (!plus === !minus) continue;
    const room = plus || minus, y = P.map((p) => p[1] - floorY(room)); if (width < 0.6 || Math.min(...y) > 0.25 || Math.min(...y) < -1 || Math.max(...y) < 1.7) continue;
    if (plus) { angle += 180; nx = -nx; nz = -nz; }
    if (!out.some((d) => Math.hypot(d.x - x, d.z - z) < 0.4)) out.push({ n: o.n, x, z, angle, width, room });   // the two halves of a double door are one
  }
  return out;
}
/** The outer wall nearest to a point outside, as a place for a deck. Works for a home without a single door or window. */
export function nearestWall(k, x, z) {
  let best = null; for (const r of innerRooms(k)) { const e = nearestEdge(r, x, z); if (e && (!best || e.d < best.d)) best = { ...e, room: r }; }
  if (!best) return null;
  let nx = -best.dz, nz = best.dx; if ((x - best.x) * nx + (z - best.z) * nz < 0) { nx = -nx; nz = -nz; }
  return { x: best.x, z: best.z, angle: Math.atan2(nz, nx) * 180 / Math.PI, width: 0, room: best.room };
}
function wallFace(k, o) {   // how far out from the middle of the opening the outside of the wall is
  const { nx, nz, ux, uz } = axesOf(o), y = floorY(o.room) + 1.2; let v = Infinity;
  for (const s of [-1, 1]) for (const e of [0.2, 0.35]) { const u = s * (o.width / 2 + e), d = 1 - hit(k, o.x + u * ux + nx, y, o.z + u * uz + nz, -nx, -nz, 9); if (d > -0.15 && d < 0.6) v = Math.min(v, d); }
  return v === Infinity ? 0.15 : v;
}
/** a deck by an outer door, as wide as there is room for between what stands beside the door, at most 4 metres, just below the floor inside */
export function deckByDoor(k, o) {
  const { nx, nz, ux, uz } = axesOf(o), v = wallFace(k, o) + 0.01, x = o.x + nx * v, z = o.z + nz * v, g = groundAt(k._data, x, z), W = 4, D = 3;
  const free = (s) => Math.min(...[0.15, 0.8, 1.6, D - 0.1].map((d) => hit(k, x + nx * d, g + 0.75, z + nz * d, ux * s, uz * s, W)));
  const R = free(1), L = free(-1), w = Math.max(1, Math.floor(Math.min(W, L + R) * 10) / 10), c = L < w / 2 ? w / 2 - L : R < w / 2 ? R - w / 2 : 0;
  return deckAt(x + ux * c, z + uz * c, o.angle, w, D, floorY(o.room) - 0.03 - g);
}
/** a deck between two corners on the ground. It follows the nearest outer wall and closes a small gap to it. */
export function deckByCorners(k, a, b) {
  const near = nearestWall(k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), angle = near ? near.angle : 90, { nx, nz, ux, uz } = axesOf({ angle });
  const U = [a, b].map((p) => p[0] * ux + p[1] * uz), N = [a, b].map((p) => p[0] * nx + p[1] * nz), n1 = Math.max(...N), u0 = Math.min(...U), u1 = Math.max(...U); let n0 = Math.min(...N);
  if (near) { const f = near.x * nx + near.z * nz + wallFace(k, near) + 0.01; if (Math.abs(n0 - f) < 0.6) n0 = f; }
  const w = Math.round((u1 - u0) * 10) / 10, d = Math.round((n1 - n0) * 10) / 10, u = (u0 + u1) / 2; if (w < LIMIT.width[0] || d < LIMIT.depth[0]) return null;
  const x = u * ux + n0 * nx, z = u * uz + n0 * nz;
  return deckAt(x, z, angle, clamp(w, LIMIT.width), clamp(d, LIMIT.depth), (near ? floorY(near.room) : 0) - 0.03 - groundAt(k._data, x, z));
}

/** The card with the deck as its only room, for the functions that work out the sun on a floor. What reaches out over the deck, a balcony or a floor above, shades it. */
export function deckAsRoom(k, q) {
  const y = groundOf(k, q) + q.height, poly = [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]].map(([u, v]) => pointAt(q, u * q.width, v * q.depth)), X = poly.map((c) => c[0]), Z = poly.map((c) => c[1]);
  const above = (k._data.room || []).filter((r) => r.box && floorY(r) > y + 1).map((r) => ({ ...r, outdoor: true }));
  return Object.create(k, { _isLgh: { value: () => false }, _room: { value: [{ id: "extension", box: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], poly, y }, ...above] } });
}

// ---------- 3D ----------
class Boxes {   // many boxes in one mesh: three draw calls for the whole deck
  constructor() { this.p = []; this.n = []; this.i = []; }
  add(x0, x1, y0, y1, z0, z1) {
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4 || z1 - z0 < 1e-4) return;
    const c = [[x0, x1], [y0, y1], [z0, z1]];
    for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
      const b = (a + 1) % 3, d = (a + 2) % 3, o = this.p.length / 3;
      for (const [i, j] of s ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]) { const v = [0, 0, 0], m = [0, 0, 0]; v[a] = c[a][s]; v[b] = c[b][i]; v[d] = c[d][j]; m[a] = s ? 1 : -1; this.p.push(...v); this.n.push(...m); }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  mesh(color, shadow) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85 })); m.castShadow = m.receiveShadow = !!shadow; return m;
  }
}
/** The deck as a group, placed on the ground (y = 0 in the group is the ground at its edge). drop: how far below that its posts go, on a slope. */
export function buildDeck(q, ground, shadow, drop = 0) {
  const g = new THREE.Group(), wood = new Boxes(), frame = new Boxes(), rail = new Boxes(), w = q.width, d = q.depth, h = q.height, X = w / 2, T = 0.028, foot = Math.min(0, drop);
  // a box beside a side: a0–a1 along it (from its left end or the house), o0–o1 outwards from its edge
  const at = (b, side, a0, a1, y0, y1, o0, o1) => (side === "front" ? b.add(a0 - X, a1 - X, y0, y1, d + o0, d + o1) : side === "house" ? b.add(a0 - X, a1 - X, y0, y1, -o1, -o0) : side === "left" ? b.add(-X - o1, -X - o0, y0, y1, a0, a1) : b.add(X + o0, X + o1, y0, y1, a0, a1));
  const n = Math.max(1, Math.round(d / 0.15)), bw = d / n;
  for (let i = 0; i < n; i++) wood.add(-X, X, Math.max(0, h - T), h, i * bw + (i ? 0.004 : 0), (i + 1) * bw - 0.004);
  const low = Math.max(0, h - T - 0.17);
  frame.add(-X + 0.01, X - 0.01, Math.max(0, h - T - 0.04), h - T - 0.002, 0.01, d - 0.01);   // dark under the gaps between the boards
  for (const s of ["front", "left", "right", "house"]) {
    const L = sideLength(q, s), m = Math.max(1, Math.ceil(L / 1.8)); at(frame, s, 0.01, L - 0.01, low, h - T, -0.05, -0.012);
    if (low > foot) for (let i = 0; i <= m; i++) { const a = 0.06 + (i / m) * (L - 0.22); at(frame, s, a, a + 0.1, foot, low, -0.17, -0.07); }
  }
  const sp = stairSpan(q), hr = q.rail.height;
  for (const s of q.rail.sides) {
    for (const [a, b] of railParts(q, s)) {
      const m = Math.max(1, Math.ceil((b - a) / 1.6)), P = (i) => a + 0.045 + (i / m) * (b - a - 0.09);
      for (let i = 0; i <= m; i++) at(rail, s, P(i) - 0.045, P(i) + 0.045, h, h + hr, -0.09, 0);
      at(rail, s, a, b, h + hr, h + hr + 0.04, -0.105, 0.015); at(rail, s, a + 0.09, b - 0.09, h + 0.07, h + 0.13, -0.065, -0.025);
      for (let i = 0; i < m; i++) { const p0 = P(i) + 0.045, len = P(i + 1) - 0.045 - p0, c = Math.max(1, Math.ceil(len / 0.13)); for (let j = 1; j < c; j++) at(rail, s, p0 + (j / c) * len - 0.02, p0 + (j / c) * len + 0.02, h + 0.13, h + hr, -0.065, -0.025); }
    }
  }
  if (sp) for (let i = 1, r = risers(q); i < r; i++) { const y = h * (r - i) / r; at(frame, q.stairs.side, sp[0] + 0.02, sp[1] - 0.02, foot, y - T, (i - 1) * TREAD, i * TREAD - 0.02); at(wood, q.stairs.side, sp[0], sp[1], Math.max(0, y - T), y, (i - 1) * TREAD, i * TREAD); }
  for (const [b, color] of [[wood, WOOD], [frame, FRAME], [rail, WHITE]]) if (b.p.length) g.add(b.mesh(color, shadow));
  const a = axesOf(q); g.position.set(q.x, ground, q.z); g.rotation.y = Math.atan2(a.nx, a.nz); g.name = "extension"; return g;
}
/** Lines with the width and the depth beside the deck, and the area over it. In the group of the deck, so they follow it. */
function addSizes(g, q) {
  const X = q.width / 2, st = q.stairs && risers(q) > 1 ? (risers(q) - 1) * TREAD : 0, v = q.depth + 0.4 + (st && q.stairs.side === "front" ? st : 0), u = X + 0.4 + (st && q.stairs.side === "right" ? st : 0), y = 0.06, e = 0.15;
  const lines = [[-X, v, X, v], [-X, v - e, -X, v + e], [X, v - e, X, v + e], [u, 0, u, q.depth], [u - e, 0, u + e, 0], [u - e, q.depth, u + e, q.depth]], pos = [], col = [];
  for (const [w, c] of [[0.035, [0.06, 0.05, 0.04]], [0.014, new THREE.Color(SAND).toArray()]]) for (const [x0, z0, x1, z1] of lines) {   // a light line on a dark one: seen on grass in the sun and at night
    for (const [x, z] of [[x0 - w, z0 - w], [x0 - w, z1 + w], [x1 + w, z1 + w], [x0 - w, z0 - w], [x1 + w, z1 + w], [x1 + w, z0 - w]]) { pos.push(x, y, z); col.push(...c); }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const l = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, toneMapped: false })); l.renderOrder = 21; g.add(l);
  for (const [text, a, b, c] of [[num(q.width) + " m", 0, y, v], [num(q.depth) + " m", u, y, q.depth / 2], [num(measure(q).area) + " m²", 0, q.height + 0.3, q.depth / 2]]) {
    const s = textSign([text], { width: 300, height: 96, scale: 1.25, frame: "#efe4d0", dense: true }); s.position.set(a, b, c); s.renderOrder = 30; g.add(s);
  }
}

// ---------- the tool ----------
class ExtensionTool {
  constructor(k) {
    const last = k._extensionLast || {};   // closed and opened again without a reload: the same proposal is there
    this.k = k; this.house = houseOf(); this.p = last.house === this.house ? last.p : null; this.base = this.p ? last.base : null;
    this.shown = true; this.sizes = true; this.day = ""; this.min = 720; this.drawing = null; this.isOver = false; this.store = { list: [], gone: [] }; this.back = null; this.ground = hasGround(k);
    if (!this.ground) { this.p = null; this.base = null; }
  }
  get h() { return this.k._hassLive || this.k._hass; }
  T(s, v) { return t(this.h, s, v); }
  get q() { return this.p && this.p.parts[0]; }

  async open(from) {
    const k = this.k, v = { id: "extension", title: "Try an extension", draw: (el) => this.mount(el), close: () => this.end(), unsaved: () => !this.quiet && this.dirty(), saveFn: async () => { if (!(await this.save())) throw new Error("not saved"); } };
    if (!(await (from ? k._sheet.openUpOver(from, v) : k._sheet.openUp(v))) || this.isOver) return;
    if (k._sheet.v) k._sheet.v.saveFn = v.saveFn;   // the panel clears it when it opens, and then its question about unsaved changes has no Save
    this.isOpen = true; this.toTop(); if (!this.ground) return;
    this.data = k._data; if (k._displayMode === 1 && !k._isLgh()) { k.show("utomhus"); this.viewNr = k._displayModeNr; }   // the roof on: the deck is outside
    this.watch = setInterval(() => {   // another home: close. The scene is built again when the quality changes: draw again
      if (k._data !== this.data) { this.quiet = true; k._sheet.close({ silent: true }); } else if (k._scen && this.p && this.shown && this.scene !== k._scen) this.draw();
    }, 1500);
    this.onKey = (e) => { if (e.key === "Escape" && this.drawing) { e.preventDefault(); e.stopPropagation(); this.stopDrawing(); } }; window.addEventListener("keydown", this.onKey, true);
    this.draw(); if (this.q) this.look();
    try { this.store = await readProposals(k, this.house); if (!this.isOver) this.drawSaved(); } catch (e) { k._error("the saved proposals", e); if (!this.isOver) this.say("Could not read the saved proposals."); }
  }
  end() {   // the sheet is closed, whatever closed it: the picture is the house again
    if (this.isOver) return; this.isOver = true; const k = this.k;
    clearInterval(this.watch); clearTimeout(this.sunT); if (this.onKey) window.removeEventListener("keydown", this.onKey, true); this.unhook(); this.clear();
    if (this.ground) k._extensionLast = { p: this.p, base: this.base, house: this.house };
    if (this.day) this.sunTo(this.time0);
    if (this.viewNr != null && k._displayModeNr === this.viewNr) k.show("inomhus");
    if (k._extension === this) k._extension = null; k._drawNow();
  }
  clear() { release(this.group); this.group = null; release(this.dot); this.dot = null; (this.sunny || []).forEach(release); this.sunny = null; }
  draw() {
    const k = this.k, q = this.q; this.clear(); if (!k._scen || this.isOver) return; this.scene = k._scen;
    if (q && this.shown && !this.drawing) { this.group = buildDeck(q, groundOf(k, q), k._level.shadows, slopeUnder(k, q)[0]); if (this.sizes) addSizes(this.group, q); k._scen.add(this.group); }
    const f = this.drawing && this.drawing.first;
    if (f) {
      this.dot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 20), new THREE.MeshBasicMaterial({ color: SAND, depthTest: false, transparent: true, toneMapped: false }));
      this.dot.position.set(f[0], groundAt(k._data, f[0], f[1]) + 0.05, f[1]); this.dot.renderOrder = 20; k._scen.add(this.dot);
    }
    k._drawNow(); clearTimeout(this.sunT); if (q && !this.drawing) this.sunT = setTimeout(() => this.sun().catch((e) => k._error("the sun on the deck", e)), 200);
  }

  // ---------- the sun: the clock and the sun of the card, with the deck as the only "room" ----------
  sunTo(time) {
    const k = this.k, m = k._fn && k._fn.activeOnes.get("sun"), g = sunGeo(k._data, k._hass); k._sunTime = time;
    if (m && m.g) return m.tick();
    k._sunReal = !!this.day && !this.isOver && !!g; k._sunExt = k._sunReal ? sunMode(this.when(), g.lat, g.lon) : null; k._apply();
  }
  when() {
    const k = this.k, d = this.day ? new Date() : new Date(k._sunTime ?? Date.now());
    if (this.day) { if (this.day !== "now") { const [m, x] = this.day.split("-"); d.setMonth(m - 1, x); } d.setHours(0, this.min, 0, 0); }
    return k._seasonDate ? k._seasonDate(d) : d;
  }
  async sun() {
    const k = this.k, q = this.q, g = sunGeo(k._data, k._hass), el = this.el.querySelector(".sun"), nr = (this.sunNr = (this.sunNr || 0) + 1), on = () => nr === this.sunNr && !this.isOver && this.q === q; if (!g || !el) return;
    const D = this.when(), p = sunMode(D, g.lat, g.lon), wait = () => new Promise((r) => setTimeout(() => r(on()), 0)), P = deckAsRoom(k, q);
    const F = await sunOnTheFloor(P, D, g, wait); if (!F || !on()) return;
    const area = measure(q).area, at = (d) => hhmm(this.h, d), key = D.toDateString() + JSON.stringify(q), show = (x) => { el.lastElementChild.textContent = x; };
    el.firstElementChild.textContent = p.elev < 0 ? this.T("{a}: the sun is down.", { a: at(D) })
      : this.T("{a}: the sun is in the {b}, {c}° up. Sun on {d} of {e} m².", { a: at(D), b: this.T(compassPoint(p.az)), c: Math.round(p.elev), d: number(Math.min(area, F.length ? F[0].surface : 0), 1), e: number(area, 1) });
    (this.sunny || []).forEach(release); this.sunny = this.day && this.shown && !k._level.shadows ? drawFloor(P, F) : null; k._drawNow();   // yellow where the sun is, when the picture has no shadows
    if (this.sunKey === key && el.lastElementChild.textContent) return;
    this.sunKey = null; show(this.T("Calculating the day …")); const per = [];   // every half hour: does at least half the deck have sun?
    for (let m = 0; m < 1440; m += 30) {
      const x = new Date(D); x.setHours(0, m, 0, 0); const f = await sunOnTheFloor(P, x, g, wait), l = per[per.length - 1]; if (!f || !on()) return;
      if (f.length && f[0].surface >= area / 2) { if (l && +l[1] === +x) l[1] = new Date(+x + 18e5); else per.push([x, new Date(+x + 18e5)]); }
    }
    this.sunKey = key; show(per.length ? this.T("At least half the deck has sun: about {a}.", { a: per.map((x) => at(x[0]) + "–" + at(x[1])).join(", ") }) : this.T("Half the deck never has sun at the same time that day."));
  }
  look() {   // from the garden, a little from the side, with the wall behind the deck in the picture
    const q = this.q, k = this.k, { nx, nz, ux, uz } = axesOf(q), [x, z] = pointAt(q, 0, q.depth / 2), r = 7 + Math.max(q.width, q.depth) * 1.3, y = groundOf(k, q) + 0.8, goal = new THREE.Vector3(x, y, z), rc = new THREE.Raycaster();
    const seen = [];   // what may stand in front: trees and the like, not signs and lines
    k._scen.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry.attributes.position || /^(mark|ground|extension|sol|sun|sky|himmel)/.test(o.name) || o.parent === this.group) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius < 40) seen.push(o);
    });
    let best = null, least = Infinity;
    for (const g of [22, -22, 0, 45, -45]) {   // degrees to the side: the first direction where nothing hides the deck
      const c = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180), pos = new THREE.Vector3(x + (nx * c + ux * s) * r * 0.92, y + r * 0.42, z + (nz * c + uz * s) * r * 0.92); let hidden = 0;
      for (const [u, v] of [[0, 0.5], [-0.45, 0.1], [0.45, 0.1], [-0.45, 1], [0.45, 1]]) {
        const [px, pz] = pointAt(q, u * q.width, v * q.depth), to = new THREE.Vector3(px, y + 0.5, pz), d = to.distanceTo(pos); rc.set(pos, to.sub(pos).normalize()); rc.far = d - 0.3;
        if (seen.some((o) => { const h = []; THREE.Mesh.prototype.raycast.call(o, rc, h); return h.length; })) hidden++;
      }
      if (hidden < least) { least = hidden; best = pos; } if (!hidden) break;
    }
    k._fly(goal, best);
  }

  // ---------- drawing on the ground ----------
  startDrawing() {
    const k = this.k; this.drawing = { first: null };
    this.hook = k._pressHook = (e) => { this.press(this.groundUnder(e)); return true; };
    this.aim = document.createElement("div"); this.aim.className = "plsikte"; this.aim.setAttribute("aria-hidden", "true"); k._frame_el?.append(this.aim);   // the cross of Measure
    this.draw(); this.fill(); this.say("Press the ground where one corner of the deck should be."); this.focus('[data-u="middle"]');
  }
  groundUnder(e) {   // on a slope the height is not known until the place is: twice is near enough
    const k = this.k; let p = k._groundPoint(e, groundAt(k._data)); for (let i = 0; p && i < 2; i++) p = k._groundPoint(e, groundAt(k._data, p.x, p.z)); return p;
  }
  middle() { const r = this.k._canvas.getBoundingClientRect(); this.press(this.groundUnder({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); }
  press(p) {
    const D = this.drawing; if (!D) return; if (!p || roomNear(this.k, p.x, p.z, 0)) return this.say("Press the ground outside the house.");
    if (!D.first) { D.first = [p.x, p.z]; this.draw(); return this.say("Press the opposite corner."); }
    const q = deckByCorners(this.k, D.first, [p.x, p.z]); if (!q) return this.say("The area is too small. Press the opposite corner again.");
    if (this.q) { q.height = this.q.height; q.rail = this.q.rail; q.stairs = this.q.stairs; }
    this.unhook(); this.put(q);
  }
  unhook() { if (this.hook && this.k._pressHook === this.hook) this.k._pressHook = null; this.hook = null; this.drawing = null; if (this.aim) this.aim.remove(); this.aim = null; }
  stopDrawing() { this.unhook(); this.draw(); this.fill(); this.say(""); this.focus('[data-u="draw"]'); }

  put(q) {
    this.back = null; this.p = this.p || { id: newId(), nameLabel: "", house: this.house, parts: [] }; this.p.parts[0] = q; this.shown = true;
    this.draw(); this.fill(); this.say("The house with the deck."); this.focus('[data-u="after"]'); this.look();
  }
  set(key, v) {
    const q = this.q;
    if (key === "railHeight") q.rail = { ...q.rail, height: v }; else if (key === "stairWidth") q.stairs = { ...q.stairs, width: v };
    else {
      const old = q[key], was = goesIn(this.k, q); q[key] = v;
      if (key === "width" && !was && goesIn(this.k, q)) {   // something is in the way on one side: grow to the other one
        const { ux, uz } = axesOf(q), x = q.x, z = q.z, m = (v - old) / 2;
        for (const s of [1, -1]) { q.x = round(x + ux * m * s); q.z = round(z + uz * m * s); if (!goesIn(this.k, q)) break; q.x = x; q.z = z; }
      }
    }
    this.changed();
  }
  move(u, v) { const q = this.q, [x, z] = pointAt(q, u, v); q.x = round(x); q.z = round(z); this.changed(); }
  changed() { this.shown = true; this.draw(); this.update(); }

  // ---------- saved proposals ----------
  dirty() { return !!this.q && same(this.p) !== this.base; }
  freeName() { let n = this.store.list.length + 1, s; do s = this.T("Proposal {n}", { n: n++ }); while (this.store.list.some((p) => p.nameLabel === s)); return s; }
  savedName() { return this.base ? JSON.parse(this.base).nameLabel : null; }
  /** → true when it is saved */
  async save(fresh) {
    const k = this.k, p = this.p; if (!this.q) return true;
    const before = p.nameLabel, name = tidyName(before) || this.freeName(), row = { ...p, nameLabel: name, ...(fresh ? { id: newId(), nameLabel: name === this.savedName() ? this.freeName() : name } : {}) };
    try {
      const S = await saveProposal(k, row, fresh ? null : this.base); this.store = S;
      if (this.p === p) { p.id = S.row.id; if (p.nameLabel === before) p.nameLabel = S.row.nameLabel; this.base = same(S.row); }
      this.drawSaved(); this.say(S.copy ? "The proposal had been changed on another screen. Your version is saved as a proposal of its own." : "{a} is saved.", { a: S.row.nameLabel }); return true;
    } catch (e) { if (!e.full) k._error("saving the proposal", e); this.say(e.full ? "At most {n} proposals can be saved. Remove one first." : "Could not save. Try again.", { n: MAX }); return false; }
  }
  async mayLeave() {   // another proposal is about to take the place of this one
    if (!this.dirty()) return true;
    const a = await ask(this.k, { title: this.T("The proposal is not saved"), text: this.T("Do you want to save first?"), standard: "stay",
      choice: [{ id: "save", text: this.T("Save"), ja: true }, { id: "drop", text: this.T("Continue without saving"), dangerous: true }, { id: "stay", text: this.T("Cancel") }] });
    return !this.isOver && (a === "drop" || (a === "save" && this.save()));
  }
  show(p) { this.p = p && JSON.parse(JSON.stringify(p)); this.base = p ? same(p) : null; this.shown = true; this.draw(); this.fill(); if (p) this.look(); }
  async openSaved(id) {
    if (!(await this.mayLeave())) return; const p = this.store.list.find((x) => x.id === id); if (!p) return;
    this.back = null; this.show(p); this.say("{a} is shown.", { a: p.nameLabel }); this.focus('[data-u="after"]');
  }
  async removeSaved(id) {
    const p = this.store.list.find((x) => x.id === id); if (!p) return;
    try { this.store = await removeProposal(this.k, id, this.house); } catch (e) { this.k._error("removing the proposal", e); return this.say("Could not save. Try again."); }
    if (this.isOver) return; this.back = null; if (this.p && this.p.id === id) this.show(null); else this.drawSaved();
    this.say("{a} is removed.", { a: p.nameLabel }); this.focus('[data-u="undo"]');
  }
  async undo() {   // the deck that was just taken from the picture, otherwise the proposal removed last
    if (this.back) { const b = this.back; this.back = null; this.p = b; this.base = null; this.shown = true; this.draw(); this.fill(); this.look(); this.say("The house with the deck."); return this.focus('[data-u="after"]'); }
    const p = this.store.gone[0]; if (!p) return;
    try { this.store = await restoreProposal(this.k, p.id, this.house); } catch (e) { this.k._error("bringing back the proposal", e); return this.say("Could not save. Try again."); }
    if (this.isOver) return; if (this.q) this.drawSaved(); else this.show(p);
    this.say("{a} is back.", { a: p.nameLabel }); this.focus(`[data-u="show"][data-id="${p.id}"]`);
  }
  drawSaved() {
    const box = this.el && this.el.querySelector(".saved"); if (!box) return; box.hidden = !!this.drawing || !this.ground;
    const { list, gone } = this.store, T = (s, v) => this.T(s, v), u = this.back ? T("the deck") : gone[0] && gone[0].nameLabel;
    const row = (p) => {
      const a = p.nameLabel, on = this.q && this.p.id === p.id;
      return `<li><span><b>${esc(a)}</b> · ${num(measure(p.parts[0]).area)} m²${on ? " · " + esc(T("shown now")) : ""}</span><div class="sgext-row">${on ? "" : button(T("Show"), { label: T("Show {a}", { a }), attr: `data-u="show" data-id="${p.id}"` })}${button(T("Remove"), { label: T("Remove {a}", { a }), attr: `data-u="delete" data-id="${p.id}"` })}</div></li>`;
    };
    box.innerHTML = `<legend>${esc(T("Saved proposals"))}</legend>${list.length ? `<ul>${list.map(row).join("")}</ul>` : `<p class="dim">${esc(T("No saved proposals yet."))}</p>`}
      ${u ? `<div class="sgext-row">${button(T("Undo: bring back {a}", { a: u }), { attr: 'data-u="undo"' })}</div>` : ""}`;
    this.saveState();
  }
  saveState() {   // the name field and the line under it
    const i = this.el.querySelector(".sgext-name"); if (!i || !this.q) return; const dirty = this.dirty(), saved = !!this.base;
    if (this.k.shadowRoot.activeElement !== i) i.value = this.p.nameLabel; i.placeholder = this.freeName();
    this.el.querySelector(".state").textContent = this.T(!saved ? "Not saved yet." : dirty ? "The changes are not saved." : "Saved."); this.el.querySelector('[data-u="savenew"]').hidden = !saved;
    this.el.querySelector('[data-u="remove"] span').textContent = this.T(saved ? "New proposal" : "Remove the deck");
  }

  // ---------- the sheet ----------
  mount(el) {
    el.innerHTML = '<div class="sgext"><p class="dim"></p><p class="say" role="status"></p><div class="body"></div><fieldset class="saved"></fieldset></div>'; this.el = el.firstElementChild;
    this.el.querySelector(".dim").textContent = this.T("A visualisation, not a planning permission drawing. The house is not changed.");
    this.el.addEventListener("click", (e) => { const b = e.target.closest("button[data-u]"); if (b) this.click(b.dataset.u, b); });
    this.el.addEventListener("change", (e) => this.change(e.target)); this.el.addEventListener("input", (e) => { if (e.target.type === "range" || e.target.dataset.field === "name") this.change(e.target); });
    this.fill();
  }
  say(s, v) { const e = this.el.querySelector(".say"), x = s ? this.T(s, v) : ""; if (e.textContent !== x) e.textContent = x; }
  focus(sel) {   // seen in the panel
    const b = this.el.querySelector(sel) || this.el.querySelector("button"); if (!b) return; b.focus({ preventScroll: true });
    const r = b.getBoundingClientRect(), v = this.k._sheet.surface?.getBoundingClientRect(); if (v && (r.bottom > Math.min(v.bottom, window.innerHeight) || r.top < v.top)) b.scrollIntoView({ block: "nearest" });
  }
  toTop() {   // another page of the tool starts at its top. On a phone the page scrolls under a heading that stays, beside the picture the panel does
    const card = this.k._card, box = this.el.parentElement, head = this.k._sheet.surface?.querySelector(".sgark-huv"); if (!card || !box || !head) return;
    if (!card.dataset.ark) { box.scrollTop = 0; return; }
    this.el.style.scrollMarginTop = `calc(var(--sg-klister,0px) + ${head.offsetHeight + 8}px)`; this.el.scrollIntoView({ block: "start" });
  }
  value(key) { const q = this.q; return key === "railHeight" ? q.rail.height : key === "stairWidth" ? (q.stairs || { width: 1.2 }).width : q[key]; }
  numberRow(key, label) {
    const n = this.T(label), id = "sgext-" + key, b = (d, s, l) => `<button type="button" class="sg-knapp sekundar" data-u="step" data-field="${key}" data-d="${d}" aria-label="${esc(this.T(l, { a: n }))}">${s}</button>`;
    return `<div class="sgext-line" data-line="${key}"><label for="${id}">${esc(n)}</label><span class="sgext-num">${b(-1, "−", "Decrease: {a}")}<input type="text" id="${id}" data-field="${key}" inputmode="decimal" autocomplete="off">${b(1, "+", "Increase: {a}")}<span>m</span></span></div>`;
  }
  select(key, label, L) { return `<div class="sgext-line" data-line="${key}"><label for="sgext-${key}">${esc(this.T(label))}</label><select id="sgext-${key}" data-field="${key}">${L.map(([v, s]) => `<option value="${v}">${esc(this.T(s))}</option>`).join("")}</select></div>`; }
  place() {   // before there is a deck: by a door, or anywhere on the ground
    const D = (this.doors = outerDoors(this.k)), rooms = D.map((o) => o.room.nameLabel || ""), seen = {};
    const door = (o, i) => {
      const r = rooms[i], many = rooms.filter((x) => x === r).length > 1; if (many) seen[r] = (seen[r] || 0) + 1;
      const a = r ? this.T("the door, {a}", { a: r + (many ? " " + seen[r] : "") }) : this.T("the door") + (many ? " " + seen[r] : "");
      return button(this.T("By {a}", { a }), { attr: `data-u="door" data-i="${i}"` });
    };
    return `<fieldset><legend>${esc(this.T("Where should the deck be?"))}</legend>${D.length ? "" : `<p>${esc(this.T("The model of this home has no outer door on the ground floor. Choose two corners on the ground instead."))}</p>`}
      <div class="sgext-row">${D.map(door).join("")}${button(this.T("Draw on the ground"), { type: D.length ? "sekundar" : "primar", attr: 'data-u="draw"' })}</div></fieldset>`;
  }
  form() {
    const T = (s) => esc(this.T(s)), sun = !!sunGeo(this.k._data, this.k._hass);
    return `<div class="sg-segval" role="group" aria-label="${T("Before and after")}"><button type="button" data-u="before">${T("Before")}</button><button type="button" data-u="after">${T("After")}</button></div><p class="warn" role="alert"></p>
      <div><p class="sum"><b></b> <span></span></p><p class="dim about"></p></div><div class="sgext-ticks"><label><input type="checkbox" data-field="sizes">${T("Show the sizes in the picture")}</label></div>
      <fieldset><legend>${T("The sun on the deck")}</legend>${sun ? `${this.select("day", "Day", this.k._season ? SEASON_DAYS : DAYS)}<div class="sgext-line" data-line="time"><label for="sgext-time">${T("Time of day")}</label><input type="range" id="sgext-time" data-field="time" min="0" max="1430" step="10"></div>
        <div class="sun" role="status"><p></p><p></p></div><p class="dim">${T("Applies in clear weather. The house casts shade in the calculation, but trees do not.")}</p>` : `<p>${T("Real sun: the home location is missing. Set it in Home Assistant.")}</p>`}</fieldset>
      <fieldset><legend>${T("Size")}</legend>${this.numberRow("width", "Width along the house")}${this.numberRow("depth", "Depth from the house")}${this.numberRow("height", "Height above the ground")}</fieldset>
      <fieldset><legend>${T("Move 10 cm")}</legend><div class="sgext-two">${[["-1,0", "To the left"], ["1,0", "To the right"], ["0,-1", "Closer to the house"], ["0,1", "Further out"]].map(([d, s]) => button(this.T(s), { small: true, attr: `data-u="move" data-d="${d}"` })).join("")}</div></fieldset>
      <fieldset><legend>${T("Railing")}</legend><div class="sgext-ticks">${SIDES.map(([s, n]) => `<label><input type="checkbox" data-field="rail" value="${s}">${T(n)}</label>`).join("")}</div>${this.numberRow("railHeight", "Railing height")}<p class="dim">${T("Left and right are as when you look at the house.")}</p></fieldset>
      <fieldset><legend>${T("Stairs")}</legend>${this.select("stairSide", "Which side", [["", "None"], ...SIDES.slice(0, 3)])}${this.select("stairPos", "Where on the side", [["0", "Left"], ["0.5", "Middle"], ["1", "Right"]])}${this.numberRow("stairWidth", "Stair width")}<p class="dim" data-line="low">${T("The deck is so low that it needs no stairs.")}</p></fieldset>
      <fieldset><legend>${T("Save the proposal")}</legend><div class="sgext-line"><label for="sgext-name">${T("Name")}</label><input type="text" class="sgext-name" id="sgext-name" data-field="name" maxlength="${NAME}" autocomplete="off"></div><div class="sgext-row">${button(this.T("Save"), { type: "primar", attr: 'data-u="save"' })}${button(this.T("Save as new"), { attr: 'data-u="savenew"' })}</div><p class="dim state"></p></fieldset>
      <div class="sgext-row">${button(this.T("Redraw on the ground"), { attr: 'data-u="draw"' })}${button(this.T("Remove the deck"), { attr: 'data-u="remove"' })}</div>`;
  }
  fill() {
    const box = this.el.querySelector(".body");
    if (!this.ground) box.innerHTML = `<p>${esc(this.T("A deck stands on the ground beside the house. This home is an apartment, and its model has no ground, so there is nowhere to put one."))}</p>`;
    else if (this.drawing) box.innerHTML = `<p class="dim">${esc(this.T("With the keyboard: move the picture with the arrow keys until the cross is over the corner."))}</p><div class="sgext-row">${button(this.T("Place point in the middle of the image"), { attr: 'data-u="middle"' })}${button(this.T("Cancel"), { attr: 'data-u="cancel"' })}</div>`;
    else box.innerHTML = this.q ? this.form() : this.place();
    if (this.q && !this.drawing) this.update(); this.drawSaved(); if (this.isOpen) this.toTop();
  }
  update() {
    const q = this.q, el = this.el, k = this.k, line = (n, on) => { const e = el.querySelector(`[data-line="${n}"]`); if (e) e.hidden = !on; }, low = risers(q) < 2;
    for (const b of ["before", "after"]) el.querySelector(`[data-u="${b}"]`).setAttribute("aria-pressed", String((b === "after") === this.shown));
    for (const i of el.querySelectorAll(".sgext-num input")) { i.value = num(this.value(i.dataset.field)); i.removeAttribute("aria-invalid"); }
    for (const b of el.querySelectorAll('[data-u="step"]')) { const l = LIMIT[b.dataset.field], v = this.value(b.dataset.field), end = b.dataset.d < 0 ? v <= l[0] + 1e-6 : v >= l[1] - 1e-6; if (end) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled"); }
    for (const c of el.querySelectorAll('[data-field="rail"]')) c.checked = q.rail.sides.includes(c.value);
    el.querySelector("#sgext-stairSide").value = q.stairs ? q.stairs.side : ""; el.querySelector("#sgext-stairPos").value = String(this.stairPos());
    const day = el.querySelector("#sgext-day"), time = el.querySelector("#sgext-time"); if (day) { day.value = this.day; time.value = this.min; time.setAttribute("aria-valuetext", hhmm(this.h, new Date(2026, 0, 1, 0, this.min))); }
    line("time", this.day); line("railHeight", q.rail.sides.length); line("stairPos", q.stairs); line("stairWidth", q.stairs); line("low", q.stairs && low);
    const m = measure(q); el.querySelector(".sum b").textContent = num(m.area) + " m²"; el.querySelector(".sum span").textContent = `${num(q.width)} × ${num(q.depth)} m`; el.querySelector('[data-field="sizes"]').checked = this.sizes;
    el.querySelector(".about").textContent = [this.T("{a} cm above the ground", { a: Math.round(q.height * 100) }), m.rail && this.T("{a} m of railing", { a: num(m.rail) }), m.steps > 1 && this.T("{n} steps up", { n: m.steps })].filter(Boolean).join(" · ");
    this.saveState();
    this.warn(goesIn(k, q) ? this.T("The deck goes into the house. Move it or change the size.") : slopeUnder(k, q)[1] > q.height ? this.T("The ground is higher than the deck in one place. Raise the deck or move it.") : "");
  }
  stairPos(v) {   // what the select says, left to right in the picture. Along the left side the house is on the right
    const s = this.q.stairs; if (v == null) return !s ? 0.5 : s.side === "left" ? 1 - s.pos : s.pos;
    return s.side === "left" ? 1 - v : v;
  }
  warn(s) { const e = this.el.querySelector(".warn"); if (e && e.textContent !== s) e.textContent = s; }
  click(u, b) {
    if (b.getAttribute("aria-disabled") === "true") return;
    if (u === "door") return this.put(deckByDoor(this.k, this.doors[b.dataset.i]));
    if (u === "draw") return this.startDrawing(); if (u === "middle") return this.middle(); if (u === "cancel") return this.stopDrawing();
    if (u === "before" || u === "after") { this.shown = u === "after"; this.draw(); this.update(); return this.say(this.shown ? "The house with the deck." : "The house as it is now."); }
    if (u === "step") { const key = b.dataset.field, l = LIMIT[key]; return this.set(key, clamp(round((Math.round(this.value(key) / l[2]) + Number(b.dataset.d)) * l[2]), l)); }
    if (u === "move") { const [x, y] = b.dataset.d.split(",").map(Number); return this.move(x * 0.1, y * 0.1); }
    if (u === "remove") return this.takeAway(); if (u === "save" || u === "savenew") return this.save(u === "savenew");
    if (u === "show") return this.openSaved(b.dataset.id); if (u === "delete") return this.removeSaved(b.dataset.id); if (u === "undo") return this.undo();
  }
  async takeAway() {   // a saved one is only put aside, one that was never saved can be brought back with Undo
    if (this.base) { if (!(await this.mayLeave())) return; this.back = null; } else this.back = this.p;
    this.show(null); this.say("The deck is removed."); this.focus(this.back ? '[data-u="undo"]' : "button");
  }
  change(i) {
    const key = i.dataset.field, q = this.q; if (!key || !q) return;
    if (key === "name") { this.p.nameLabel = i.value.slice(0, NAME); return this.saveState(); }
    if (key === "day" || key === "time") {
      if (key === "time") this.min = Number(i.value); else { if (!this.day) this.time0 = this.k._sunTime; this.day = i.value; }
      this.sunTo(this.day ? +this.when() : this.time0); this.update(); return this.draw();
    }
    if (key === "sizes") { this.sizes = i.checked; return this.draw(); }
    if (key === "rail") { q.rail = { ...q.rail, sides: SIDES.map((s) => s[0]).filter((s) => (s === i.value ? i.checked : q.rail.sides.includes(s))) }; return this.changed(); }
    if (key === "stairSide") { q.stairs = i.value ? { pos: 0.5, width: 1.2, ...q.stairs, side: i.value } : null; return this.changed(); }
    if (key === "stairPos") { q.stairs = { ...q.stairs, pos: this.stairPos(Number(i.value)) }; return this.changed(); }
    const l = LIMIT[key], v = Number(i.value.trim().replace(",", ".").replace("−", "-"));
    if (!i.value.trim() || !(v >= l[0] && v <= l[1])) { i.setAttribute("aria-invalid", "true"); return this.warn(this.T("Enter a number between {a} and {b}.", { a: num(l[0]), b: num(l[1]) })); }
    this.set(key, round(v));
  }
}

/** Opens the tool. from = the button that focus returns to. */
export async function tryExtension(k, from) {
  if (k._extension || !k._data || !k._scen) return k._extension || null;
  const p = (k._extension = new ExtensionTool(k)); await loadLanguage(p.h).catch(() => {});
  if (!k.shadowRoot.querySelector("#sgext-css")) { const st = styleEl(CSS); st.id = "sgext-css"; k.shadowRoot.appendChild(st); }
  await p.open(from); if (!k._sheet.v || k._sheet.v.id !== "extension") p.end(); return p;
}
