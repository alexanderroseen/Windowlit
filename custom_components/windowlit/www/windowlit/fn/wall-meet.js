// Where two walls of different looks meet, only one of them fills the corner. Otherwise the tops and the faces of both lie in the same place there, and they take turns when the view turns.
import { wallEnds } from "./planbuild.js";

const NEAR = 0.02;
/** How a wall looks right through. rank: who gives way, the lowest first. A facade is a skin on the outside only (skin), but goes right through a wall with rooms on both sides. */
export function looksOf(w, sideOf) {
  if (w.side === "neighbour") return { k: "neighbour", rank: 2 };
  if (!w.facade) return { k: "wall", rank: 0 };
  const skin = sideOf(w) !== 0; return { k: `${w.facade}${w.colour || ""}${skin ? "/" : ""}`, rank: skin ? 1 : 2, skin };
}
/** meets(w) gives { ends, core }: where the wall begins and ends, and where the part of it behind the facade does. Both are wallEnds(w) but where it gives way to another wall. whole(parts) gives the pieces back at their full length.
 *  span(w): its foot and its top in cm. sideOf(w): the side that is outdoors, 0 for none. skip(w): a wall that is not solid. */
export function wallMeets(plan, holes, { span, sideOf, skip = () => false }) {
  const memo = (f) => { const m = new Map(); return (w) => { if (!m.has(w)) m.set(w, f(w)); return m.get(w); }; };
  const ends = memo((w) => wallEnds(w, plan, holes)), looks = memo((w) => looksOf(w, sideOf)), size = memo(span), solid = memo((w) => !skip(w));
  const line = memo((w) => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1; return { L, u: [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L] }; });
  /** How far past its corner w goes to the face of v, when v covers the whole end of w; else null. way: 1 at b, -1 at a. */
  const face = (w, way, v) => {
    if (v === w || (v.storey || 0) !== (w.storey || 0) || !solid(v)) return null;
    const { u } = line(w), q = line(v).u, p = way > 0 ? w.b : w.a, dx = p[0] - v.a[0], dz = p[1] - v.a[1], across = way * (u[1] * q[0] - u[0] * q[1]); if (Math.abs(across) < 0.999) return null;
    const left = -Math.sign(across) * (dz * q[0] - dx * q[1]), along = dx * q[0] + dz * q[1], [s0, s1] = ends(v), h = w.t / 2, [y0, y1] = size(v), [z0, z1] = size(w);
    if (Math.abs(left) > v.t / 2 + NEAR || along - h < s0 - 0.001 || along + h > s1 + 0.001) return null;
    if (y1 < z1 - 1 || (y0 > z0 + 1 && w.storey)) return null;   // on the ground the foundation of v goes on below it
    return left - v.t / 2;
  };
  const at = (w, way) => {
    const own = way > 0 ? ends(w)[1] - line(w).L : -ends(w)[0]; let all = own, core = own; if (w.cut?.[way > 0 ? 1 : 0]) return [own, 9]; if (!solid(w)) return [all, core];   // cut askew: nothing of it lies in the other wall (round-build.js)
    for (const v of plan.wallList) {
      const far = face(w, way, v), a = looks(w), b = looks(v); if (far == null || far >= own || a.k === b.k || far < -line(w).L / 2) continue;
      const p = way > 0 ? w.b : w.a, back = [-1, 1].find((e) => { const c = e > 0 ? v.b : v.a; return Math.hypot(c[0] - p[0], c[1] - p[1]) < (w.t + v.t) / 2; });
      if (back) {   // a corner: the other one ends here too
        if (a.skin && b.skin) continue;
        if (face(v, back, w) != null && (a.rank - b.rank || plan.wallList.indexOf(v) - plan.wallList.indexOf(w)) > 0) continue;
        if (a.skin) { core = Math.min(core, far); continue; }   // its facade goes on to the corner
      }
      all = Math.min(all, far); core = Math.min(core, far);
    }
    return [all, core];
  };
  return (w) => {
    const [a0, c0] = at(w, -1), [a1, c1] = at(w, 1), { L } = line(w), now = [-a0, L + a1], was = ends(w), short = now[0] > was[0] + 0.001 || now[1] < was[1] - 0.001;
    /** The pieces of the wall as they were if it had not given way. a: where it begins in metres, u: its direction. */
    const whole = (parts, a, u) => (!short ? parts : parts.map((d) => {
      if (d.p?.length !== 24) return d;
      const p = d.p.slice(); for (let i = 0; i < 24; i += 3) { const s = (p[i] / 100 - a[0]) * u[0] + (p[i + 2] / 100 - a[1]) * u[1], e = [0, 1].find((j) => Math.abs(s - now[j]) < 0.011); if (e != null) for (const j of [0, 1]) p[i + j * 2] = Math.round(p[i + j * 2] + u[j] * (was[e] - now[e]) * 100 + 1e-6); }
      return { ...d, p };
    }));
    return { ends: now, core: [-c0, L + c1], short, whole };
  };
}
