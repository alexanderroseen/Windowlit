/* A first drawing out of the home's own building on the map: its outside walls, with their size, their place and north. Only counts: nothing here knows about the page, nothing is fetched, and what it is given is left alone.

   The map has the outside of the house, the drawing has the middle of its walls, so every wall is drawn half its thickness further in. Corners that are nearly square are made square, the rest are left.
   The map is often some decimetres off and may have the edge of the roof instead of the wall, so every size is a guess (measure-source.js) until somebody has measured. One measure puts all of it right: fit() and refit().

   osm: what osm.py saved, { own, buildings: [{ p: [[lat, lon], …], holes, type, levels }], fetched }. at: { lat, lon }, the home's place in Home Assistant.
   An outline: { p: the outside in metres from the home, turned so that its walls lie along the drawing (x right, y down), party: [true where the wall is shared with a neighbour], holes: [courtyards], cut: null or { corner, along },
     north: as in the drawing, degrees clockwise from up, t: the thickness of the walls, off: { most, mean } metres from the map, straightened: corners made square, left: corners that are not, round, fetched }
   The answer is { ok: true, … } or { ok: false, why }:
     unfetched: there is nothing from the map     none: no building is near           flat: the map has the building, not the flat       shape: the outline is broken or crosses itself
     small, large: not the size of a house        thin: the walls do not fit in it     split: it cannot be shared that way                 hole: a building round a courtyard cannot be shared
     range: not a length that can be used         far: too far from the map to be the same wall                                           changed: more is drawn than the outline
     opening: a door or a window would not fit    locked: a wall has a locked length    drawn: something is drawn already, and nobody has said that it may be replaced */
import { drawnLength } from "./measure-check.js";

const { abs, atan2, ceil, cos, hypot, max, min, round, sin, PI } = Math, RAD = PI / 180;
export const SOURCE = "© OpenStreetMap contributors", THICK = 0.3;
const SQUARE = 5 * RAD, MOVE = 0.3, NEAR = 80, SHORT = 0.1, MOST = 40, EAVES = [0.1, 1.2], SCALE = [0.8, 1.25];
const no = (why, x = {}) => ({ ok: false, why, ...x }), r2 = (v) => round(v * 100) / 100 + 0, r4 = (v) => round(v * 1e4) / 1e4 + 0, far = (a, b) => hypot(b[0] - a[0], b[1] - a[1]), next = (P, i) => P[(i + 1) % P.length], prev = (P, i) => P[(i + P.length - 1) % P.length];
const area2 = (P) => P.reduce((s, a, i) => { const b = next(P, i); return s + a[0] * b[1] - b[0] * a[1]; }, 0), areaOf = (P) => abs(area2(P)) / 2;
const within = (p, P) => P.reduce((on, a, i) => { const b = next(P, i); return (a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] ? !on : on; }, false);
const box = (P) => { const x = P.map((q) => q[0]), y = P.map((q) => q[1]); return [min(...x), min(...y), max(...x), max(...y)]; };
function toSide(p, a, b) { const l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, k = l ? min(1, max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l)) : 0; return hypot(p[0] - a[0] - (b[0] - a[0]) * k, p[1] - a[1] - (b[1] - a[1]) * k); }
const toRing = (p, P) => min(...P.map((a, i) => toSide(p, a, next(P, i))));
const turned = (P, r) => { const c = cos(r), s = sin(r); return P.map(([x, y]) => [x * c - y * s, x * s + y * c]); };

// ---------- from the map to metres ----------
/** Metres in a degree north and east at a latitude, on the ellipsoid the map uses. One and the same number for all of the earth would make a house of 10 m up to 7 cm wrong. */
export function perDegree(lat) { const f = lat * RAD; return { n: 111132.954 - 559.822 * cos(2 * f) + 1.175 * cos(4 * f), e: 111412.84 * cos(f) - 93.5 * cos(3 * f) + 0.118 * cos(5 * f) }; }
/** Points on the map as metres from the home: x to the east, y to the south. */
export function toMetres(ring, at) { const m = perDegree(at.lat); return (Array.isArray(ring) ? ring : []).filter((q) => Array.isArray(q) && q.length === 2 && q.every(Number.isFinite)).map(([la, lo]) => [((lo - at.lon + 540) % 360 - 180) * m.e, (at.lat - la) * m.n]); }

/** Without what is no corner: the closing point, one that is there twice, one in the middle of a straight side, and a side that only goes out and back. */
function clean(ring) {
  const P = ring.slice();
  for (let i = 0, kept = 0; kept < P.length && P.length > 2; i = i % P.length) {   // round and round until a whole lap takes nothing away
    const a = prev(P, i), b = P[i], c = next(P, i), back = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) < 0;
    if (far(a, b) < 0.03 || toSide(b, a, c) < 0.01 || (back && min(toSide(a, b, c), toSide(c, a, b)) < 0.01)) { P.splice(i, 1); kept = 0; } else { i++; kept++; }
  }
  return P;
}
function crossed(P) {
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < P.length; i++) for (let k = i + 2; k < P.length; k++) { if (!i && k === P.length - 1) continue; const a = P[i], b = next(P, i), c = P[k], d = next(P, k); if ((turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) || min(toSide(a, c, d), toSide(b, c, d), toSide(c, a, b), toSide(d, a, b)) < 1e-6) return true; }
  return false;
}

// ---------- which building ----------
const OTHER = /^(garages?|carport|shed|hut|greenhouse|barn|roof|stable|farm_auxiliary|service|transformer_tower|outbuilding|boathouse|bunker|container)$/, MANY = { semidetached_house: 2, duplex: 2, semi: 2, terrace: 3, apartments: 0, residential: 0 };
/** The buildings to choose from, the most likely one first: { ok, list, sure, why }.
    list: [{ key, own, away: metres from the home, towards: degrees from north, long, wide, area, other: a garage or a shed, homes: null, or how many homes it looks like it has (0: several), type, levels, ring: metres from the home }]
    sure: the home stands in exactly one of them and it can be lived in. Else why: "outside" no building is where the home is · "other" it is in a garage or a shed · "several" it is in more than one. Then somebody has to choose. */
export function buildingsNear(osm, at, reach = NEAR) {
  if (!osm || !at || ![at.lat, at.lon].every(Number.isFinite) || !(osm.own || Array.isArray(osm.buildings))) return no("unfetched");
  const list = [osm.own && ["own", osm.own], ...(osm.buildings || []).map((b, i) => [String(i), b])].filter((x) => x && x[1]).map(([key, b]) => {
    const ring = clean(toMetres(b.p, at)); if (ring.length < 3 || areaOf(ring) < 4) return null;
    const own = within([0, 0], ring) && !(b.holes || []).some((h) => within([0, 0], toMetres(h, at))), B = box(turned(ring, -axisOf(ring))), c = middle(ring), size = [B[2] - B[0], B[3] - B[1]].sort((p, q) => q - p), area = areaOf(ring);
    return { key, own, away: own ? 0 : r2(toRing([0, 0], ring)), towards: round((atan2(c[0], -c[1]) / RAD + 360) % 360), long: r2(size[0]), wide: r2(size[1]), area: round(area), other: OTHER.test(b.type || ""), homes: b.type in MANY ? MANY[b.type] : area > 350 || size[0] > 3.2 * size[1] && size[0] > 24 ? 0 : null, type: b.type || "", ...(b.levels > 0 && { levels: b.levels }), ring };
  }).filter((x) => x && x.away <= reach).sort((a, b) => b.own - a.own || a.other - b.other || a.away - b.away);
  if (!list.length) return no("none", { list });
  const here = list.filter((x) => x.own), why = !here.length ? "outside" : here.every((x) => x.other) ? "other" : here.filter((x) => !x.other).length > 1 ? "several" : "";
  return { ok: true, list, sure: !why, why };
}
const middle = (P) => { const s = area2(P); let x = 0, y = 0; P.forEach((a, i) => { const b = next(P, i), k = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k; }); return s ? [x / 3 / s, y / 3 / s] : P[0]; };

// ---------- square corners ----------
const wayOf = (P) => P.map((a, i) => { const b = next(P, i); return { L: far(a, b), g: atan2(b[1] - a[1], b[0] - a[0]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; });
const lean = (g, to) => { const d = (g - to) / (PI / 2); return (d - round(d)) * PI / 2; };   // how far g is from being along or across `to`
const common = (S) => atan2(S.reduce((s, q) => s + q.L * sin(4 * q.g), 0), S.reduce((s, q) => s + q.L * cos(4 * q.g), 0)) / 4;
/** Sides that meet at nearly square corners, in groups that share a direction: [{ g, on: Set of sides, L }]. A side without a square corner is in none. */
function squares(P) {
  const S = wayOf(P), N = S.length, isSquare = (i) => abs(lean(S[i].g - S[(i + N - 1) % N].g, 0)) < SQUARE && abs(cos(S[i].g - S[(i + N - 1) % N].g)) < 0.5, G = [], of = Array(N).fill(-1);
  for (let i = 0; i < N; i++) if (isSquare(i)) { const a = (i + N - 1) % N, x = of[a], y = of[i], k = x >= 0 ? x : y >= 0 ? y : G.push(new Set()) - 1; if (x >= 0 && y >= 0 && x !== y) { for (const s of G[y]) { G[x].add(s); of[s] = x; } G[y] = new Set(); } for (const s of [a, i]) { G[k].add(s); of[s] = k; } }
  let out = G.filter((s) => s.size).map((on) => ({ on, L: [...on].reduce((n, i) => n + S[i].L, 0) })).sort((a, b) => b.L - a.L); for (const q of out) q.g = common([...q.on].map((i) => S[i]));
  for (let i = 0; i < out.length; i++) for (let k = out.length - 1; k > i; k--) if (abs(lean(out[k].g, out[i].g)) < SQUARE) { for (const s of out[k].on) out[i].on.add(s); out[i].L += out[k].L; out[i].g = common([...out[i].on].map((s) => S[s])); out.splice(k, 1); }
  return out;
}
const axisOf = (P) => { const G = squares(P), S = wayOf(P); return G.length ? G[0].g : S.reduce((a, b) => (b.L > a.L ? b : a)).g; };
const cross = (a, b) => { const D = a.n[0] * b.n[1] - a.n[1] * b.n[0]; return [(a.c * b.n[1] - b.c * a.n[1]) / D, (a.n[0] * b.c - b.n[0] * a.c) / D]; };
/** The ring with its nearly square corners made square. A group that would have to move further than MOVE is left as the map has it. */
function straighten(P) {
  const S = wayOf(P), N = P.length; let G = squares(P).filter((q) => [...q.on].every((i) => abs(lean(S[i].g, q.g)) < SQUARE));
  for (;;) {
    const line = Array(N).fill(null);
    for (const q of G) for (const i of q.on) { const k = round((S[i].g - q.g) / (PI / 2)), g = q.g + k * PI / 2, n = [-sin(g), cos(g)]; line[i] = { q, k: ((k % 4) + 4) % 4, n, c: n[0] * S[i].mid[0] + n[1] * S[i].mid[1], L: S[i].L }; }
    const flat = (i) => { const a = line[(i + N - 1) % N], b = line[i]; return !!a && !!b && a.q === b.q && a.k === b.k; };
    const start = P.findIndex((_, i) => !flat(i));   // sides in line with each other become one side, where they are on the whole
    for (let j = 0; j < N; j++) { let i = (start + j) % N; if (!line[i]) continue; const run = [line[i]]; while (j + 1 < N && flat((i + 1) % N)) { i = (i + 1) % N; j++; run.push(line[i]); } const L = run.reduce((n, x) => n + x.L, 0), c = run.reduce((n, x) => n + x.c * x.L, 0) / L; for (const x of run) x.c = c; }
    const onto = (p, l) => { const d = l.c - l.n[0] * p[0] - l.n[1] * p[1]; return [p[0] + l.n[0] * d, p[1] + l.n[1] * d]; };
    const Q = P.map((p, i) => { const a = line[(i + N - 1) % N], b = line[i]; return a && b && abs(a.n[0] * b.n[1] - a.n[1] * b.n[0]) > 0.25 ? cross(a, b) : a || b ? onto(p, a || b) : p; });
    const bad = G.filter((q) => P.some((p, i) => far(p, Q[i]) > MOVE && (q.on.has(i) || q.on.has((i + N - 1) % N)))); if (bad.length) { G = G.filter((q) => !bad.includes(q)); continue; }
    return { ring: clean(Q), moved: P.filter((p, i) => far(p, Q[i]) > 0.005).length };
  }
}
const squareCorners = (P) => { const S = wayOf(P); return S.filter((s, i) => abs(cos(s.g - prev(S, i).g)) < 1e-3).length; };

// ---------- the middle of the walls ----------
/** The ring with side i moved d[i] metres in. out = true: away from it, for a courtyard. null when there is no room for it. */
function inset(P, d, out = false) {
  const way = (area2(P) > 0 ? 1 : -1) * (out ? -1 : 1), S = P.map((a, i) => { const b = next(P, i), L = far(a, b), n = [-(b[1] - a[1]) / L * way, (b[0] - a[0]) / L * way]; return { n, c: n[0] * a[0] + n[1] * a[1] + d[i], d: d[i] }; });
  const Q = P.map((p, i) => { const a = prev(S, i), b = S[i]; if (abs(a.n[0] * b.n[1] - a.n[1] * b.n[0]) > 0.02) return cross(a, b); const m = (a.d + b.d) / 2; return [p[0] + b.n[0] * m, p[1] + b.n[1] * m]; });
  return Q.every((q, i) => { const a = P[i], b = next(P, i), e = next(Q, i); return far(q, e) >= SHORT - 1e-9 && (e[0] - q[0]) * (b[0] - a[0]) + (e[1] - q[1]) * (b[1] - a[1]) > 0; }) && !crossed(Q) ? Q : null;
}
/** Without what is too thin for a wall, such as a chimney or a step of a few centimetres, and with no more corners than a room can have: always the change that moves the outside the least. */
function simpler(ring, t, out) {
  let P = ring; while (P.length > MOST) { const D = P.map((p, i) => toSide(p, prev(P, i), next(P, i))), i = D.indexOf(min(...D)); P = P.filter((_, k) => k !== i); }
  for (let left = ring.length; left > 0; left--) {
    const tight = P.map((_, i) => i).filter((i) => { const Q = insetLoose(P, t / 2, out), a = P[i], b = next(P, i), q = Q[i], e = next(Q, i); return far(q, e) < SHORT || (e[0] - q[0]) * (b[0] - a[0]) + (e[1] - q[1]) * (b[1] - a[1]) <= 0; });
    if (!tight.length) return P;
    const tries = tight.flatMap((i) => { const k = (i + 1) % P.length, a = prev(P, i), b = P[i], c = P[k], d = next(P, k), bump = P.length > 4 && ((b[0] - a[0]) * (d[0] - c[0]) + (b[1] - a[1]) * (d[1] - c[1])) < -0.98 * far(a, b) * far(c, d); return bump ? [[i, k]] : [[i], [k], ...(P.length > 4 ? [[i, k]] : [])]; }).map((gone) => clean(P.filter((_, i) => !gone.includes(i)))).filter((Q) => Q.length > 2 && !crossed(Q)); if (!tries.length) return null;
    P = tries.map((Q) => [Q, max(...P.map((p) => toRing(p, Q)))]).reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  }
  return P;
}
const insetLoose = (P, d, out) => { const way = (area2(P) > 0 ? 1 : -1) * (out ? -1 : 1), S = P.map((a, i) => { const b = next(P, i), L = far(a, b), n = [-(b[1] - a[1]) / L * way, (b[0] - a[0]) / L * way]; return { n, c: n[0] * a[0] + n[1] * a[1] + d }; }); return P.map((p, i) => { const a = prev(S, i), b = S[i]; return abs(a.n[0] * b.n[1] - a.n[1] * b.n[0]) > 0.02 ? cross(a, b) : [p[0] + b.n[0] * d, p[1] + b.n[1] * d]; }); };
/** How far two rings are from each other, both ways, every 20 cm: { most, mean } in metres. */
function apart(P, Q) {
  const D = [[P, Q], [Q, P]].flatMap(([A, B]) => A.flatMap((a, i) => { const b = next(A, i), n = max(1, ceil(far(a, b) / 0.2)); return Array.from({ length: n }, (_, k) => toRing([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], B)); }));
  return { most: r2(max(...D)), mean: r2(D.reduce((s, x) => s + x, 0) / D.length) };
}
const isRound = (P) => { if (P.length < 8) return false; const c = middle(P), R = P.map((p) => far(p, c)), m = R.reduce((s, x) => s + x, 0) / R.length; return R.every((r) => abs(r - m) < 0.04 * m); };

// ---------- the outline ----------
/** The outline of one building out of osm. at: the home. t: how thick its walls are taken to be. */
export function outlineOf(building, at, { t = THICK, fetched = "" } = {}) {
  const map = clean(toMetres(building?.p, at)); if (map.length < 3 || crossed(map)) return no("shape");
  const B = box(map); if (areaOf(map) < 8) return no("small"); if (B[2] - B[0] > 120 || B[3] - B[1] > 120) return no("large");
  const oneWay = (P) => (area2(P) > 0 ? P : [...P].reverse()), courts = (building.holes || []).map((h) => clean(toMetres(h, at))).filter((h) => h.length > 2 && areaOf(h) > 2 && !crossed(h) && h.every((q) => within(q, map))), curved = isRound(map);
  const make = (ring, out) => { const s = curved && !out ? { ring, moved: 0 } : straighten(oneWay(ring)), p = simpler(s.ring, t, out); return p && { p, moved: s.moved }; }, O = make(oneWay(map)); if (!O) return no("thin");
  const H = courts.map((h) => make(h, true)).filter(Boolean), g = curved ? 0 : lean(axisOf(O.p), 0), p = turned(O.p, -g).map((q) => q.map(r4)), holes = H.map((h) => turned(h.p, -g).map((q) => q.map(r4))), n = squareCorners(p), off = [apart(O.p, map), ...H.map((h, i) => apart(h.p, courts[i]))];
  if (holes.some((h) => { const c = inset(h, h.map(() => t / 2), true); return !c || !c.every((q) => within(q, p) && toRing(q, p) > t); })) return no("thin");
  const outline = { ok: true, p, party: p.map(() => false), holes, cut: null, north: r2((-g / RAD + 360) % 360) % 360, t, off: { most: max(...off.map((x) => x.most)), mean: off[0].mean }, straightened: O.moved, left: p.length - n, round: curved, coarse: (building.p || []).every((q) => q.every((v) => abs(v * 1e6 - round(v * 1e6)) < 1e-4)), ...(fetched && { fetched: String(fetched).slice(0, 10) }) };
  return centre(outline) ? outline : no("thin");
}
const centre = (o) => inset(o.p, o.p.map((_, i) => (o.party[i] ? 0 : o.t / 2)));
/** The sides to choose from when one is measured: [{ side, long: metres on the outside, faces: degrees from north }], longest first. */
export function sidesOf(o) {
  return o.p.map((a, i) => { const b = next(o.p, i); return { side: i, long: r2(far(a, b)), faces: round((atan2(b[1] - a[1], -(b[0] - a[0])) / RAD + 180 - o.north + 720) % 360) % 360, party: o.party[i] }; }).filter((s) => !s.party && s.long >= 1).sort((a, b) => b.long - a.long);
}

// ---------- one building, several homes ----------
/** One home of a building the map has as one: n homes of the same size beside each other, number k from the left (or from the top when down is true) in the drawing. down is not needed: it is the long way of the building. */
export function shareOf(o, n, k, down = (([a, b, c, d]) => d - b > c - a)(box(o.p))) {
  if (o.holes.length) return no("hole"); if (!Number.isInteger(n) || !Number.isInteger(k) || n < 2 || n > 30 || k < 1 || k > n) return no("range");
  const ax = down ? 1 : 0, B = box(o.p), step = (B[ax + 2] - B[ax]) / n, from = B[ax] + step * (k - 1), to = from + step; let R = o.p.map((p, i) => ({ p, s: o.party[i] }));   // s: the side that begins in p is shared
  for (const [at, sign, on] of [[from, 1, k > 1], [to, -1, k < n]]) {
    if (!on) continue; const d = (p) => (p[ax] - at) * sign, out = [];
    R.forEach((q, i) => { const e = next(R, i), a = d(q.p), b = d(e.p), hit = () => { const f = a / (a - b); return [q.p[0] + (e.p[0] - q.p[0]) * f, q.p[1] + (e.p[1] - q.p[1]) * f]; }; if (a >= 0) out.push(b < 0 ? q : { ...q }); if (a >= 0 && b < 0) out.push({ p: hit(), s: true }); else if (a < 0 && b >= 0) out.push({ p: hit(), s: q.s }); }); R = out;
  }
  R = R.filter((q, i) => far(q.p, next(R, i).p) > 1e-6); if (R.length < 3 || crossed(R.map((q) => q.p))) return no("split");
  const x = { ...o, p: R.map((q) => q.p.map(r4)), party: R.map((q) => q.s), cut: null, shared: { n, k } }; if (areaOf(x.p) < 8) return no("small"); return centre(x) ? x : no("split");
}

// ---------- a garage in the same outline ----------
const hitOf = (P, i, along) => {   // from corner i, straight on along the side that ends there (or back along the one that begins there), to the first side it meets
  const o = P[i], a = along === "in" ? prev(P, i) : next(P, i), L = far(a, o), u = [(o[0] - a[0]) / L, (o[1] - a[1]) / L]; let best = null;
  P.forEach((c, j) => { const d = next(P, j), D = u[0] * (d[1] - c[1]) - u[1] * (d[0] - c[0]); if (abs(D) < 1e-6 || j === i || (j + 1) % P.length === i) return; const s = ((c[0] - o[0]) * (d[1] - c[1]) - (c[1] - o[1]) * (d[0] - c[0])) / D, k = ((c[0] - o[0]) * u[1] - (c[1] - o[1]) * u[0]) / D; if (s > 0.05 && k > -1e-9 && k < 1 + 1e-9 && (!best || s < best.s)) best = { s, side: j, at: [o[0] + u[0] * s, o[1] + u[1] * s] }; });
  return best;
};
/** The two parts of P that a cut makes: [the points from corner i round to the cut, the rest]. */
const partsOf = (P, { corner: i }, h) => { const N = P.length, walk = (from, to) => { const out = []; for (let j = from; ; j = (j + 1) % N) { out.push(P[j]); if (j === to) return out; } }; return [[...walk(i, h.side), h.at], [h.at, ...walk((h.side + 1) % N, i)]].map((R) => R.filter((q, j) => far(q, next(R, j)) > 0.02)); };
/** The parts that stick out and could be a garage: [{ corner, along, area, long, wide, ring }], the one most like a garage first. The map does not say what they are. */
export function wingsOf(o) {
  if (o.holes.length) return []; const out = [];
  o.p.forEach((q, i) => { const a = prev(o.p, i), b = next(o.p, i); if ((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0]) >= 0) return;
    for (const along of ["in", "out"]) { const h = hitOf(o.p, i, along); if (!h) continue; const ring = partsOf(o.p, { corner: i }, h).reduce((x, y) => (areaOf(x) < areaOf(y) ? x : y)), B = box(ring), size = [B[2] - B[0], B[3] - B[1]].sort((x, y) => y - x), area = areaOf(ring);
      if (area >= 10 && area <= 90 && size[1] >= 2.4 && area < areaOf(o.p) * 0.6 && !out.some((w) => abs(w.area - r2(area)) < 0.02 && far(middle(w.ring), middle(ring)) < 0.05)) out.push({ corner: i, along, area: r2(area), long: r2(size[0]), wide: r2(size[1]), ring }); } });
  return out.sort((a, b) => abs(a.area - 24) - abs(b.area - 24));
}
/** The outline with a wall between the wing and the rest, or without the wing when out is true: a garage that is the neighbour's. */
export function withWing(o, { corner, along }, out = false) {
  const h = !o.holes.length && o.p[corner] && hitOf(o.p, corner, along); if (!h) return no("split"); if (!out) { const x = { ...o, cut: { corner, along } }; return planFrom(x).ok ? x : no("thin"); }
  const p = clean(partsOf(o.p, { corner }, h).reduce((x, y) => (areaOf(x) > areaOf(y) ? x : y))).map((q) => q.map(r4)), x = { ...o, p, cut: null, party: p.map((a, i) => { const b = next(p, i), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return o.p.some((c, j) => o.party[j] && toSide(m, c, next(o.p, j)) < 0.01); }) }; return centre(x) ? x : no("thin");
}

// ---------- the drawing ----------
/** A room round a courtyard as two halves, since a room has no hole in it. null when it cannot be cut in two clean halves. */
function halves(P, H) {
  const x = (box(H)[0] + box(H)[2]) / 2 + 0.0037, half = (R, sign) => { const out = []; R.forEach((q, i) => { const e = next(R, i), a = (q[0] - x) * sign, b = (e[0] - x) * sign; if (a > 0) out.push(q); if (a * b < 0) out.push([x, q[1] + (e[1] - q[1]) * a / (a - b)]); }); return out; };
  const made = [-1, 1].map((sign) => {
    const A = half(P, sign), B = half(area2(H) * area2(P) > 0 ? [...H].reverse() : H, sign), on = (R) => R.map((q, i) => i).filter((i) => abs(R[i][0] - x) < 1e-9 && abs(next(R, i)[0] - x) < 1e-9); if (on(A).length !== 1 || on(B).length !== 1) return null;
    const i = on(A)[0], k = on(B)[0]; return [...A.slice(0, i + 1), ...B.slice(k + 1), ...B.slice(0, k + 1), ...A.slice(i + 1)];
  });
  return made.every((R) => R && R.length > 3 && !crossed(R)) ? made : null;
}
/** The drawing of an outline, in the form the drawing tool has: { ok, plan, walls }. The first corner is at 0, and origin puts the house where it stands on the map, with the home's place in Home Assistant at 0 in the model.
    garage: the name of the room behind a cut. shift: the drawing's 0 in metres from the home, to put it where another drawing of the same outline is. */
export function planFrom(o, { garage = "Garage", around = "House", shift = null } = {}) {
  const C = centre(o); if (!C) return no("thin"); const B = box(C), [sx, sy] = shift || [r2(B[0]), r2(B[1])], put = (P) => P.map(([x, y]) => [r2(x - sx), r2(y - sy)]), wallList = [], room = [];
  const wall = (a, b, more) => wallList.push({ id: `v${wallList.length + 1}`, a, b, t: o.t, storey: 0, ...more }), round_ = (R, party = []) => R.forEach((a, i) => wall(a, next(R, i), party[i] ? { side: "neighbour" } : {})), add = (p, more) => room.push({ id: `r${room.length + 1}`, nameLabel: "", area_id: "", p, storey: 0, size_from: "guess", ...more });
  const P = put(C); round_(P, o.party);
  if (o.cut) {
    const h = hitOf(C, o.cut.corner, o.cut.along); if (!h) return no("thin"); const [a, b] = partsOf(C, o.cut, h), small = areaOf(a) < areaOf(b) ? 0 : 1; if (min(areaOf(a), areaOf(b)) < 2) return no("thin");
    wall(P[o.cut.corner], put([h.at])[0]); [a, b].forEach((R, i) => add(put(R), i === small ? { nameLabel: garage } : {})); room.sort((x, y) => (x.nameLabel ? 1 : 0) - (y.nameLabel ? 1 : 0)).forEach((r, i) => { r.id = `r${i + 1}`; });
  } else if (!o.holes.length) add(P);
  const H = o.holes.map((h) => inset(h, h.map(() => o.t / 2), true)); if (H.some((h) => !h)) return no("thin"); H.forEach((h) => round_(put(h)));
  if (H.length === 1) for (const R of halves(C, H[0]) || []) add(put(R), { group: around });   // several courtyards: the walls are there, and the rooms are drawn by hand
  const { p, party, holes, cut, north, t, fetched } = o;
  return { ok: true, walls: wallList.length, plan: { v: 1, north, storeys: 1, wallList, room, openings: [], origin: [sx, sy], kept: { outline: { from: SOURCE, ...(fetched && { fetched }), p, party, holes, cut, north, t } } } };
}
/** The drawing with the outline in it. What says which home it is stays: its name, whether it is shown, house or apartment, and the pictures under it. Something drawn is never replaced unless replace is true: then the answer is { ok: false, why: "drawn", walls, rooms }. */
export function intoDrawing(now, made, replace = false) {
  const walls = (now?.wallList || []).length, rooms = (now?.room || []).length, more = ["plot", "shell"].some((k) => now?.[k]) || ["mark", "deck", "lines", "tree", "height", "beds", "yard"].some((k) => (now?.[k] || []).length);
  if ((walls || rooms || more) && replace !== true) return no("drawn", { walls, rooms }); const { nameLabel, use, building, underlay, regions } = now || {};
  return { ok: true, plan: { ...made, ...(nameLabel && { nameLabel }), ...(use != null && { use }), ...(building && { building }), ...(underlay && { underlay }), ...(regions && { regions }) } };
}

// ---------- one measure ----------
/** The outline changed so that length(outline) is m metres. The other measures follow, and are still guesses.
    way "eaves": the map has the edge of the roof, so every outside wall goes the same way in. way "scale": all of it is that much larger or smaller. Without a way: the eaves when the house on the map is larger than the measure by what eaves can be, else the scale.
    { ok, outline, way, by: metres in on every side, or how many times as large, was } */
function changed(o, length, m, way) {
  const was = length(o); if (typeof m !== "number" || !(m >= 1 && m <= 120) || was == null) return no("range"); if (abs(was - m) < 0.006) return { ok: true, outline: o, way: "none", by: 0, was: r2(was) };
  const K = middle(o.p), scaled = (f) => ({ ...o, p: o.p.map((q) => q.map((v, i) => K[i] + (v - K[i]) * f)), holes: o.holes.map((h) => h.map((q) => q.map((v, i) => K[i] + (v - K[i]) * f))) });
  const eaves = (d) => { const p = inset(o.p, o.party.map((s) => (s ? 0 : d))), holes = o.holes.map((h) => inset(h, h.map(() => d), true)); return p && holes.every(Boolean) ? { ...o, p, holes } : null; };
  const solve = (f, a, b) => { const A = f(a), B = f(b), la = A && length(A), lb = B && length(B); return la == null || lb == null || abs(lb - la) < 1e-6 ? null : a + (m - la) * (b - a) / (lb - la); };   // both ways change a length evenly
  const d = way === "scale" ? null : solve(eaves, 0, 0.05), can = d != null && d >= EAVES[0] && d <= EAVES[1] && eaves(d), k = way === "eaves" || (can && way !== "scale") ? null : solve(scaled, 1, 1.05); if (k == null && !can || k != null && !(k >= SCALE[0] && k <= SCALE[1])) return no("far", { was: r2(was) });
  const x = k == null ? can : scaled(k), outline = { ...x, p: x.p.map((q) => q.map(r4)), holes: x.holes.map((h) => h.map((q) => q.map(r4))) }; return centre(outline) ? { ok: true, outline, way: k == null ? "eaves" : "scale", by: r4(k ?? d), was: r2(was) } : no("thin");
}
/** One side measured on the outside of the house, from corner to corner. side: as in sidesOf(). */
export const fit = (o, side, m, way) => (o.p[side] ? changed(o, (x) => far(x.p[side], next(x.p, side)), m, way) : no("range"));
/** The outline that a drawing began with, or null. It is kept in the drawing for refit(), and to say where it comes from. */
export function keptOutline(plan) {
  const o = plan?.kept?.outline, ring = (P) => Array.isArray(P) && P.length > 2 && P.length <= 64 && P.every((q) => Array.isArray(q) && q.length === 2 && q.every((v) => Number.isFinite(v) && abs(v) < 400));
  return o && ring(o.p) && Array.isArray(o.party) && o.party.length === o.p.length && Array.isArray(o.holes) && o.holes.every(ring) && o.t >= 0.05 && o.t <= 1 && Number.isFinite(o.north) && (o.cut === null || (Number.isInteger(o.cut?.corner) && /^(in|out)$/.test(o.cut.along) && !!o.p[o.cut.corner])) ? o : null;
}
/** One measure inside a room, from wall to wall, as in measure-check.js: every wall of the outline goes along, with its doors and windows. Only while the outside walls are all that is drawn: after that a measure belongs to its room.
    { ok, plan, way, by, was } with new lists in the plan. */
export function refit(plan, id, what, m, way) {
  const o = keptOutline(plan), at = plan.origin || (o && planFrom(o).plan?.origin), now = o && planFrom(o, { shift: at }), near = (a, b) => far(a, b) < 0.012; if (!now?.ok) return no("changed");
  const same = plan.wallList.length === now.plan.wallList.length && plan.room.length === now.plan.room.length && plan.wallList.every((w, i) => { const v = now.plan.wallList[i]; return near(w.a, v.a) && near(w.b, v.b) && abs(w.t - v.t) < 0.001 && !w.storey; }) && plan.room.every((r, i) => { const q = now.plan.room[i].p; return r.p.length === q.length && r.p.every((c, k) => near(c, q[k])) && !r.storey; }); if (!same) return no("changed");
  if (plan.wallList.some((w) => w.locked)) return no("locked"); const n = plan.room.findIndex((r) => r.id === id); if (n < 0) return no("range");
  const r = changed(o, (x) => { const d = planFrom(x, { shift: at }); return d.ok ? drawnLength(d.plan.room[n], d.plan.wallList, what) : null; }, m, way); if (!r.ok || r.way === "none") return r.ok ? { ...r, plan } : r;
  const made = planFrom(r.outline, { shift: at }).plan, wallList = plan.wallList.map((w, i) => ({ ...w, a: made.wallList[i].a, b: made.wallList[i].b })), openings = []; delete r.outline;
  for (const q of plan.openings || []) { const i = plan.wallList.findIndex((w) => w.id === q.wall); if (i < 0) { openings.push(q); continue; } const was = far(plan.wallList[i].a, plan.wallList[i].b), L = far(wallList[i].a, wallList[i].b), pos = round(min(L - q.width / 2 - 0.05, max(q.width / 2 + 0.05, q.pos * L / was)) * 1000) / 1000; if (q.width > L - 0.1) return no("opening"); openings.push({ ...q, pos }); }
  return { ...r, plan: { ...plan, wallList, room: plan.room.map((q, i) => ({ ...q, p: made.room[i].p })), openings, origin: at, kept: { ...plan.kept, outline: made.kept.outline } } };
}
