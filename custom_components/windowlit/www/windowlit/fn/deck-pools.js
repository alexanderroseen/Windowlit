// All geometry here is in the model's centimetres. Cut the actual triangles,
// including both faces and the fascia where a pool crosses the deck edge.
import { drawerY, triangles } from "./planbuild.js";

const EPS = 1e-7;
const cross = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
const area = p => p.reduce((sum, a, i) => sum + cross([0, 0], a, p[(i + 1) % p.length]), 0);
const up = p => area(p) < 0 ? p.slice().reverse() : p;
const horizontal = ([x, , z]) => [x, z];

function cutters(p) {
  if (p.every((a, i) => cross(a, p[(i + 1) % p.length], p[(i + 2) % p.length]) >= -EPS)) return [p];
  const idx = triangles(p), out = [];
  for (let i = 0; i < idx.length; i += 3) out.push(up(idx.slice(i, i + 3).map(j => p[j])));
  return out;
}

// Clip against a convex opening. Keep the outside of each half-plane once.
// Return the original polygon if the opening never reaches its interior.
function subtract(poly, hole) {
  let rest = poly;
  const kept = [];
  for (let i = 0; i < hole.length; i++) {
    const a = hole[i], b = hole[(i + 1) % hole.length];
    const dist = rest.map(q => cross(a, b, horizontal(q)));
    if (dist.every(v => v <= EPS)) return [poly];
    if (dist.every(v => v >= -EPS)) continue;
    const inside = [], outside = [];
    rest.forEach((v, j) => {
      const k = (j + 1) % rest.length, s = dist[j], e = dist[k];
      if (s >= -EPS) inside.push(v);
      if (s <= EPS) outside.push(v);
      if ((s > EPS && e < -EPS) || (s < -EPS && e > EPS)) {
        const q = v.map((x, l) => x + (rest[k][l] - x) * s / (s - e));
        inside.push(q); outside.push(q);
      }
    });
    if (outside.length >= 3) kept.push(outside);
    rest = inside;
  }
  return kept;
}

function cut(part, holes) {
  const p = [], i = [];
  let changed = false;
  for (let j = 0; j < part.i.length; j += 3) {
    const face = part.i.slice(j, j + 3).map(n => part.p.slice(3 * n, 3 * n + 3));
    let pieces = [face];
    for (const hole of holes) pieces = pieces.flatMap(q => subtract(q, hole));
    if (pieces[0] !== face) changed = true;
    for (const piece of pieces) {
      const n = p.length / 3;
      for (const v of piece) p.push(...v);
      for (let k = 2; k < piece.length; k++) i.push(n, n + k - 1, n + k);
    }
  }
  return changed ? { ...part, p, i } : part;
}

// Mitres share their two endpoints with the next piece, including on round pools.
function coping(ring, top, bottom) {
  const normals = ring.map(([x, z], i) => {
    const [a, b] = ring[(i + 1) % ring.length], length = Math.hypot(a - x, b - z);
    return [(z - b) / length, (a - x) / length];
  });
  const ends = ring.map(([x, z], i) => {
    const [a, b] = normals[(i + ring.length - 1) % ring.length], [c, d] = normals[i];
    const w = 15 / Math.max(0.5, 1 + a * c + b * d);
    return [1, -1].map(s => [x + s * (a + c) * w, z + s * (b + d) * w]);
  });
  return ends.map(([a, b], i) => {
    const [c, d] = ends[(i + 1) % ends.length];
    return { m: "tiles", ...drawerY([a, b, d, c], bottom, top + 2) };
  });
}

function drawnPool(pool, ring, top, level) {
  const water = top - Math.min(4, (top - level) / 2);
  const p = ring.flatMap(([x, z]) => [x, water, z]);
  const i = triangles(ring);
  return { ...pool, d: [{ m: "water", p, i }] };
}

function placedPool(pool, top, level) {
  // The catalogue model has a base, a rim, a water plate and an optional cover.
  const ys = pool.d.flatMap(part => part.p.filter((_, j) => j % 3 === 1));
  const low = Math.min(...ys), high = Math.max(...ys);
  const rim = high - (pool.d.some(q => q.r === "q1") ? 3 : 0);
  const water = top - Math.min(4, (top - level) / 2);
  const lift = y => y >= rim - EPS ? top + 2 + y - rim :
    Math.abs(y - (low + (rim - low) * 0.8)) < 1.2 ? water - 1 + y - (low + (rim - low) * 0.8) : top + 2 + y - rim;
  return { ...pool, d: pool.d.map(q => ({ ...q, p: q.p.map((v, j) => j % 3 === 1 ? lift(v) : v) })) };
}

function baseRing(o) {
  const p = o.d[0].p, points = new Map();
  let bottom = Infinity;
  for (let j = 1; j < p.length; j += 3) bottom = Math.min(bottom, p[j]);
  for (let j = 0; j < p.length; j += 3) if (p[j + 1] === bottom) {
    const a = [p[j], p[j + 2]];
    points.set(a.join(), a);
  }
  const ring = [...points.values()], mean = j => ring.reduce((s, v) => s + v[j], 0) / ring.length;
  const x = mean(0), z = mean(1), angle = v => Math.atan2(v[1] - z, v[0] - x);
  return ring.sort((a, b) => angle(a) - angle(b));
}

// A narrow boardwalk with both ends on dry land crosses the water.
// Project onto its long axis so the same test works after rotation.
function spansWater(deck, ring) {
  const part = deck.d[0];
  if (deck.deck || part?.p.length !== 12) return false;   // the boards of a deck with four corners (planbuild-ground.js)
  const corners = [0, 3, 6, 9].map(j => [part.p[j], part.p[j + 2]]);
  const [x, z] = corners[0];
  for (const [a, b] of [corners[1], corners[3]]) {
    const length = Math.hypot(a - x, b - z);
    if (!length) continue;
    const c = (a - x) / length, s = (b - z) / length;
    const along = ([u, v]) => (u - x) * c + (v - z) * s;
    const across = ([u, v]) => (v - z) * c - (u - x) * s;
    const sides = corners.map(across);
    const width = Math.max(...sides) - Math.min(...sides);
    if (width > 200 || length < 2 * width) continue;
    if (ring.every(q => along(q) > 0 && along(q) < length) &&
        Math.min(...ring.map(across)) < Math.min(...sides) &&
        Math.max(...ring.map(across)) > Math.max(...sides)) return true;
  }
  return false;
}

const original = new WeakMap();

// Replace objects in the new layer only. Moving or hiding a placed pool restores
// the previous boards without altering the plan or the source furniture model.
export function insetPools(objects, drawn, items, level) {
  const pools = [], decks = [], index = new Map();
  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i] = original.get(objects[i]) || objects[i];
    index.set(obj.n, i);
    if (/^dack_[a-zA-Z0-9-]+$/.test(obj.n) || obj.deck) {
      let top = -Infinity;
      for (const q of obj.d) for (let j = 1; j < q.p.length; j += 3) top = Math.max(top, q.p[j]);
      decks.push({ obj, top, i });
    }
    const coords = drawn.get(obj.n);
    if (!coords && items[obj.n]?.type !== "pool") continue;
    const p = coords || baseRing(obj);
    const ring = up(p.filter(([x, z], k) => {
      const [a, b] = p[(k + 1) % p.length];
      return x !== a || z !== b;
    }));
    if (ring.length >= 3 && area(ring) > EPS) pools.push({ obj, ring, i, placed: !coords });
  }
  const put = (i, o) => {
    if (!drawn.size) original.set(o, original.get(objects[i]) || objects[i]);
    objects[i] = o;
  };
  for (const { obj, ring, i, placed } of pools) {
    const holes = cutters(ring);
    let top = -Infinity;
    for (const deck of decks) {
      if (!placed && spansWater(deck.obj, ring)) continue;
      const current = objects[deck.i];
      if (placed && items[obj.n].y * 100 > deck.top + 10) continue;
      const parts = current.d.map(q => cut(q, holes));
      if (parts.every((q, k) => q === current.d[k])) continue;
      top = Math.max(top, deck.top);
      put(deck.i, { ...current, d: parts.filter(q => q.i.length) });
      const rails = index.get(current.n.replace(/^dack_/, "racke_"));
      if (!current.deck && rails != null) {
        const rail = objects[rails];
        put(rails, { ...rail, d: rail.d.map(q => cut(q, holes)).filter(q => q.i.length) });
      }
    }
    if (!Number.isFinite(top)) continue;
    if (placed) put(i, placedPool(obj, top, level));
    else {
      put(i, drawnPool(obj, ring, top, level));
      const j = index.get(obj.n.replace("mark_pool_", "mark_kant_"));
      put(j, { ...objects[j], d: coping(ring, top, Math.min(top - 10, level)) });
    }
  }
}
