/* What only a home with a wall between two heights needs when it is built (wall-top.js): the walls round the room are built as high as the highest of them and cut under the ceiling, the ceiling with the roof on it leans, and who walks in the room
   has it over the head. The ceiling and the walls are counted from the same corners, so they meet without a gap. Fetched only then. The house is in centimetres. */
import { bodyOf, inside, planMode, triangles } from "./planbuild.js";
import { lowerPart, openAbove } from "./over-rooms.js";
import { riseOf } from "./storey-heights.js";
import { halfPart } from "./planbuild-roof.js";
import { leanOf } from "./wall-top.js";

const { ceil, hypot, max, min, round } = Math, STEP = 0.5, HAIR = 0.005;   // STEP: how long the pieces are that a leaning wall has for the light, which goes by boxes
const area = (R) => R.reduce((s, a, i) => { const b = R[(i + 1) % R.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
/** Two convex shapes that share more than an edge. */
const meets = (T, S) => { const turned = (R) => (area(R) < 0 ? [...R].reverse() : R), A = turned(T), B = turned(S); return ![[A, B], [B, A]].some(([P, Q]) => P.some((a, i) => { const b = P[(i + 1) % P.length], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return Q.every((q) => ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / l < 1e-4); })); };
/** The plane over a point: of the part of the ceiling it is under, or past the end of the room of the one nearest to it. */
const beyond = (f, q) => { let best = null, far = Infinity; f.tri.forEach((t, i) => { const T = t.map((j) => f.V[j]), d = inside(q, T) ? 0 : min(...T.map((a, j) => { const b = T[(j + 1) % 3], dx = b[0] - a[0], dz = b[1] - a[1], s = max(0, min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz))); return hypot(a[0] + dx * s - q[0], a[1] + dz * s - q[1]); })); if (d < far - 1e-9) { far = d; best = f.planes[i]; } }); return best; };
const middle = (R) => [0, 1].map((k) => R.reduce((s, q) => s + q[k], 0) / R.length);

export function leaning(plan) {
  const { dx, dz } = planMode(plan), fine = plan.round ? 1e4 : 100, L = leanOf(plan, (q) => [round((q[0] + dx) * fine) / fine - dx, round((q[1] + dz) * fine) / fine - dz]); if (!L) return null;
  const high = new Map(), base = (w) => { const k = bodyOf(plan, w); return k.floor + riseOf(k, w.storey); };
  /** The top of a wall that leans, over the floor of its storey in metres: the same for all of them on a storey, since they are cut. null for the others. */
  const most = (w) => { if (!L.cells(w)) return null; const k = bodyOf(plan, w), key = k.id + "/" + w.storey; if (!high.has(key)) high.set(key, ceil(L.most(k, w.storey) * 100 + 1) / 100); return high.get(key); };
  /** A wall in boxes for the light: [from, to, the height over the floor of the storey]. */
  const steps = (w, from, to) => { if (!L.cells(w)) return null; const n = max(1, ceil((to - from) / STEP)); return Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / n, b = from + (to - from) * (i + 1) / n; return [a, b, L.top(w, (a + b) / 2)]; }); };
  /** The roof over a room whose ceiling follows its walls: one closed piece, thick metres of it over the ceiling. Y: the floor of the storey. */
  const lid = (r, Y, thick) => {
    const f = L.rooms.get(r.id), n = f.V.length, at = (q, h) => [round((q[0] + dx) * 1e4) / 100, round((Y + h * 100) * 100) / 100, round((q[1] + dz) * 1e4) / 100];
    const p = [...f.V.flatMap((q, i) => at(q, f.H[i] + thick)), ...f.V.flatMap((q, i) => at(q, f.H[i]))], i = [...f.tri.flat(), ...f.tri.flat().map((k) => k + n)];
    for (let k = 0; k < n; k++) { const b = (k + 1) % n; i.push(k, b, n + b, k, n + b, n + k); } return { p, i };
  };
  /** The room of a storey whose ceiling leans that a point is in. */
  const roomOver = (k, storey, q) => plan.room.find((r) => r.storey === storey && L.rooms.has(r.id) && bodyOf(plan, r) === k && inside(q, r.p));

  /** The parts of a wall cut under its ceiling. */
  function cut(w, parts) {
    const C = L.cells(w), ax = w.a[0], az = w.a[1], l = hypot(w.b[0] - ax, w.b[1] - az), u = [(w.b[0] - ax) / l, (w.b[1] - az) / l], Y = base(w), h = w.t / 2;
    const X = (q) => q[0] / 100 - dx, Z = (q) => q[2] / 100 - dz, under = (part, f) => part && halfPart(part, (q) => q[1] - (f(X(q), Z(q)) + Y) * 100, 100), s = (q) => (X(q) - ax) * u[0] + (Z(q) - az) * u[1], o = (q) => (Z(q) - az) * u[0] - (X(q) - ax) * u[1];
    // under a ridge the wall is what is under all of its pieces at once. Where it goes down and up again, each piece of it is cut by itself
    const spot = (c, e, d) => [ax + u[0] * e - u[1] * d, az + u[1] * e + u[0] * d], all = [...new Set(C.flatMap((c) => c.planes))];
    const whole = C.every((c) => !c.side) && C.every((c) => [max(c.s0, -h), min(c.s1, l + h)].every((e) => [h, -h].every((d) => { const q = spot(c, e, d), own = min(...c.planes.map((f) => f(...q))); return all.every((f) => f(...q) > own - 1e-6); })));
    /** The other parts of the ceiling that lie over the half of the wall in the room, near its corners: [{ T, f }]. */
    const others = (c) => { if (!c.lid) return []; const e0 = max(c.s0, -h), e1 = min(c.s1, l + h), strip = [spot(c, e0, 0), spot(c, e1, 0), spot(c, e1, c.by * h), spot(c, e0, c.by * h)]; return c.lid.tri.map((t, i) => ({ T: t.map((j) => c.lid.V[j]), f: c.lid.planes[i] })).filter(({ T, f }) => f !== c.planes[0] && meets(T, strip)); };
    const near = C.map(others); if (whole && near.every((n) => !n.length)) return parts.map((q) => all.reduce(under, q)).filter(Boolean);
    return parts.flatMap((part) => C.flatMap((c, i) => {
      let q = part; if (c.s0 > -Infinity) q = q && halfPart(q, (p) => (c.s0 - s(p)) * 100, 100); if (c.s1 < Infinity) q = q && halfPart(q, (p) => (s(p) - c.s1) * 100, 100);
      if (c.side) q = q && halfPart(q, (p) => -c.side * o(p) * 100, 100); if (!q || !near[i].length) return [c.planes.reduce(under, q)];
      const inn = halfPart(q, (p) => -c.by * o(p) * 100, 100), out = [c.side ? null : c.planes.reduce(under, halfPart(q, (p) => c.by * o(p) * 100, 100))]; let rest = inn ? [inn] : [];
      for (const { T, f } of near[i]) {   // what is under this part of the ceiling is taken out of the wall and cut under it, and the rest goes on
        const way = area(T) > 0 ? 1 : -1, E = T.map((a, j) => { const b = T[(j + 1) % 3], L2 = hypot(b[0] - a[0], b[1] - a[1]); return (p) => -way * ((b[0] - a[0]) * (Z(p) - a[1]) - (b[1] - a[1]) * (X(p) - a[0])) / L2 * 100; }), left = [];
        for (let piece of rest) { for (const e of E) { const away = piece && halfPart(piece, (p) => -e(p), 100); if (away) left.push(away); piece = piece && halfPart(piece, e, 100); } if (piece) out.push([f, ...c.more].reduce(under, piece)); }
        rest = left;
      }
      return [...out, ...rest.map((x) => { const m = [0, 0]; let n = 0; for (let j = 0; j < x.p.length; j += 3, n++) { m[0] += X([x.p[j]]); m[1] += Z([0, 0, x.p[j + 2]]); } const q2 = [m[0] / n, m[1] / n], b = beyond(c.lid, q2); return [b ?? c.planes[0], ...c.more].reduce(under, x); })];
    })).filter(Boolean);
  }
  const NAMES = ["vagg_", "yta_", "vagg_foder_", "vagg_glas_", "yta_fog_", "tak_fasad_fog_"];
  /** Everything that is drawn of the walls that lean. only: the names it goes for. */
  function cutWalls(d, only = NAMES) {
    const by = new Map(plan.wallList.filter((w) => L.cells(w)).flatMap((w) => only.map((n) => [n + w.id, w])));
    for (const o of d.object) { const w = by.get(o.n); if (w) for (const e of o.core ? ["d", "core"] : ["d"]) o[e] = cut(w, o[e]); }
    const gone = new Set(d.object.filter((o) => by.has(o.n) && !o.d.length).map((o) => o.n)); if (gone.size) { d.object = d.object.filter((o) => !gone.has(o.n)); for (const g of ["roof", "wall"]) d.groups[g] = d.groups[g].filter((n) => !gone.has(n)); }
  }
  /** The ceiling over the head: room.vault as under a sloping roof (planbuild-roof.js). Also in a room below that is open up to such a ceiling. */
  function vaults(d) {
    const move = ([x, z]) => [x + dx, z + dz], of = new Map(d.room.map((r) => [r.id, r]));
    for (const r of plan.room) {
      const to = of.get(r.id), k = bodyOf(plan, r), f = L.rooms.get(r.id); if (!to || r.type === "balcony") continue;
      const pieces = (q, y) => q.tri.map((t, i) => ({ ring: t.map((j) => q.V[j]), h: q.planes[i], y }));
      if (f) { const y = k.floor + riseOf(k, r.storey); to.ceilHeight = round((f.high - (r.floor || 0)) * 1000) / 1000; to.leans = true; to.vault = pieces(f, y).map(({ ring, h }) => ({ ring: ring.map(move), y: ring.map((q) => y + h(...q) - HAIR) })); continue; }
      const up = openAbove(plan, r).filter((x) => x.storey > r.storey).flatMap(({ storey, rings }) => rings.map((R) => ({ storey, R, over: roomOver(k, storey, middle(R)) }))).filter((x) => x.over); if (!up.length || !to.vault) continue;
      for (const { storey, R, over } of up) {
        const y = k.floor + riseOf(k, storey), c = middle(R), t = triangles(R); to.vault = to.vault.filter((v) => { const q = middle(v.ring), p = [q[0] - dx, q[1] - dz]; return !(inside(p, R) && max(...v.y) > y - 0.2); });
        for (let i = 0; i < t.length; i += 3) for (const q of pieces(L.rooms.get(over.id), y)) {
          let ring = t.slice(i, i + 3).map((j) => R[j]); const m = middle(q.ring); q.ring.forEach((a, j) => { const b = q.ring[(j + 1) % 3], side = (p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), s = side(m) > 0 ? -1 : 1; ring = ring && lowerPart(ring, (p) => s * side(p)); });
          if (ring) to.vault.push({ ring: ring.map(move), y: ring.map((p) => y + q.h(...p) - HAIR) });
        }
      }
    }
  }
  /** For the edge of a flat roof: [{ s0, s1, h(x, z) }], the ceiling beside a wall in metres in the house. null for a level one. */
  const along = (w) => { const C = L.cells(w); return C && C.filter((c, i) => !c.side || !C.slice(0, i).some((x) => x.s0 === c.s0)).map((c) => ({ s0: c.s0, s1: c.s1, h: (x, z) => min(...c.planes.map((f) => f(x - dx, z - dz))) + base(w) })); };
  return { cells: L.cells, rooms: L.rooms, most, steps, lid, roomOver, cutWalls, vaults, along };
}
