/** An old lilac: a narrow clump of stems that opens like a vase, dense side twigs and long straight shoots on top. Leaves May–October,
 *  purple flower heads May–August, bare wood in winter. Returns { wood, twigs, snow, leaf, leaf2, flower, flower2 } as geometries
 *  (position and normal), so the caller can merge them per material. `snow` is the snow that lies on the branches. */
export function lilac(THREE, { rnd, h, w = 0, month }) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), out = { wood: [], twigs: [], snow: [], leaf: [], leaf2: [], flower: [], flower2: [] }, tips = [], r = w ? w * 0.4 : h * 0.46, TAU = 2 * Math.PI;
  const tri = (to, a, b, c) => to.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const limb = (to, a, b, ra, rb, n) => {   // a tapered piece, open at both ends
    const d = b.clone().sub(a).normalize(), u = V(d.y, -d.x, 0.01).normalize(), w = d.clone().cross(u);
    const at = (p, q, i) => p.clone().addScaledVector(u, Math.cos(i / n * TAU) * q).addScaledVector(w, Math.sin(i / n * TAU) * q);
    for (let i = 0; i < n; i++) { const a0 = at(a, ra, i), a1 = at(a, ra, i + 1), b0 = at(b, rb, i), b1 = at(b, rb, i + 1); tri(to, a0, a1, b0); tri(to, a1, b1, b0); }
    if (to !== out.wood && to !== out.twigs) return;
    const flat = Math.hypot(d.x, d.z); if (flat < 0.3 || (month > 4 && month < 11)) return;   // snow stays on what is not upright
    const side = V(-d.z, 0, d.x).normalize().multiplyScalar(0.004 * h * flat + ra * 0.7), up = V(0, 0.011 * h * flat + ra, 0), s = [a, b].map((p, i) => [p.clone().add(side), p.clone().addScaledVector(up, i ? 0.75 : 1), p.clone().sub(side)]);
    for (const i of [0, 1]) { tri(out.snow, s[0][i], s[0][i + 1], s[1][i]); tri(out.snow, s[0][i + 1], s[1][i + 1], s[1][i]); }
  };
  const t = 0.0095 * h, ray = (a, f, y) => V(Math.cos(a) * r * f, y, Math.sin(a) * r * f);
  const twig = (s, a, L) => {   // goes outwards first, then bends up to the light, and forks once
    const e1 = s.clone().add(V(Math.cos(a) * L * 0.6, L * (0.12 + 0.2 * rnd()), Math.sin(a) * L * 0.6)), e2 = e1.clone().add(V(Math.cos(a) * L * 0.36, L * (0.3 + 0.25 * rnd()), Math.sin(a) * L * 0.36));
    limb(out.twigs, s, e1, t * 0.34, t * 0.24, 3); limb(out.twigs, e1, e2, t * 0.24, t * 0.1, 3); tips.push(e2);
    const b = a + (rnd() < 0.5 ? -1 : 1) * (0.7 + 0.4 * rnd()), e3 = e1.clone().add(V(Math.cos(b) * L * 0.4, L * (0.1 + 0.3 * rnd()), Math.sin(b) * L * 0.4));
    limb(out.twigs, e1, e3, t * 0.2, t * 0.1, 3); tips.push(e3);
  };
  const stems = 11;
  for (let i = 0; i < stems; i++) {
    const a = (i + 0.7 * rnd()) / stems * TAU, w = i % 3 === 0 ? 0.12 + 0.15 * rnd() : 0.5 + 0.25 * rnd(), top = h * (0.83 - 0.2 * w + 0.05 * rnd()), k = t * (0.7 + 0.5 * rnd());
    const p = [ray(a, 0.12 + 0.12 * rnd(), 0), ray(a + 0.1, 0.18 + 0.3 * w, top * 0.38), ray(a - 0.05, 0.2 + 0.72 * w, top * 0.72), ray(a + 0.08, 0.2 + 0.98 * w, top)];
    for (let j = 0; j < 3; j++) limb(out.wood, p[j], p[j + 1], k * (1.25 - 0.36 * j), k * (0.89 - 0.36 * j), 5 - (j > 1));
    for (const [j, f] of [[0, 0.8], [1, 0.25], [1, 0.55], [1, 0.85], [2, 0.1], [2, 0.4], [2, 0.7]]) for (const s of [-1, 1]) twig(p[j].clone().lerp(p[j + 1], f), a + s * (0.35 + 1.1 * rnd()), r * (0.3 + 0.28 * rnd()));
    for (let j = 0; j < 4; j++) {   // last year's shoots: long, straight and almost upright
      const s = p[2].clone().lerp(p[3], 0.35 + 0.65 * j / 3), b = a + 2.4 * (rnd() - 0.5), L = Math.min(h * (0.15 + 0.12 * rnd()), h - s.y), e = s.clone().add(V(Math.cos(b) * L * (0.12 + 0.3 * w), L, Math.sin(b) * L * (0.12 + 0.3 * w)));
      limb(out.twigs, s, e, t * 0.3, t * 0.12, 3); tips.push(e);
    }
    const c = a + 0.3, q = ray(c, 0.1 + 0.15 * rnd(), 0); limb(out.twigs, q, ray(c, 0.16 + 0.25 * rnd(), h * (0.3 + 0.25 * rnd())), t * 0.28, t * 0.12, 3);   // sucker from the root
  }
  if (month >= 5 && month <= 10) for (const tip of tips) for (let i = 0; i < 6; i++) {
    const a = rnd() * TAU, d = r * 0.16 * Math.sqrt(rnd()), p = tip.clone().add(V(Math.cos(a) * d, r * (0.06 - 0.3 * rnd()), Math.sin(a) * d));
    const s = h * (0.02 + 0.013 * rnd()), face = Math.atan2(p.z, p.x) + 1.4 * (rnd() - 0.5), o = V(Math.cos(face), -0.5 - 0.5 * rnd(), Math.sin(face)).normalize(), q = V(-Math.sin(face), 0, Math.cos(face));
    const w1 = p.clone().addScaledVector(o, s * 0.55).addScaledVector(q, s * 0.75), w2 = p.clone().addScaledVector(o, s * 0.55).addScaledVector(q, -s * 0.75), end = p.clone().addScaledVector(o, s * 1.9);
    w1.y += s * 0.25; w2.y += s * 0.25;   // folded along the middle, as lilac leaves are
    const to = rnd() < 0.6 ? out.leaf : out.leaf2; tri(to, p, w1, end); tri(to, p, end, w2);
  }
  if (month >= 5 && month <= 8) for (const tip of tips) {
    if (tip.y < h * 0.45 || rnd() < 0.72) continue;
    const L = 0.15 + 0.07 * rnd(), R = 0.036 + 0.012 * rnd(), to = rnd() < 0.5 ? out.flower : out.flower2, lean = V(tip.x * 0.15, 1, tip.z * 0.15).normalize();
    const lvl = [[-0.1, 0.3], [0.15, 1], [0.55, 0.72], [1, 0.12]].map(([f, k]) => [tip.clone().addScaledVector(lean, L * f), R * k]);
    for (let i = 1; i < lvl.length; i++) limb(to, lvl[i - 1][0], lvl[i][0], lvl[i - 1][1], lvl[i][1], 6);
  }
  return Object.fromEntries(Object.entries(out).filter(([, p]) => p.length).map(([k, p]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return [k, g];
  }));
}
