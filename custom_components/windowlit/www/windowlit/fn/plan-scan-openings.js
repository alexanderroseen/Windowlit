// A cut through both wall faces distinguishes an actual opening from a recess.
// Only infer rectangles with matching jambs and level heads. A floor gap is a
// passage: a scan cannot tell us whether it has a door, or which way it swings.
const EPS = 0.035;
const near = (a, b) => Math.abs(a - b) <= EPS;

function faces(triangles, wall, floor, ux, uz, length) {
  const [x, z] = wall.a, sides = [[], []], half = wall.t / 2;
  for (let i = 0; i < triangles.length; i += 9) {
    const distance = j => (triangles[j + 2] - z) * ux - (triangles[j] - x) * uz;
    const d = distance(i), side = d < 0 ? -half : half;
    if (!near(d, side) || !near(distance(i + 3), side) || !near(distance(i + 6), side)) continue;
    const point = j => [(triangles[j] - x) * ux + (triangles[j + 2] - z) * uz, triangles[j + 1] - floor];
    const a = point(i), b = point(i + 3), c = point(i + 6);
    if (Math.max(a[0], b[0], c[0]) < 0 || Math.min(a[0], b[0], c[0]) > length) continue;
    sides[d < 0 ? 0 : 1].push([a, b, c]);
  }
  return sides;
}

// Intersect the projected triangles with a horizontal or vertical line and
// merge the covered intervals. Tiny cracks between triangles are not gaps.
function coverage(face, axis, at) {
  const spans = [], other = 1 - axis;
  for (const tri of face) {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < 3; i++) {
      const a = tri[i], b = tri[(i + 1) % 3];
      if ((a[axis] > at) === (b[axis] > at)) continue;
      const t = (at - a[axis]) / (b[axis] - a[axis]), v = a[other] + (b[other] - a[other]) * t;
      lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    if (hi - lo > 0.0001) spans.push([lo, hi]);
  }
  const merged = [];
  for (const [lo, hi] of spans.sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && lo <= last[1] + EPS) last[1] = Math.max(last[1], hi);
    else merged.push([lo, hi]);
  }
  return merged;
}

function gaps(face, y, length) {
  const spans = coverage(face, 1, y), result = [];
  for (let i = 1; i < spans.length; i++) {
    const lo = spans[i - 1][1], hi = spans[i][0];
    if (lo > 0 && hi < length && hi - lo >= 0.4 && hi - lo <= 5) result.push([lo, hi]);
  }
  return result;
}

function vertical(sides, lo, hi, y) {
  let bottom, top;
  for (const side of sides) for (const fraction of [0.2, 0.5, 0.8]) {
    const spans = coverage(side, 0, lo + (hi - lo) * fraction);
    const head = spans.findIndex(([a]) => a > y);
    if (head < 0) return null;
    const low = head ? spans[head - 1][1] : 0, high = spans[head][0];
    if (low >= y || low < -EPS || high - low < 0.35 || high > 5) return null;
    if (top != null && (!near(low, bottom) || !near(high, top))) return null;
    bottom = low; top = high;
  }
  if (bottom < 0.15 && top < 1.8) return null;
  return { bottom: Math.max(0, bottom), height: top - Math.max(0, bottom) };
}

export function scanOpenings(triangles, walls, floor, known) {
  const found = [];
  // Bound the extra work on detailed scans. Keep the existing room import in that case.
  if (walls.length * triangles.length / 9 > 12000000) return found;
  for (const wall of walls) {
    const dx = wall.b[0] - wall.a[0], dz = wall.b[1] - wall.a[1], length = Math.hypot(dx, dz);
    if (length < 0.5 || !(wall.t >= 0.05)) continue;
    const ux = dx / length, uz = dz / length;
    const sides = faces(triangles, wall, floor, ux, uz, length);
    if (sides.some(s => !s.length || s.length > 30000)) continue;
    const point = s => [wall.a[0] + ux * s, wall.a[1] + uz * s];
    for (const y of [1.21, 0.61, 1.71]) {
      const [front, back] = sides.map(side => gaps(side, y, length));
      if (front.length > 32 || back.length > 32) continue;
      for (const [lo, hi] of front) {
        if (!back.some(([a, b]) => near(a, lo) && near(b, hi))) continue;
        const [x, z] = point((lo + hi) / 2);
        if ([...known, ...found].some(h => Math.hypot(x - (h.a[0] + h.b[0]) / 2, z - (h.a[1] + h.b[1]) / 2) < 0.15)) continue;
        const span = vertical(sides, lo, hi, y);
        if (!span) continue;
        found.push({ type: span.bottom < 0.15 ? "opening" : "window", a: point(lo), b: point(hi),
          width: hi - lo, angle: Math.atan2(uz, ux), height: span.height, bottom: floor + span.bottom });
        if (found.length + known.length >= 400) return found;
      }
    }
  }
  return found;
}
