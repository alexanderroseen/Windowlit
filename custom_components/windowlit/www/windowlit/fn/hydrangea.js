/** A hydrangea: upright canes from the ground, large leaves in pairs May–October and big flower heads June–October, only bare canes in winter.
 *  `head` is "globe" (smooth and mophead hydrangeas) or "cone" (panicle hydrangeas). Returns { wood, snow, leaf, leaf2, flower, flower2 }
 *  as geometries (position and normal), so the caller can merge them per material. */
export function hydrangea(THREE, { rnd, h, w = 0, month, head = "globe" }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), out = { wood: [], snow: [], leaf: [], leaf2: [], flower: [], flower2: [] }, TAU = 2 * Math.PI;
  const tri = (to, a, b, c) => to.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const limb = (to, a, b, ra, rb, n = 4) => {
    const d = b.clone().sub(a).normalize(), u = V(d.y, -d.x, 0.01).normalize(), q = d.clone().cross(u);
    const at = (p, r, i) => p.clone().addScaledVector(u, Math.cos(i / n * TAU) * r).addScaledVector(q, Math.sin(i / n * TAU) * r);
    for (let i = 0; i < n; i++) { const a0 = at(a, ra, i), a1 = at(a, ra, i + 1), b0 = at(b, rb, i), b1 = at(b, rb, i + 1); tri(to, a0, a1, b0); tri(to, a1, b1, b0); }
  };
  const blob = (pick, c, rx, ry, detail, bump, taper = 0) => {   // a sphere of small uneven faces, seen as florets
    const p = new THREE.IcosahedronGeometry(1, detail).attributes.position, seen = new Map(), v = [];
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(3)).join();
      if (!seen.has(k)) { const f = 1 + bump * (rnd() - 0.5), y = p.getY(i), t = 1 - taper * (y + 1) / 2; seen.set(k, V(c.x + p.getX(i) * rx * f * t, c.y + y * ry * f, c.z + p.getZ(i) * rx * f * t)); }
      v.push(seen.get(k));
    }
    for (let i = 0; i < v.length; i += 3) tri(pick(), v[i], v[i + 1], v[i + 2]);
  };
  const leaves = month >= 5 && month <= 10, size = month === 6 ? 0.6 : month >= 7 && month <= 10 ? 1 : 0;
  const R = head === "cone" ? Math.min(0.085, h * 0.1) : Math.min(0.125, h * 0.15), ry = head === "cone" ? R * 1.7 : R * 0.88, top = size ? h - 2 * ry * size : h;
  const r = Math.max(0.05, (w ? w / 2 : h * 0.55) - (size ? R * size : 0)), n = Math.round(Math.min(15, 7 + 5 * h)), t = 0.0035 + 0.003 * h;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + 0.5 * rnd(), f = Math.sqrt((i + 0.5) / n), y = top * (1 - 0.28 * f * f - 0.1 * rnd() * (i > 0));
    const foot = V(Math.cos(a) * r * f * 0.3, 0, Math.sin(a) * r * f * 0.3), mid = V(Math.cos(a) * r * f * 0.6, y * 0.55, Math.sin(a) * r * f * 0.6), tip = V(Math.cos(a) * r * f, y, Math.sin(a) * r * f);
    if (!leaves && i % 5 === 3) continue;   // some canes are cut or broken by the winter
    limb(out.wood, foot, mid, t, t * 0.85); limb(out.wood, mid, tip, t * 0.85, t * 0.6);
    if (!leaves) {
      if (i % 2) { const b = a + 1.2 * (rnd() - 0.5), s = mid.clone().lerp(tip, 0.45); limb(out.wood, s, s.clone().add(V(Math.cos(b) * h * 0.07, h * 0.13, Math.sin(b) * h * 0.07)), t * 0.55, t * 0.35, 3); }
      blob(() => out.snow, tip.clone().add(V(0, t * 0.6, 0)), t * 2.4, t * 1.5, 0, 0.2);
      continue;
    }
    for (const [k, g] of [[0.18, 0.75], [0.36, 0.95], [0.54, 1], [0.72, 1], [0.9, 0.8]]) for (const side of [0, Math.PI]) {
      const s = k < 0.55 ? foot.clone().lerp(mid, k / 0.55) : mid.clone().lerp(tip, (k - 0.55) / 0.45), b = a + k * 9 + side + 0.5 * rnd(), L = Math.min(0.19, h * 0.23) * g * (0.85 + 0.3 * rnd());
      const o = V(Math.cos(b), 0, Math.sin(b)), q = V(-o.z, 0, o.x), at = (x, z, dy) => s.clone().addScaledVector(o, L * x).addScaledVector(q, L * z).add(V(0, L * dy, 0)), to = rnd() < 0.55 ? out.leaf : out.leaf2;
      const p0 = at(0.1, 0, 0), l1 = at(0.45, 0.42, 0.2), l2 = at(0.45, -0.42, 0.2), m1 = at(0.55, 0, 0.08), end = at(1.15, 0, -0.18);
      tri(to, p0, l1, m1); tri(to, l1, end, m1); tri(to, p0, m1, l2); tri(to, m1, end, l2);
    }
    if (size && (i % 4 !== 2 || n < 6)) blob(() => (rnd() < 0.62 ? out.flower : out.flower2), tip.clone().add(V(0, ry * size * 0.92, 0)), R * size * (0.88 + 0.12 * rnd()), ry * size, 2, 0.2, head === "cone" ? 0.75 : 0);
  }
  return Object.fromEntries(Object.entries(out).filter(([, p]) => p.length).map(([k, p]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return [k, g];
  }));
}
