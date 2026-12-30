// Right-handed IFC frames in file units. The drawing flips Y only at the boundary.
import { list } from "./plan-import-ifc-step.js";
const zero = [0, 0, 0], X = [1, 0, 0], Z = [0, 0, 1];
const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
const normal = p => p.map(n => n / Math.hypot(...p));
const identity = [zero, X, [0, 1, 0], Z];
export const dot = (p, q) => p.reduce((n, x, i) => n + x*q[i], 0);
export const sub = (p, q) => p.map((n, i) => n - q[i]);
export const point = ([o, u, v, w], [x, y, z = 0], vector = false) =>
  o.map((n, i) => (vector ? 0 : n) + x*u[i] + y*v[i] + z*w[i]);
const compose = (a, b) => b.map((p, i) => point(a, p, i > 0));
function inverse([o, ...axes]) {
  return [axes.map(p => -dot(o, p)), ...o.map((_, i) => axes.map(p => p[i]))];
}
const valid = p => Array.isArray(p) && (p.length === 2 || p.length === 3) && p.every(Number.isFinite);
export function geometry({ args, type }) {
  const xyz = id => {
    const p = args(id)[0];
    if (!valid(p)) throw new RangeError();
    return [p[0], p[1], p[2] ?? 0];
  };
  function frame(id) {
    if (!id) return identity;
    const [origin, axis, ref] = args(id), flat = type(id) === "AXIS2PLACEMENT2D";
    const z = !flat && axis ? normal(xyz(axis)) : Z, dir = flat ? axis : ref;
    const y = normal(cross(z, dir ? xyz(dir) : X));
    return [xyz(origin), cross(y, z), y, z];
  }
  const placed = new Map();
  function placement(id, depth = 0) {
    if (!id) return identity;
    if (placed.has(id)) return placed.get(id);
    if (depth > 64 || type(id) !== "LOCALPLACEMENT") throw new RangeError();
    const [parent, relative] = args(id);
    if (!relative) throw new RangeError();
    const m = compose(placement(parent, depth + 1), frame(relative));
    placed.set(id, m);
    return m;
  }
  function curve(id) {
    const [points, segments] = args(id);
    if (type(id) === "POLYLINE") return list(points).map(xyz);
    if (type(id) === "INDEXEDPOLYCURVE") {
      const p = list(args(points)[0]);
      const path = segments ? list(segments).flat().map(i => p[i - 1]) : p;
      return path.every(valid) ? path : [];
    }
    return [];
  }
  function solid(id, m) {
    const [profile, position, direction, length] = args(id), [, , at, w, d] = args(profile);
    let base = compose(m, frame(position)), outline;
    if (type(profile) === "RECTANGLEPROFILEDEF" && w > 0 && d > 0) {
      base = compose(base, frame(at));
      outline = [[-w/2,-d/2], [w/2,-d/2], [w/2,d/2], [-w/2,d/2]];
    } else if (type(profile) === "ARBITRARYCLOSEDPROFILEDEF") outline = curve(at);
    if (!outline || outline.length < 3 || !(length > 0)) return;
    const p = outline.map(q => point(base, q));
    if (Math.hypot(...sub(p[0], p.at(-1))) < 1e-7) p.pop();
    const rise = point(compose(m, frame(position)), normal(xyz(direction)).map(n => n * length), true);
    if (p.length >= 3 && p.every(valid) && valid(rise)) return { p, rise, base };
  }
  function shape(product) {
    const [, , , , , place, rep] = args(product), m = placement(place), result = { m };
    let budget = 1024;
    function visit(id, transform, axis, depth) {
      if (depth > 32 || --budget < 0) throw new RangeError();
      const a = args(id);
      switch (type(id)) {
        case "SHAPEREPRESENTATION":
          for (const child of list(a[3])) visit(child, transform, axis, depth + 1);
          break;
        case "MAPPEDITEM": {
          const [origin, source] = args(a[0]), [x,y,o,k,z] = args(a[1]);
          const op = type(a[1]), factors = [k,k,k];
          if (!origin || !source || !["CARTESIANTRANSFORMATIONOPERATOR3D","CARTESIANTRANSFORMATIONOPERATOR3DNONUNIFORM"].includes(op)) throw new RangeError();
          if (op.endsWith("NONUNIFORM")) {
            factors[1] = args(a[1])[5] ?? k;
            factors[2] = args(a[1])[6] ?? k;
          }
          if (factors.some(v => v != null && !(v > 0))) throw new RangeError();
          const axes = [x,y,z].map((dir, i) => (dir ? normal(xyz(dir)) : identity[i+1]).map(n => n * (factors[i] ?? 1)));
          visit(source, compose(transform, compose([xyz(o), ...axes], inverse(frame(origin)))), axis, depth + 1);
          break;
        }
        case "BOOLEANCLIPPINGRESULT":
          visit(a[1], transform, axis, depth + 1);
          break;
        case "EXTRUDEDAREASOLID":
          if (!axis) {
            // A roof slope needs one face. A wall or room needs its complete outline.
            if (result.body && ["ROOF","SLAB"].includes(type(product))) break;
            if (result.body) throw new RangeError();
            result.body = solid(id, transform);
          }
          break;
        default:
          if (axis) {
            const path = curve(id).map(q => point(transform, q));
            if (path.length === 2 && path.every(valid)) result.axis = path;
          }
      }
    }
    for (const id of list(args(rep)[2])) {
      const label = String(args(id)[1] || "Body").toLowerCase();
      if (label === "axis" || label === "body") visit(id, m, label === "axis", 0);
    }
    return result;
  }
  return { shape, placement, xyz };
}

// Project a prismatic outline onto its longest edge, or onto the explicit wall axis.
export function span(p, axis) {
  let edge = axis ? sub(axis[1], axis[0]) : [0, 0];
  if (!axis) p.forEach((q, i) => {
    const e = sub(p[(i+1) % p.length], q);
    if (Math.hypot(...e) > Math.hypot(...edge)) edge = e;
  });
  const u = normal([edge[0], edge[1], 0]), v = cross(Z, u);
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
  for (const q of p) {
    const x = dot(q, u), y = dot(q, v);
    l = Math.min(l,x); r = Math.max(r,x); b = Math.min(b,y); t = Math.max(t,y);
  }
  const at = x => point([zero, u, v, Z], [x, (b+t)/2, p[0][2]]);
  return { axis: [at(l), at(r)], center: at((l+r)/2), width: r-l, depth: t-b };
}
