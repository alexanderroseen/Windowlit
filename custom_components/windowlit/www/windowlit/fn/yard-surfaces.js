/* What a surface on the plot is for: the driveway, a path or a patio. The only place that decides it: the snow, the cameras, the pause picture, the flagpole
   and the lamps in a deck all ask here.

   A drawn home calls a surface mark_<kind>_<id>, and the kind only says what it is made of. So the shape decides: a driveway is hard and reaches the garage,
   the carport or the street, a path is hard, narrow and reaches an outer door, a patio is wide and lies at a door. A name that says what the surface is comes
   first. What neither answers is left out: null. A ready-made model says it with its names (mark_uppfart, mark_gang). Only reads the model, saves nothing. */
import { cornersOf, frontDoor, leaf, openRooms, readOpenings } from "./outer-doors.js";
import { groundAt, within } from "./ground-height.js";

const DRAWN = /^mark_(asphalt|gravel|tiles|sand|grass)_(.+)$/, HARD = /^(asphalt|gravel|tiles)$/, BARRIER = /^(staket|hedge|masonry|protection)_/;
const READY = [[/^mark_uppfart/, "driveway"], [/^mark_(gang|entre)/, "path"]], READY_CLEARED = /^mark_(uppfart|gang|entre|trappa|stenkant)/;   // the names of a ready-made model
const SAYS = [[/uppfart|infart|drive-?way|(^|[^a-z])drive([^a-z]|$)|parking|parkering|einfahrt|carport/, "driveway"], [/altan|uteplats|terrass|terrace|patio|veranda/, "patio"], [/g[aå]ng|path|walk-?way|(^|[^a-z])(entre|entrance|weg)([^a-z]|$)/, "path"]];
const GARAGE = /garage|carport|parking|parkering/i;
// metres: a car needs WIDE; two parts belong together within JOIN; a door or a gate is reached within REACH of the step outside it; a street is reached when its
// edge is within KERB, or within VERGE where the surface ends at the plot boundary; a small surface at the front door is its landing and no patio
const WIDE = 2.2, JOIN = 0.5, REACH = 0.5, KERB = 1.5, VERGE = 5, WALL = 0.8, CLIMB = 1.5, LANDING = 12, STREET = 3;

const toSegment = (x, z, [ax, az, bx, bz]) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + t * ex - x, az + t * ez - z); };
const crosses = (a, b, [cx, cz, dx, dz]) => { const s = (px, pz, qx, qz, rx, rz) => Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px)); return s(...a, ...b, cx, cz) * s(...a, ...b, dx, dz) < 0 && s(cx, cz, dx, dz, ...a) * s(cx, cz, dx, dz, ...b) < 0; };
const ringLines = (P) => P.map((q, i) => [...q, ...P[(i + 1) % P.length]]);

const shapes = new WeakMap();
/** A surface seen from above: its outline as [ax, az, bx, bz] in metres, its box and its area. Only the upper side of a deck counts. */
export function shapeOf(o) {
  if (shapes.has(o)) return shapes.get(o);
  const T = [], sides = new Map(); let top = -Infinity;
  for (const { p, i = [] } of o.d || []) for (let q = 0; q + 2 < i.length; q += 3) {
    const [a, b, c] = [i[q], i[q + 1], i[q + 2]].map((j) => [p[j * 3] / 100, p[j * 3 + 1] / 100, p[j * 3 + 2] / 100]), u = b.map((v, j) => v - a[j]), w = c.map((v, j) => v - a[j]);
    const up = Math.abs(u[2] * w[0] - u[0] * w[2]), side = Math.hypot(u[1] * w[2] - u[2] * w[1], u[0] * w[1] - u[1] * w[0]); if (up < 1e-7 || side > up) continue;
    T.push([a, b, c, up / 2]); top = Math.max(top, a[1], b[1], c[1]);
  }
  const key = (q) => q.map((v) => Math.round(v * 100)).join(), deck = /^dack_/.test(o.n), s = { n: o.n, lines: [], area: 0, x: 0, z: 0, top, box: [Infinity, Infinity, -Infinity, -Infinity] };
  for (const [a, b, c, area] of T) {
    if (deck && Math.min(a[1], b[1], c[1]) < top - 0.045) continue;   // the lowest deck is 5 cm thick, and its underside is not its top
    s.area += area; s.x += area * (a[0] + b[0] + c[0]) / 3; s.z += area * (a[2] + b[2] + c[2]) / 3;
    for (const q of [a, b, c]) s.box = [Math.min(s.box[0], q[0]), Math.min(s.box[1], q[2]), Math.max(s.box[2], q[0]), Math.max(s.box[3], q[2])];
    for (const [g, h] of [[a, b], [b, c], [c, a]]) { const k = [key(g), key(h)].sort().join(" "); if (sides.has(k)) sides.set(k, null); else sides.set(k, [g[0], g[2], h[0], h[2]]); }   // a side two triangles share is inside
  }
  for (const l of sides.values()) if (l) s.lines.push(l);
  s.x /= s.area || 1; s.z /= s.area || 1; const out = s.area > 0.01 ? s : null; shapes.set(o, out); return out;
}
export const inSurface = (s, x, z) => { if (x < s.box[0] || x > s.box[2] || z < s.box[1] || z > s.box[3]) return false; let hit = false; for (const [ax, az, bx, bz] of s.lines) if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit; return hit; };
const toOutline = (s, x, z) => { let d = Infinity; for (const l of s.lines) d = Math.min(d, toSegment(x, z, l)); return d; };
const gap = (s, x, z) => (inSurface(s, x, z) ? 0 : toOutline(s, x, z));
const nearBox = (a, b, m) => a.box[0] - m < b.box[2] && a.box[2] + m > b.box[0] && a.box[1] - m < b.box[3] && a.box[3] + m > b.box[1];

/** Points along the lines, each with the length it stands for. */
function* walk(lines, step = 0.25) { for (const [ax, az, bx, bz] of lines) { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; yield [ax + (bx - ax) * t, az + (bz - az) * t, L / n]; } } }
/** How many metres of their edges two surfaces have in common. */
function shared(a, b) {
  if (!nearBox(a, b, JOIN)) return 0;
  const one = (s, o) => { let m = 0; for (const [x, z, l] of walk(s.lines)) if (gap(o, x, z) <= JOIN) m += l; return m; }; return Math.max(one(a, b), one(b, a));
}
/** The widest round thing that fits on the surface: what tells a path from a place, whatever way it turns. */
function widthOf(s) {
  if (s.width != null) return s.width;
  const [x0, z0, x1, z1] = s.box; let step = Math.max(0.3, Math.max(x1 - x0, z1 - z0) / 40), best = [0, s.x, s.z];
  const test = (x, z) => { if (inSurface(s, x, z)) { const d = toOutline(s, x, z); if (d > best[0]) best = [d, x, z]; } };
  test(s.x, s.z); for (let x = x0 + step / 2; x < x1; x += step) for (let z = z0 + step / 2; z < z1; z += step) test(x, z);
  for (; step > 0.02; step /= 2) { const [, x, z] = best; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) test(x + a * step / 2, z + b * step / 2); }
  return (s.width = best[0] * 2);
}

const known = new WeakMap();
const SAME = ["object", "room", "plotBoundary", "roads", "patios", "front"];
/** Map from the name of a surface to { ...shape, sort, kind, doors, part } in a drawn home. doors = the outer doors a path reaches, part = the number of the
 *  driveway or the path it is a piece of. A ready-made model gives an empty map: there the names answer. */
function readSurfaces(k) {
  const d = k && k._data; if (!d || !d.drawn) return new Map();
  const front = frontDoor(k), now = { object: d.object, room: d.room, plotBoundary: d.plotBoundary, roads: d.surroundings && d.surroundings.roads, patios: d.patios, front: front && front.sure ? front.n : null }, had = known.get(d);
  if (had && SAME.every((q) => had[q] === now[q])) return had.map;
  now.map = decide(d, now); known.set(d, now); return now.map;
}

function decide(d, { front, roads }) {
  const all = new Map(), decks = [], landing = new Map(), bars = [], rooms = (d.room || []).filter((r) => r.box);
  for (const o of d.object || []) {
    const m = DRAWN.exec(o.n), deck = /^dack_[A-Za-z0-9-]+$/.test(o.n), s = (m || deck) && shapeOf(o); if (!s) continue;
    const u = { ...s, sort: m ? m[1] : "deck", kind: null, doors: [] }; all.set(o.n, u); if (deck) decks.push(u);
  }
  if (![...all.values()].some((s) => HARD.test(s.sort) || s.sort === "deck")) return all;
  for (const o of d.object) { const t = /^trappa_(.+)$/.exec(o.n); if (t && all.has("dack_" + t[1])) landing.set("dack_" + t[1], shapeOf(o)); else if (BARRIER.test(o.n)) { const s = shapeOf(o); if (s) bars.push(...s.lines); } }
  const hard = [...all.values()].filter((s) => HARD.test(s.sort)), isWide = (s) => widthOf(s) >= WIDE;

  // what the doors and the gates open on
  const steps = (o, angle) => { const nx = Math.cos(angle * Math.PI / 180), nz = Math.sin(angle * Math.PI / 180); return [0.3, 0.8].flatMap((m) => [-1, 0, 1].map((t) => [o.x + nx * m - nz * t * o.width / 3, o.z + nz * m + nx * t * o.width / 3])); };
  const reached = (s, P) => P.some(([x, z]) => gap(s, x, z) <= REACH);
  const doors = readOpenings(d).doors.map((o) => ({ ...o, steps: steps(o, o.angle) })).filter((o) => o.low - groundAt(d, ...o.steps[1]) < CLIMB);
  for (const s of all.values()) if (HARD.test(s.sort) || s.sort === "deck") s.doors = doors.filter((o) => reached(s, o.steps));
  for (const s of decks) if (s.doors.length) for (const h of hard) if (shared(h, s) || (landing.get(s.n) && shared(h, landing.get(s.n)))) for (const o of s.doors) if (!h.doors.includes(o)) h.doors.push(o);   // over the deck to the door
  const gates = (d.object || []).filter((o) => /^garageport_/.test(o.n)).map(leaf).filter(Boolean), inRoom = (r, x, z) => within(x, z, cornersOf(r)), posts = openRooms(d, rooms.filter((r) => !r.outdoor && r.type !== "balcony"));
  const atGate = gates.map((o) => [o.angle, o.angle + 180].map((a) => steps(o, a)).filter((P) => !rooms.some((r) => !posts.has(r) && inRoom(r, ...P[1])))).flat();
  const hasGate = (r) => gates.some((o) => [0, 180].some((a) => inRoom(r, ...steps(o, o.angle + a)[1]))), at = (s, r) => { for (const [x, z] of walk(ringLines(cornersOf(r)))) if (gap(s, x, z) <= WALL) return true; return false; };
  const parking = rooms.filter((r) => GARAGE.test(`${r.id} ${r.nameLabel || ""}`) && !hasGate(r)), covered = [...posts].filter((r) => !parking.includes(r));

  // the way out of the plot. A fence or a hedge without a gap for a car is no way out
  const streets = (roads || []).filter((w) => Array.isArray(w.p) && w.p.length > 1 && (w.width || 5) >= STREET), edge = Array.isArray(d.plotBoundary) && d.plotBoundary.length > 2 ? ringLines(d.plotBoundary) : [];
  const toEdge = (x, z) => edge.reduce((m, l) => Math.min(m, toSegment(x, z, l)), Infinity);
  const toStreet = (x, z) => {
    let best = [Infinity]; for (const w of streets) for (let i = 1; i < w.p.length; i++) {
      const [ax, az] = w.p[i - 1], ex = w.p[i][0] - ax, ez = w.p[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), q = [ax + t * ex, az + t * ez], m = Math.hypot(q[0] - x, q[1] - z) - (w.width || 5) / 2; if (m < best[0]) best = [m, q];
    } return best;
  };
  const leaves = (s) => {
    if (s.out != null) return s.out; let street = 0, plot = 0;
    for (const [x, z, l] of walk(s.lines, 0.5)) {
      const [m, q] = toStreet(x, z), end = toEdge(x, z) <= JOIN; if (end && !streets.length) plot += l;
      if (m <= KERB || (end && m <= VERGE)) { const back = Math.hypot(s.x - x, s.z - z) || 1, a = [x + (s.x - x) / back * 0.3, z + (s.z - z) / back * 0.3]; if (!bars.some((b) => crosses(a, q, b))) street += l; }
    }
    s.street = street >= WIDE; return (s.out = s.street || plot >= WIDE);
  };

  const places = (d.patios || []).filter((u) => u && u.box && u.nameLabel);
  for (const s of all.values()) {
    const own = places.find((u) => s.x > u.box[0] && s.x < u.box[2] && s.z > u.box[1] && s.z < u.box[3]), id = s.n.replace(/^(mark_[a-z]+|dack)_/, ""), says = (t) => (SAYS.find(([r]) => r.test(t.toLowerCase())) || [])[1];
    const kind = says(id) || (own && says(`${own.id} ${own.nameLabel}`)); if (kind) s.kind = kind;
  }
  for (const s of decks) if (!s.kind) s.kind = "patio";
  const free = () => hard.filter((s) => !s.kind), is = (kind) => hard.filter((s) => s.kind === kind);
  for (const s of free()) if (atGate.some((P) => reached(s, P)) || (isWide(s) && (parking.some((r) => at(s, r)) || (leaves(s) && (s.street || covered.some((r) => at(s, r))))))) s.kind = "driveway";
  // the next part of a driveway: wide where they meet, and on its way out or of the same kind. A surface at a door is not
  for (let more = true; more;) { more = false; for (const s of free()) if (isWide(s) && is("driveway").some((q) => shared(s, q) >= WIDE && (leaves(s) || (!s.doors.length && (s.sort === q.sort || s.sort === "asphalt"))))) { s.kind = "driveway"; more = true; } }
  const goesOn = (s) => leaves(s) || hard.some((q) => q !== s && (q.kind === "driveway" || !isWide(q)) && shared(s, q));
  for (const s of free()) if (s.doors.length) s.kind = !isWide(s) || (s.doors.some((o) => o.n === front) && (s.area <= LANDING || goesOn(s))) ? "path" : "patio";
  for (let more = true; more;) { more = false; for (const s of free()) if (!isWide(s) && is("path").some((q) => shared(s, q))) { s.kind = "path"; more = true; } }

  let part = 0;
  for (const kind of ["driveway", "path"]) for (const s of all.values()) if (s.kind === kind && s.part == null) { const wait = [s]; s.part = ++part; while (wait.length) { const q = wait.pop(); for (const r of all.values()) if (r.kind === kind && r.part == null && shared(q, r)) { r.part = part; wait.push(r); } } }
  return all;
}

/** "driveway", "path", "patio" or null when nothing says what the surface with that name is. */
export function surfaceKind(k, n) { return kindIn(readSurfaces(k), n); }
const kindIn = (surfaces, n) => { const ready = READY.find(([r]) => r.test(n)); if (ready) return ready[1]; const s = surfaces.get(n); return s ? s.kind : null; };
/** The driveways ("driveway") or the paths ("path") of a drawn home: [{ parts, doors, box }], where the parts that meet are one. */
export function waysOf(k, kind) {
  const by = new Map(); for (const s of readSurfaces(k).values()) if (s.kind === kind && s.part != null) by.set(s.part, [...(by.get(s.part) || []), s]);
  return [...by.values()].map((parts) => ({ parts, doors: [...new Set(parts.flatMap((s) => s.doors))], box: [0, 1, 2, 3].map((i) => Math[i < 2 ? "min" : "max"](...parts.map((s) => s.box[i]))) }));
}
/** Is the snow cleared away on this screen? The button Cleared surfaces in the weather row. */
export const clearing = () => { try { return localStorage.getItem("sg_skottat") !== "0"; } catch { return true; } };
const chosen = new WeakMap(), choiceOf = (list, n) => { if (!list) return null; let m = chosen.get(list); if (!m) { m = new Map(); for (const o of list) if (typeof o.cleared === "boolean") m.set(o.n, o.cleared); chosen.set(list, m); } return m.get(n); };
/** Is the surface cleared of snow? The home's own list decides (snow_cleared), then what is chosen for the surface in the drawing, otherwise the driveway and the paths. Grass, a bed, sand and water never are. */
export function isCleared(k, n, surfaces = null) {
  if (!/^mark_/.test(n) || n === "mark_tomt") return false;
  const l = k && k._data && k._data.snow_cleared; if (Array.isArray(l)) return l.some((p) => n.startsWith(p));
  const own = choiceOf(k && k._data && k._data.object, n); if (own != null) return own;
  if (READY_CLEARED.test(n)) return true;
  const m = DRAWN.exec(n); return !!m && HARD.test(m[1]) && /^(driveway|path)$/.test((surfaces ? kindIn(surfaces, n) : surfaceKind(k, n)) || "");
}
/** Those of the names that are cleared. What the surfaces are is asked once for all of them: the card does this at every change while snow lies on the ground. */
export function clearedOnes(k, names) { const S = readSurfaces(k); return new Set(names.filter((n) => isCleared(k, n, S))); }
export const anyCleared = (k) => ((k && k._data && k._data.object) || []).some((o) => /^mark_/.test(o.n) && isCleared(k, o.n));

/** The middle of the driveway as { x, z }: the place with that name, otherwise the drawn one. Null when the home has none. */
export function drivewayMiddle(k) {
  const u = ((k._data && k._data.patios) || []).find((x) => /uppfart/i.test(x.id + " " + x.nameLabel) && x.box); if (u) return { x: (u.box[0] + u.box[2]) / 2, z: (u.box[1] + u.box[3]) / 2 };
  const S = waysOf(k, "driveway").flatMap((w) => w.parts), area = S.reduce((m, s) => m + s.area, 0); return area ? { x: S.reduce((m, s) => m + s.x * s.area, 0) / area, z: S.reduce((m, s) => m + s.z * s.area, 0) / area } : null;
}
/** Nothing is put up on a driveway, a path, a patio, a bed or in water: is the point on one of them in a drawn home, or nearer than m? */
export function occupied(k) {
  const d = k._data, S = [...readSurfaces(k).values()].filter((s) => s.kind), other = ((d && d.drawn && d.object) || []).filter((o) => /^mark_(flowerbed|pool|water|kant)_/.test(o.n)).map(shapeOf).filter(Boolean);
  const all = [...S, ...other]; return (x, z, m) => all.some((s) => x > s.box[0] - m && x < s.box[2] + m && z > s.box[1] - m && z < s.box[3] + m && gap(s, x, z) < m);
}
/** The way out from a drawn deck at a point on its edge, as [x, z], or null when the point is not at an edge. */
export function deckEdge(k, x, z, near = 0.15) { const s = deckSide(k, x, z, near); return s && s.out; }
/** The side of a drawn deck nearest a point: { m: how far away, x, z: on the edge, out: the way out as [x, z], top, thick: the height of its boards on edge }.
 *  A side against another deck is none. free: nor one against the house, and the point keeps that far from the corners. */
export function deckSide(k, x, z, near = 0.15, free = null) {
  const D = [...readSurfaces(k).values()].filter((s) => s.sort === "deck"), step = free == null ? near : 0.15; let best = null;
  for (const s of D) for (const l of s.lines) {
    const m = toSegment(x, z, l); if (m > near || (best && m >= best.m)) continue;
    const L = Math.hypot(l[2] - l[0], l[3] - l[1]) || 1, n = [-(l[3] - l[1]) / L, (l[2] - l[0]) / L], mid = [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2], inside = inSurface(s, mid[0] + n[0] * 0.02, mid[1] + n[1] * 0.02) ? -1 : 1, out = [n[0] * inside, n[1] * inside];
    const keep = Math.min(L / 2, free || 0), t = Math.max(keep, Math.min(L - keep, ((x - l[0]) * (l[2] - l[0]) + (z - l[1]) * (l[3] - l[1])) / L)) / L, at = [l[0] + (l[2] - l[0]) * t, l[1] + (l[3] - l[1]) * t], from = free == null ? [x, z] : at;
    if (D.some((q) => q !== s && inSurface(q, from[0] + out[0] * step, from[1] + out[1] * step))) continue;
    if (free != null && k._roomAt && k._roomAt(at[0] + out[0] * 0.4, at[1] + out[1] * 0.4, s.top)) continue;
    best = { m, x: at[0], z: at[1], out, top: s.top, thick: thickness(k, s) };
  }
  return best;
}
function thickness(k, s) {
  if (s.thick != null) return s.thick; let low = Infinity;
  for (const o of k._data.object) if (o.n === s.n) for (const { p } of o.d) for (let i = 1; i < p.length; i += 3) low = Math.min(low, p[i] / 100);
  return (s.thick = Math.max(0, Math.min(0.15, s.top - low)));
}
