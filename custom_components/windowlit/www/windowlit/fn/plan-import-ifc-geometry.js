// Right-handed IFC frames in file units. The drawing flips Y only at the boundary.
import { list } from "./plan-import-ifc-step.js";
const MOST = 20000;   // faces of one body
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
    } else if (["ARBITRARYCLOSEDPROFILEDEF","ARBITRARYPROFILEDEFWITHVOIDS"].includes(type(profile))) outline = curve(at);
    if (!outline || outline.length < 3 || !(length > 0)) return;
    const p = outline.map(q => point(base, q));
    if (Math.hypot(...sub(p[0], p.at(-1))) < 1e-7) p.pop();
    const rise = point(compose(m, frame(position)), normal(xyz(direction)).map(n => n * length), true);
    const voids = list(type(profile) === "ARBITRARYPROFILEDEFWITHVOIDS" && args(profile)[3]).map(c => curve(c).map(q => point(base, q))).filter(q => q.length > 3 && q.every(valid));
    if (p.length >= 3 && p.every(valid) && valid(rise)) return { p, rise, base, ...(voids.length ? { voids } : {}) };
  }
  /** What cuts the top of a wall: a plane that leans, with all above it taken away, and where along the wall it does so. */
  function cutter(id, m) {
    const [surface, agrees, position, boundary] = args(id);
    if (type(surface) !== "PLANE" || !["HALFSPACESOLID","POLYGONALBOUNDEDHALFSPACE"].includes(type(id))) return;
    const plane = compose(m, frame(args(surface)[0])), n = plane[3].map(x => x * (agrees === ".F." ? -1 : 1));
    if (n[2] > -.05) return;   // what it takes away is not above it
    const ring = boundary && curve(boundary), back = ring && inverse(compose(m, frame(position)));
    const over = q => { const [x,y] = point(back,q); let on = false; ring.forEach((a,i) => { const b = ring[(i+1) % ring.length]; if ((a[1] > y) !== (b[1] > y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) on = !on; }); return on; };
    return q => ring && !over(q) ? Infinity : plane[0][2] - ((q[0]-plane[0][0])*n[0] + (q[1]-plane[0][1])*n[1]) / n[2];
  }
  /** The faces of a body, each as its corners. */
  function faces(id, m) {
    const a = args(id);
    let out = [];
    if (type(id) === "FACETEDBREP") out = list(args(a[0])[0]).slice(0,MOST).map(face => list(args(args(list(args(face)[0]).find(b => type(b) === "FACEOUTERBOUND") || list(args(face)[0])[0])[0])[0]).map(xyz));
    else {
      const p = list(args(a[0])[0]), rows = type(id) === "TRIANGULATEDFACESET" ? list(a[3]) : list(a[2]).map(f => list(args(f)[0]));
      out = rows.slice(0,MOST).map(f => f.map(i => p[i-1]));
    }
    return out.filter(f => f.length > 2).map(f => { if (!f.every(valid)) throw new RangeError(); return f.map(q => point(m, q)); });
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
        case "BOOLEANRESULT":
        case "BOOLEANCLIPPINGRESULT":
          visit(a[1], transform, axis, depth + 1);
          if (!axis && a[0] === ".DIFFERENCE." && type(product).startsWith("WALL")) { const c = cutter(a[2], transform); if (c) (result.cuts ||= []).push(c); }
          break;
        case "FACETEDBREP":
        case "TRIANGULATEDFACESET":
        case "POLYGONALFACESET":
          if (!axis && ["SPACE","OPENINGELEMENT"].includes(type(product))) (result.faces ||= []).push(...faces(id, transform));
          break;
        case "EXTRUDEDAREASOLID":
          if (!axis) {
            // A roof slope needs one face. A wall or room needs its complete outline.
            if (result.body && ["ROOF","SLAB"].includes(type(product))) break;
            if (result.body) throw new RangeError();
            const body = solid(id, transform);
            result.body = body && type(product).startsWith("WALL") && Math.abs(body.rise[2]) < 1e-6*Math.hypot(...body.rise) ? standing(body) : body;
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
      else if (label === "footprint" && type(product) === "SPACE") for (const set of list(args(id)[3])) for (const c of type(set) === "GEOMETRICCURVESET" ? list(args(set)[0]) : [set]) {
        const ring = curve(c).map(q => point(m, q));
        if (ring.length > 3 && ring.every(valid) && Math.hypot(...sub(ring[0], ring.at(-1))) < 1e-7) result.outline ||= ring.slice(0,-1);
      }
    }
    if (!result.body && result.faces?.length) { const body = footprint(result.faces); if (body) result.foot = body; }
    return result;
  }
  return { shape, placement, xyz };
}

/** The outline of the lowest level side of a body made of flat faces, or null: how a room, or an opening in a floor, lies when a program writes it as faces. */
function footprint(faces) {
  const all = faces.flat(), low = Math.min(...all.map(q => q[2])), high = Math.max(...all.map(q => q[2])), near = (high-low)/50;
  if (!(high > low)) return null;
  // the sides that only one of its faces has go round it, also when it is cut into triangles
  const key = q => q.slice(0,2).map(n => Math.round(n/(high-low)*1e4)).join(), sides = new Map();
  for (const f of faces) if (f.every(q => q[2]-low < near)) f.forEach((a,i) => {
    const b = f[(i+1) % f.length], [p,q] = [key(a),key(b)];
    if (p === q) return;
    if (sides.has(q+"|"+p)) sides.delete(q+"|"+p); else sides.set(p+"|"+q,[a,b,q]);
  });
  const from = new Map(), rings = [];
  for (const [k,s] of sides) from.set(k.split("|")[0],s);
  while (from.size) {
    const ring = [], [first] = from.keys();
    let k = first;
    while (from.has(k)) { const s = from.get(k); from.delete(k); ring.push(s[0]); k = s[2]; }
    if (k !== first) return null;
    rings.push(ring);
  }
  const size = p => Math.abs(p.reduce((s,a,i) => { const b = p[(i+1) % p.length]; return s + a[0]*b[1] - b[0]*a[1]; },0));
  const ring = rings.sort((a,b) => size(b)-size(a))[0];
  if (!ring) return null;
  const p = ring.filter((q,i) => { const a = ring[(i+ring.length-1) % ring.length], b = ring[(i+1) % ring.length], v = sub(b,a), w = sub(q,a); return Math.abs(v[0]*w[1]-v[1]*w[0]) > 1e-4*Math.hypot(v[0],v[1])*(high-low); });
  return p.length > 2 ? { p: p.map(([x,y]) => [x,y,low]), rise: [0,0,high-low], base: identity } : null;
}
/** A wall drawn from the front and made as thick as it is: turned into the outline it stands on, with how high it reaches over each place. */
function standing({ p, rise }) {
  const thick = Math.hypot(...rise), v = normal(rise), u = cross(v,Z), S = p.map(q => dot(q,u)), l = Math.min(...S), r = Math.max(...S), low = Math.min(...p.map(q => q[2])), high = Math.max(...p.map(q => q[2])), o = dot(p[0],v);
  const at = (s,d) => [u[0]*s+v[0]*(o+d),u[1]*s+v[1]*(o+d),low];
  return { p: [at(l,0),at(r,0),at(r,thick),at(l,thick)], rise: [0,0,high-low], base: [at(l,0),u,v,Z], top: q => {
    const s = Math.min(r,Math.max(l,dot(q,u))); let z = low;
    p.forEach((a,i) => { const b = p[(i+1) % p.length], [f,g] = [S[i],S[(i+1) % p.length]]; if (Math.min(f,g)-1e-9*thick <= s && Math.max(f,g)+1e-9*thick >= s) z = Math.max(z,Math.abs(g-f) < 1e-9*thick ? Math.max(a[2],b[2]) : a[2]+(b[2]-a[2])*(s-f)/(g-f)); });
    return z;
  } };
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
