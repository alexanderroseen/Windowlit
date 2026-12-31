// All positions in drawing metres. Furniture dimensions (m) are catalogue centimetres.
import { axes } from "./wall-surfaces.js";
import { inRing } from "./room-at.js";
import { bodyIn, floorOf, storeyAt } from "./storey-heights.js";
import { doorLik } from "./opening-type.js";
import { boxes } from "./plan-furniture.js";
import { arcOf, nearest, openingAt } from "./wall-arc.js";

const add = (a, u, k = 1) => [a[0] + k * u[0], a[1] + k * u[1]];
const sub = (a, b) => add(a, b, -1);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const length = a => Math.hypot(...a);
const unit = a => a.map(x => x / (length(a) || 1));
const level = v => v.storey || 0;
const project = (p, a, b) => {
  const d = sub(b, a);
  return add(a, d, Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1))));
};
const edges = p => p.map((a, i) => [a, p[(i + 1) % p.length]]);
const origin = [0, 0];
/** inRing, but what is outside the box round the room is not counted corner by corner. */
function ring(p) {
  const [x0, z0] = [0, 1].map(k => Math.min(...p.map(v => v[k])) - 1e-6), [x1, z1] = [0, 1].map(k => Math.max(...p.map(v => v[k])) + 1e-6);
  return (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inRing(p, x, z);
}

function pieces(plan, types) {
  return (plan.furniture || []).flatMap((f, index) => {
    const t = types[f.type] || {}, [w, d, h] = (f.m || []).map(x => x / 100);
    if (!(w > 0 && d > 0) || h <= .06 || /rug$|doormat$|^tiles$/i.test(f.type) ||
        [t.modeKey, t.mount, f.mount].some(v => v === "roof" || v === "ceiling") || f.hidden) return [];
    const body = bodyIn(plan, f), storey = f.storey ?? storeyAt(body, f.y || 0);
    const low = (f.y ?? floorOf(body, storey)) - floorOf(body, storey) +
      (t.mount === "wall" ? (t.upDrawn || 0) / 100 : 0);
    const { ax, az } = axes(f.aimDir);
    return boxes({ ...f, w, d }).map(b => {
      const centre = [b.x, b.z], point = (i, j) => add(add(centre, ax, i * b.w / 2), az, j * b.d / 2);
      const p = /^(round|ball)/i.test(f.type)
        ? Array.from({ length: 32 }, (_, i) => point(Math.cos(i * Math.PI / 16), Math.sin(i * Math.PI / 16)))
        : [point(-1,-1), point(1,-1), point(1,1), point(-1,1)];
      return { p, centre, reach: Math.max(...p.map(v => length(sub(v, centre)))), index, item: f, storey, low, high: low + (h || 1), pad: 0,
        landing: f.type === "stairs" ? add(point(0, 1), az, .02) : null };
    });
  });
}

// Clip to the quadrant swept by the leaf, then test the nearest point of each
// remaining edge against the true radius. Even a small contact between poses counts.
function strikes(p, { a, u, n, width }) {
  let poly = p.map(q => [dot(sub(q, a), u), dot(sub(q, a), n)]);
  for (const k of [0, 1]) {
    const next = [];
    for (const [v, w] of edges(poly)) {
      if (v[k] > 0) next.push(v);
      if ((v[k] > 0) !== (w[k] > 0)) next.push(add(v, sub(w, v), v[k] / (v[k] - w[k])));
    }
    poly = next;
  }
  return edges(poly).some(([v, w]) => length(project(origin, v, w)) < width - 1e-6);
}

function gap(x, y) {
  const limit = .8 + x.pad + y.pad;
  if (x.p.some((_, k) => k < 2 && Math.abs(x.centre[k] - y.centre[k]) > x.size[k] + y.size[k] + limit)) return { width: Infinity };
  let best = Infinity, a, b;
  for (const [v, w] of x.lines) for (const [p, q] of y.lines) {
    const d = sub(w, v), e = sub(q, p), n = [-d[1], d[0]], den = dot(e, n);
    if (den) {
      const t = dot(sub(v, p), n) / den;
      if (t >= 0 && t <= 1) {
        const c = add(p, e, t), s = dot(sub(c, v), d);
        if (s >= 0 && s <= dot(d, d)) return { a: c, b: c, width: 0 };
      }
    }
    for (const [i, j] of [[v, project(v, p, q)], [project(p, v, w), p]]) {
      const dist = length(sub(j, i));
      if (dist < best) { best = dist; a = i; b = j; }
    }
  }
  const u = unit(sub(b, a));
  return { from: a, to: b, a: add(a, u, x.pad), b: add(b, u, -y.pad), width: Math.max(0, best - x.pad - y.pad) };
}

// Grow obstacles evenly until they touch. A chain only obstructs a route when
// it closes a loop around some but not all entrances. Track ray crossing parity
// to each entrance along the union forest. The first such loop gives the width
// of the widest remaining route, including detours, without a raster tolerance.
// The next loop counts when it parts entrances that still could reach each other.
function bottleneck(nodes, targets) {
  const links = [], parent = nodes.map((_, i) => i), bits = nodes.map(() => 0n);
  for (const [i, x] of nodes.entries()) {
    x.lines = edges(x.p);
    x.size = x.centre.map((c, k) => Math.max(...x.p.map(p => Math.abs(p[k] - c))));
    for (let j = 0; j < i; j++) {
      const y = nodes[j], g = gap(x, y);
      if (g.width < .8 - 1e-8) links.push({ i, j, ...g });
    }
  }
  function root(i) {
    const up = parent[i];
    if (up !== i) { parent[i] = root(up); bits[i] ^= bits[up]; }
    return parent[i];
  }
  const all = (1n << BigInt(targets.length)) - 1n, out = [];
  let together = targets.map(() => "");
  for (const link of links.sort((a, b) => a.width - b.width)) {
    const { i, j, a, b } = link, x = nodes[i], y = nodes[j], l = root(i), r = root(j);
    let mask = bits[i] ^ bits[j];
    const path = [x.centre, link.from || a, link.to || b, y.centre];
    for (let k = 0; k < targets.length; k++) {
      const [u, v] = targets[k];
      for (let s = 1; s < path.length; s++) {
        const [ax, az] = path[s-1], [bx, bz] = path[s];
        if ((az > v) !== (bz > v) && u < ax + (bx-ax) * (v-az) / (bz-az)) mask ^= 1n << BigInt(k);
      }
    }
    if (l !== r) { parent[l] = r; bits[l] = mask; }
    else if (mask && mask !== all) {
      const apart = together.map((t, k) => t + ((mask >> BigInt(k)) & 1n));
      if (new Set(apart).size > new Set(together).size) { together = apart; out.push({ a, b, width: link.width, between: [x.item, y.item] }); }
    }
  }
  return out;
}

export function roomToMove(plan, types = {}) {
  const out = [], walls = plan.wallList || [], rooms = plan.room || [], items = pieces(plan, types);
  const doors = [], rings = new Map(rooms.map(r => [r, ring(r.p)]));
  for (const o of plan.openings || []) {
    const w = walls.find(v => v.id === o.wall);
    if (!w || !doorLik(o.type)) continue;
    const bent = arcOf(w) ? openingAt(w, o) : null, axis = bent ? bent.u : unit(sub(w.b, w.a)), centre = bent ? bent.p : add(w.a, axis, o.pos), storey = level(w);
    const u = o.handle === "start" ? axis.map(v => -v) : axis;
    const n = [-axis[1], axis[0]].map(v => v * (o.out === -1 ? -1 : 1));
    const a = add(centre, u, -o.width / 2), sweep = { a, u, n, width: o.width };
    const near = rooms.filter(r => level(r) === storey && [1,-1].some(s => rings.get(r)(...add(centre, n, s * ((w.t || 0) / 2 + .03)))));
    doors.push({ o, centre, near, n });
    if (o.type !== "door" || o.passage || o.hingeSide === "slide") continue;
    const hit = new Set();
    for (const q of items) {
      if (q.storey !== storey || q.low >= (o.height || 2.1) || q.high <= 0 || hit.has(q.index) || Math.hypot(q.centre[0] - a[0], q.centre[1] - a[1]) > o.width + q.reach || !strikes(q.p, sweep)) continue;
      hit.add(q.index);
      out.push({ kind: "swing", storey, door: o, item: q.item, room: near.find(r => rings.get(r)(...add(centre, n, (w.t || 0) / 2 + .03))) || near[0], ...sweep });   // the room it opens into, as in openingName
    }
  }
  for (const room of rooms) {
    const storey = level(room), here = items.filter(q => q.storey === storey && q.low < 1.9 && q.high > 0 && rings.get(room)(...q.centre));
    const entries = doors.filter(d => d.near.includes(room));
    if (!entries.length) continue;
    const targets = here.filter(q => q.landing && inRing(room.p, ...q.landing)).map(q => q.landing);
    const border = edges(room.p).map(([a,b]) => {
      const centre = add(a, sub(b,a), .5);
      const wall = walls.find(w => level(w) === storey && [a,b].every(v => arcOf(w) ? nearest(w, v).d < .02 : length(sub(v, project(v, w.a, w.b))) < .01));
      return { centre, p: [a,b], pad: (wall?.t || 0) / 2, item: wall || { a,b } };
    });
    for (const d of entries) {
      const n = d.n;
      const p = [1,-1].map(s => add(d.centre, n, s * .02)).find(v => inRing(room.p, ...v));
      if (p) targets.push(p);
    }
    if (targets.length < 2) continue;
    // A dining chair can be tucked in. Keep it in the door check, but do
    // not treat its pulled-out position beside a table as a fixed barrier.
    const fixed = here.filter(q => !/^(?!arm).*chair$|^barstool$/i.test(q.item.type) ||
      !here.some(t => /table|desk|island/i.test(t.item.type) && edges(t.p).some(([a,b]) =>
        length(sub(q.centre, project(q.centre, a, b))) <= Math.max(...q.item.m.slice(0,2)) / 200 + .2)));
    for (const g of bottleneck([...border, ...fixed], targets)) out.push({ kind: "passage", storey, room, doors: entries.map(d => d.o), ...g });
  }
  return out;
}
