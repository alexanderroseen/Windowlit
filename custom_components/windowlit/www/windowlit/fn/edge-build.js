/* The edge round a roof, the walls up to a flat roof that lies high, and the lying joints of a facade. Fetched only when a drawing has one of them (edge-fields.js), and put on the house that is built already.
 * An edge follows every side of a roof where no other roof goes on: all round a flat one, along the eaves and up the gables of a sloping one. It goes away with the roof. */
import { askew, bodyOf, inside, planMode, surface, wallEnds } from "./planbuild.js";
import { facade, outerSide } from "./planbuild-materials.js";
import { FLAT_UP, JOINT } from "./edge-fields.js";
import { isBroken } from "./roof-form.js";
import { riseOf } from "./storey-heights.js";
import { through } from "./tall-windows.js";

const { abs, max, min, hypot, ceil } = Math, LIFT = 0.005, FRONT = 0.012, IN = 0.02, NEAR = 0.05, BIG = 0.5, OVERHANG = 2;   // metres. FRONT: a joint before its wall, whose face is drawn in whole centimetres and can be half a one further out than it is
const cm = (v) => Math.round(v * 1000) / 10, flat = (ring) => ring.map((q) => [q[0], q[2]]);

/** The plane of a ring of points [x, y, z]: its height over a point, or null when it stands upright. */
function plane(ring) {
  let n = [0, 0, 0]; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; n = [n[0] + (a[1] - b[1]) * (a[2] + b[2]), n[1] + (a[2] - b[2]) * (a[0] + b[0]), n[2] + (a[0] - b[0]) * (a[1] + b[1])]; });
  const o = ring[0]; return abs(n[1]) < 1e-3 ? null : (x, z) => o[1] - (n[0] * (x - o[0]) + n[2] * (z - o[2])) / n[1];
}
const segment = ([x, z], a, b) => { const dx = b[0] - a[0], dz = b[2] - a[2], t = max(0, min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1))); return hypot(x - a[0] - t * dx, z - a[2] - t * dz); };

/** The surfaces of the roofs in the house, in metres: the slopes and the panels, and those that stand upright under a flat one. */
function surfaces(d, plan, m) {
  const out = [], put = (k, ring, whole) => { const h = plane(ring), size = h ? abs(surface(flat(ring))) : 1; if (size > BIG || !h || whole) out.push({ k, ring, h }); };
  for (const k of plan.bodyList) {
    if (k.roof.panels) { for (const q of k.roof.panels) if (!q.wall) put(k, q.corners.map(([x, y, z]) => { const [u, v] = m([x, z]); return [u, y, v]; })); continue; }
    const own = new RegExp(`^tak_(sadel|valm|pulpet)_${plan.bodyList.length > 1 ? k.id + "_" : ""}\\d+$`);
    for (const o of d.object) if (own.test(o.n)) { const { p } = o.d[0], n = p.length / 6; put(k, Array.from({ length: n }, (_, i) => p.slice(i * 3, i * 3 + 3).map((v) => v / 100)), isBroken(k.roof.form)); }   // a small hip is a small surface
  }
  return out;
}

/** Where along the side from a to b the roof ends, as [from, to] in metres. */
function open(s, a, b, n, all) {
  const L = hypot(b[0] - a[0], b[2] - a[2]), N = max(1, ceil(L / 0.05)), at = (t) => [a[0] + (b[0] - a[0]) * t / L, a[2] + (b[2] - a[2]) * t / L];
  const ends = (t) => { const p = at(t), q = [p[0] + n[0] * 0.02, p[1] + n[1] * 0.02], y = s.h(...p); return !all.some((o) => o !== s && (o.h ? (o.h(...q) >= y - NEAR || (o.k === s.k && abs(o.h(...p) - y) < NEAR)) && inside(q, flat(o.ring)) : max(...o.ring.map((c) => c[1])) >= y - NEAR && o.ring.some((c, i) => segment(p, c, o.ring[(i + 1) % o.ring.length]) < 0.01))); };
  const exact = (t0, t1) => { const was = ends(t0); for (let i = 0; i < 12; i++) { const t = (t0 + t1) / 2; if (ends(t) === was) t0 = t; else t1 = t; } return (t0 + t1) / 2; };
  const out = []; let from = null, last = null;
  for (let i = 0; i < N; i++) { const t = (i + 0.5) * L / N, on = ends(t); if (on && from == null) from = last == null ? 0 : exact(last, t); if (!on && from != null) { out.push([from, exact(last, t)]); from = null; } last = t; }
  if (from != null) out.push([from, L]);
  return out.filter(([p, q]) => q - p > 0.02);
}

/** Where the lines at the distances d and e beside two sides meet: the sides go along u from the point c and along v from c2. */
const meet = (c, u, d, v, e, c2 = c) => { const x = u[0] * v[1] - u[1] * v[0]; if (abs(x) < 0.2) return null; const n = (w, k) => [w[1] * k, -w[0] * k], p = n(u, d), q = n(v, e).map((k, i) => k + c2[i] - c[i]), t = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / x; return [c[0] + p[0] + u[0] * t, c[1] + p[1] + u[1] * t]; };
/** A piece between a top and a bottom: ring is what it covers seen from above, the heights are given for a point. */
function piece(ring, y0, y1) {
  const r = surface(ring) < 0 ? [...ring].reverse() : ring, n = r.length, p = [], i = [];
  for (const y of [y1, y0]) for (const [x, z] of r) p.push(cm(x), cm(y(x, z)), cm(z));
  for (let k = 1; k + 1 < n; k++) i.push(0, k + 1, k, n, n + k, n + k + 1);
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; i.push(k, j, n + j, k, n + j, n + k); }
  return { p, i };
}

export function buildEdges(d, plan, lean = null) {
  const { m } = planMode(plan), obj = new Map(d.object.map((o) => [o.n, o])), raised = new Map(), colour = (hex) => { const n = "fm_" + hex.slice(1); d.material[n] = { c: hex }; return n; };
  const add = (n, group, mat, parts) => { if (!parts.length) return; let o = obj.get(n); if (!o) { obj.set(n, o = { n, d: [] }); d.object.push(o); d.groups[group].push(n); } o.d.push(...parts.map((q) => ({ m: mat, ...q }))); };
  const topOf = (n) => { let y = -Infinity; for (const { p } of obj.get(n)?.d || []) for (let i = 1; i < p.length; i += 3) y = max(y, p[i]); return y / 100; };
  const outer = plan.wallList.filter((w) => w.side !== "neighbour").map((w) => {
    const s = outerSide(w, plan.room), a = m(w.a), b = m(w.b), L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    return { w, s, a, b, L, u, n: [-u[1] * s, u[0] * s], k: bodyOf(plan, w), top: topOf("vagg_" + w.id), at: (t, o) => { if (w.cut) t += askew(w, L, t, s * o); return [a[0] + u[0] * t - u[1] * s * o, a[1] + u[1] * t + u[0] * s * o]; } };
  }).filter((q) => q.s);

  /** Where the outside of a wall ends, along it: at the outside of the wall it meets in a corner, or where the wall itself ends. */
  const ends = (q) => {
    const usual = wallEnds(q.w, plan), corner = [q.a, q.b].map((c, i) => {
      if (q.w.cut?.[i]) return usual[i];
      for (const v of outer) {
        if (v === q || v.k !== q.k || v.w.storey !== q.w.storey || abs(v.u[0] * q.u[1] - v.u[1] * q.u[0]) < 0.5) continue;
        const c2 = [v.a, v.b].find((p) => hypot(p[0] - c[0], p[1] - c[1]) < 0.3), f = c2 && meet(c, q.u, -q.s * q.w.t / 2, v.u, -v.s * v.w.t / 2, c2), t = f ? (f[0] - q.a[0]) * q.u[0] + (f[1] - q.a[1]) * q.u[1] : NaN;
        if (abs(t - usual[i]) < 0.6) return t;
      }
      return null;
    });
    return { at: usual.map((t, i) => corner[i] ?? t), corner: corner.map((t) => t != null) };
  };
  const all = plan.bodyList.some((k) => k.roof.edge) ? surfaces(d, plan, m) : [];
  for (const k of plan.bodyList) {
    const e = k.roof.edge, high = k.roof.form === "flat" && !k.roof.panels && k.roof.up > FLAT_UP; if (!(e || high) || k.roof.form === "none") continue;
    const mat = e && colour(e.colour), name = "tak_fasad_kant_" + k.id, o1 = max(e?.out || 0, LIFT), own = e ? all.filter((s) => s.k === k && s.h) : [];
    if (own.length) {
      const levels = [], sides = own.flatMap((s) => {
        const R = s.ring, way = surface(flat(R)) > 0 ? 1 : -1, level = max(...R.map((q) => q[1])) - min(...R.map((q) => q[1])) < 0.01; if (level && k.roof.panels) levels.push({ C: flat(R), y: R[0][1] - e.h });
        return R.map((a, i) => { const b = R[(i + 1) % R.length], L = hypot(b[0] - a[0], b[2] - a[2]), u = [(b[0] - a[0]) / L, (b[2] - a[2]) / L], n = [u[1] * way, -u[0] * way]; return { s, a, b, u, n, L, way, level, runs: L > 0.02 ? open(s, a, b, n, all) : [] }; });
      });
      // the edge is cut askew where it goes on round a corner, also when another slope of the roof begins there
      const next = (q, c) => sides.find((v) => v !== q && abs(v.u[0] * q.u[1] - v.u[1] * q.u[0]) > 0.2 && [[v.a, 0], [v.b, v.L]].some(([p, t]) => hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) < 0.01 && v.runs.some((r) => r[t ? 1 : 0] === t)));
      for (const q of sides) {
        const { s, way } = q, at = (t, o) => [q.a[0] + q.u[0] * t + q.n[0] * o, q.a[2] + q.u[1] * t + q.n[1] * o], corner = (c, v, o) => v && meet([c[0], c[2]], q.u, o * way, v.u, o * v.way);
        for (const [t0, t1] of q.runs) {
          const vA = t0 === 0 && next(q, q.a), vB = t1 === q.L && next(q, q.b), A = (o) => corner(q.a, vA, o) || at(t0, o), B = (o) => corner(q.b, vB, o) || at(t1, o);
          add(name, "roof", mat, [piece([A(-IN), B(-IN), B(o1), A(o1)], (x, z) => s.h(x, z) - e.h, (x, z) => s.h(x, z) + LIFT)]);
          if (!q.level || !k.roof.panels) continue;
          // under a roof that hangs out over the walls: a board from the edge in to the wall
          const y = q.a[1] - e.h, mid = at((t0 + t1) / 2, 0), wall = outer.filter((w) => w.n[0] * q.n[0] + w.n[1] * q.n[1] > 0.99 && w.top < y + 0.01).map((w) => { const f = w.at(0, w.w.t / 2), along = (mid[0] - w.a[0]) * w.u[0] + (mid[1] - w.a[1]) * w.u[1]; return along > -0.5 && along < w.L + 0.5 ? (mid[0] - f[0]) * q.n[0] + (mid[1] - f[1]) * q.n[1] : -1; }).filter((v) => v > IN && v < OVERHANG);
          if (wall.length) { const o = -min(...wall) - 0.01; add(name, "roof", mat, [piece([at(t0, o), at(t1, o), at(t1, -IN), at(t0, -IN)], () => y, () => y + 0.01)]); }
        }
      }
      // the wall goes on up to that board
      if (levels.length) for (const q of outer) {
        if (q.k !== k || k.open) continue; const mid = q.at(q.L / 2, 0), over = levels.find((l) => inside(mid, l.C)); if (!over || over.y - q.top < 0.02) continue;
        const h = q.w.t / 2, end = ends(q);
        // against another building it goes on as far as this roof does, or there would be a hole between the two roofs
        const r = end.at.map((s, i) => { if (end.corner[i]) return s; const way = i ? 1 : -1; let t = s; while (abs(t - s) < 1.5 && levels.some((l) => abs(l.y - over.y) < 0.01 && inside(q.at(t + way * 0.02, h - 0.02), l.C))) t += way * 0.02; return abs(t - s) < 1.5 ? t : s; }); raised.set(q.w.id, { from: q.top, to: over.y, r });
        add("tak_fasad_" + q.w.id, "roof", q.w.facade ? facade(q.w, d.material) : "wall", [piece([q.at(r[0], -h), q.at(r[1], -h), q.at(r[1], h), q.at(r[0], h)], () => q.top, () => over.y)]);
      }
    } else if (k.roof.form === "flat") {
      // the roof of a drawn home lies on the rooms: the edge stands on the walls round them
      const roofs = outer.filter((q) => q.k === k).map((q) => { const p = [0.5, 0.2, 0.8].map((t) => q.at(q.L * t, -q.w.t / 2 - 0.15)), room = plan.room.find((r) => r.storey === q.w.storey && obj.has("tak_" + r.id) && p.some((c) => inside(c, r.p.map(m)))); return room ? { ...q, lid: "tak_" + room.id, roof: topOf("tak_" + room.id) } : null; }).filter(Boolean);
      for (const q of roofs) {
        const h = q.w.t / 2, y = q.roof - (e ? e.h : 0), own = wallEnds(q.w, plan), out = max(e?.out || 0, 0.01), o2 = h + out;
        const at = (last, o) => {
          if (q.w.cut?.[last ? 1 : 0]) return q.at(last ? q.L : 0, o);
          const c = last ? q.b : q.a, near = (x) => [x.a, x.b].find((p) => hypot(p[0] - c[0], p[1] - c[1]) < max(0.02, h)), v = roofs.find((x) => x !== q && x.w.storey === q.w.storey && abs(x.roof - q.roof) < 0.01 && abs(x.u[0] * q.u[1] - x.u[1] * q.u[0]) > 0.2 && near(x));
          return v ? meet(c, q.u, -q.s * o, v.u, -v.s * (o < 0 ? -v.w.t / 2 : o > h ? v.w.t / 2 + out : v.w.t / 2), near(v)) : q.at(own[last ? 1 : 0], o);
        }, box = (o0, o, a, b) => piece([at(false, o0), at(true, o0), at(true, o), at(false, o)], () => a, () => b);
        const slope = lean?.along(q.w); if (slope) {   // the ceiling leans, and the edge with it: from one bend of the roof to the next
          const top = max(...plan.room.filter((r) => lean.rooms.has(r.id) && "tak_" + r.id === q.lid).map((r) => lean.rooms.get(r.id).high + k.floor + riseOf(k, r.storey))), up = q.roof - top, spot = (s, o) => q.at(s, o), ends = [at(false, 0), at(true, 0)].map((c) => (c[0] - q.a[0]) * q.u[0] + (c[1] - q.a[1]) * q.u[1]), pieces = (o0, o, low, high) => slope.map((c) => {
            const s0 = max(c.s0, -9), s1 = min(c.s1, q.L + 9), A = [at(false, o0), at(false, o)], B = [at(true, o0), at(true, o)], P = c.s0 > ends[0] ? [spot(s0, o0), spot(s0, o)] : A, Q = c.s1 < ends[1] ? [spot(s1, o0), spot(s1, o)] : B; return s1 <= ends[0] || s0 >= ends[1] ? null : piece([P[0], Q[0], Q[1], P[1]], (x, z) => c.h(x, z) + low, (x, z) => c.h(x, z) + high);
          }).filter(Boolean), foot = up - (e ? e.h : 0);
          if (e) add(name, "roof", mat, pieces(-h, o2, max(foot, 0), up + LIFT)); if (e && foot < -0.005) add(name, "roof", mat, pieces(h, o2, foot, 0)); if (foot > 0.005) add("tak_fasad_" + q.w.id, "roof", q.w.facade ? facade(q.w, d.material) : "wall", pieces(-h, h, 0, foot)); continue;
        }
        if (e) add(name, "roof", mat, [box(-h, o2, max(y, q.top), q.roof + LIFT)]);
        if (y > q.top + 0.005) raised.set(q.w.id, { from: q.top, to: y });   // the joints go on up there
        if (y > q.top + 0.005) add("tak_fasad_" + q.w.id, "roof", q.w.facade ? facade(q.w, d.material) : "wall", [box(-h, h, q.top, y)]);
        else if (e && y < q.top - 0.005) add(name, "roof", mat, [box(h, o2, y, q.top)]);
      }
    }
  }

  const darker = (hex) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, "0")).join("");
  const passing = outer.some((q) => q.w.joints) ? through(plan) : new Map();
  for (const q of outer) {
    const j = q.w.joints; if (!j || q.k.open || q.w.glass) continue;
    const at = plan.room.find((r) => r.storey === q.w.storey && inside(q.at(q.L / 2, -q.w.t / 2 - 0.15), r.p.map(m))), base = q.k.floor + (at?.floor || 0) + riseOf(q.k, q.w.storey), up = raised.get(q.w.id), top = up ? up.to : q.top;
    const wide = plan.trim?.sides ? plan.trim.casing || 0 : 0, holes = [...plan.openings.filter((o) => o.wall === q.w.id), ...(passing.get(q.w.id) || []).map((x) => ({ pos: (x.s0 + x.s1) / 2, width: x.s1 - x.s0, sill: x.y0, height: x.y1 - x.y0 }))], mat = colour(j.colour || darker(d.material[q.w.facade ? facade(q.w, d.material) : "wall"].c)), along = ends(q).at, low = [], high = [];
    for (let y = base + (j.from || j.step); y + JOINT <= top + 1e-6; y += j.step) {
      if (y < q.top && y + JOINT > q.top && !up) continue;
      let runs = [[along[0] - (q.w.cut?.[0] ? 0 : FRONT), along[1] + (q.w.cut?.[1] ? 0 : FRONT)]]; if (y < q.top) for (const o of holes) { const a = o.pos - o.width / 2 - wide, b = o.pos + o.width / 2 + wide; if (y + JOINT > base + o.sill && y < base + o.sill + o.height + wide) runs = runs.flatMap(([s, t]) => [[s, min(t, a)], [max(s, b), t]]).filter(([s, t]) => t - s > 0.01); }
      for (const [s, t] of runs) { const o = q.w.t / 2 + FRONT, A = q.at(s, o), B = q.at(t, o); (y < q.top ? low : high).push({ p: [[A, y], [B, y], [B, y + JOINT], [A, y + JOINT]].flatMap(([c, h]) => [cm(c[0]), cm(h), cm(c[1])]), i: q.s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2] }); }
    }
    add("yta_fog_" + q.w.id, q.w.storey ? "roof" : "wall", mat, low); add("tak_fasad_fog_" + q.w.id, "roof", mat, high);
  }
  return d;
}
