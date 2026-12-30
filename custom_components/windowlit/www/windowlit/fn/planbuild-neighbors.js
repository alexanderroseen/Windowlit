import { placeRoads } from "./road-place.js";
import { tallest } from "./street-level.js";
const WIDTH = { primary: 8, secondary: 7.5, tertiary: 7, residential: 6, unclassified: 5.5, living_street: 5, service: 3.5, cycleway: 2.5, footway: 2 };
const M_LAT = 111320;
const HOUSE = /^(house|detached|semidetached_house|terrace|bungalow|farm|cabin|garage|garages|shed|church|chapel)$/;
const STOREY = 3, TALL = 7;   // metres: a storey on the map, and from where a house is a block with a flat roof

/** ref: { lat, lon, north, at } – at is where lat and lon are in the model, [0, 0] when it is not said (homePoint in house-place.js). */
export function toXZ(lat, lon, ref) {
  const n = (lat - ref.lat) * M_LAT, e = (lon - ref.lon) * M_LAT * Math.cos(ref.lat * Math.PI / 180);
  const [nx, nz] = ref.north || [0, -1], [x, z] = ref.at || [0, 0];
  return [Math.round((e * -nz + n * nx + x) * 100) / 100, Math.round((e * nx + n * nz + z) * 100) / 100];
}

export function rectangleShape(p) {
  let bestOf = null;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i], [x2, z2] = p[(i + 1) % p.length], a = Math.atan2(z2 - z1, x2 - x1), c = Math.cos(a), s = Math.sin(a);
    let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of p) { const u = x * c + z * s, v = -x * s + z * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const isIt = (u1 - u0) * (v1 - v0);
    if (!bestOf || isIt < bestOf.isIt) bestOf = { isIt, a, u: (u0 + u1) / 2, v: (v0 + v1) / 2, L: u1 - u0, W: v1 - v0 };
  }
  const c = Math.cos(bestOf.a), s = Math.sin(bestOf.a), r = (q) => Math.round(q * 100) / 100;
  return [r(bestOf.u * c - bestOf.v * s), r(bestOf.u * s + bestOf.v * c), r(bestOf.L), r(bestOf.W), r(bestOf.a)];
}

const random = (n) => { let t = n >>> 0 || 1; return () => ((t = Math.imul(t ^ (t >>> 15), 2246822507) + 374761393 >>> 0) / 4294967296); };
const inside = (x, z, p) => { let ok = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) ok = !ok; return ok; };

/** The map's roads in the model's metres, before they are put right against the plot. */
export function roadsOf(osm, ref) {
  return ((osm && osm.roads) || []).map((v) => ({ nameLabel: v.name || "", type: v.type, width: WIDTH[v.type] || 4, p: (v.p || []).map(([la, lo]) => toXZ(la, lo, ref)) })).filter((v) => v.p.length > 1);
}

/** The highest a block near a house is drawn, in metres: half as high as it is far away, or it would stand between the eye and the house. */
function clear(d, p) {
  const b = (d.room || []).map((r) => r.box).filter(Boolean); if (!b.length) return Infinity;
  const x0 = Math.min(...b.map((q) => q[0])), z0 = Math.min(...b.map((q) => q[1])), x1 = Math.max(...b.map((q) => q[2])), z1 = Math.max(...b.map((q) => q[3]));
  let far = Infinity;
  for (let i = 1; i < p.length; i++) for (let j = 0; j <= 8; j++) {
    const x = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / 8, z = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / 8;
    far = Math.min(far, Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)));
  }
  return Math.round(far * 5) / 10;
}

/** The building on the map that the drawn house stands in: somebody chose another one than where the home's place is, and then it is not a neighbour. */
function standsIn(d, p) {
  const b = (d.room || []).map((r) => r.box).filter(Boolean); if (!b.length) return false; const mid = (i) => (Math.min(...b.map((q) => q[i])) + Math.max(...b.map((q) => q[i + 2]))) / 2; return inside(mid(0), mid(1), p);
}

/** ref: { lat, lon, north, places, placed: the drawing has the place it has on the map } – places are the distances set in the house planner (the drawing's plot.roads). */
export function buildNeighbour(d, osm, ref) {
  if (!osm || osm.v !== 1) return;
  const about = d.surroundings = d.surroundings || {};
  about.neighbours = []; about.roads = [];
  const flat = d.type === "apartment", low = d.building?.tr || 0, ringOf = (b) => (b.p || []).map(([la, lo]) => toXZ(la, lo, ref)).slice(0, -1);
  if (flat && osm.own) { const p = ringOf(osm.own); if (p.length > 2) about.own = [p, ...(about.own || [])]; }
  for (const b of osm.buildings || []) {
    const p = (b.p || []).map(([la, lo]) => toXZ(la, lo, ref));
    if (p.length < 4 || (ref.placed && !flat && standsIn(d, p))) continue;
    const r = rectangleShape(p.slice(0, -1));
    if (r[2] < 1.5 || r[3] < 1.5) continue;
    const map = b.h || (b.levels ? b.levels * STOREY : b.type === "apartments" ? (flat ? low + 1 : 3) * STOREY : 0);
    const high = flat ? map : HOUSE.test(b.type) ? 0 : Math.min(map, clear(d, p));
    about.neighbours.push({ ...(high > TALL && { ring: p.slice(0, -1), high: flat ? Math.min(high, tallest(d)) : high }), id: String(b.id), nameLabel: "Neighbouring house", dwelling: /^(house|residential|detached|semidetached_house|terrace|yes)$/.test(b.type) && r[2] * r[3] > 40, parts: [r], source: "OpenStreetMap" });
  }
  for (const { nameLabel, width, p } of placeRoads(roadsOf(osm, ref), d.plotBoundary, ref.places, ref.north).roads) about.roads.push({ nameLabel, width, p });
  const rnd = random(Math.round(Math.abs(ref.lat * 1e4 + ref.lon * 1e4))), tree = d.tree = d.tree || [];
  for (const w of osm.woods || []) {
    const p = (w.p || []).map(([la, lo]) => toXZ(la, lo, ref));
    if (p.length < 4) continue;
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const n = Math.min(Math.round(Math.abs(areaP(p)) / 60), 300 - tree.length);
    for (let i = 0, f = 0; i < n && f < n * 20 && tree.length < 300; f++) {
      const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
      if (!inside(x, z, p)) continue;
      i++; tree.push({ n: tree.length, nameLabel: "Tree", type: rnd() < 0.6 ? "spruce" : "lov", height: Math.round((8 + rnd() * 8) * 10) / 10, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, lamps: [] });
    }
  }
  about.about = "Neighbourhood from OpenStreetMap (© OpenStreetMap contributors, ODbL), fetched " + (osm.fetched || "") + ".";
}
const areaP = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, e] = p[(i + 1) % p.length]; s += a * e - c * b; } return s / 2; };
