/* Catalogue: more flowers and a magnolia. They are drawn with the tools of garden-plants.js; common trees, shrubs and flowers are drawn there.
 * Each plant gets the month and says itself which parts there are and which colours they have. Colours: "a" = leaves, "b" = what the plant is chosen for. Months are for Sweden. */
import { bare, crown, during, dome, GOLD, GREEN, growMore, LEAVES, tools } from "./garden-plants.js";

const TAU = Math.PI * 2;
/* Petals that stand up like a cup round the point c, or hang down when size is below 0: [radius at the middle, radius at the top] as shares of the size. */
function cup({ V, tri, ray }, to, c, size, n, mid, top, turn = 0) {
  const s = Math.abs(size), at = (a, r, y) => c.clone().add(ray(a, r * s, y * size));
  for (let k = 0; k < n; k++) { const a = (k + turn) / n * TAU, l = at(a - 2.1 / n, mid, 0.5), r = at(a + 2.1 / n, mid, 0.5); tri(to, c, r, l); tri(to, l, r, at(a, top, 1)); }
}
/* A round, slightly domed middle of a flower that faces the direction f. */
function disc({ V, tri }, to, c, f, r, n = 8) {
  const e = Math.abs(f.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), u = f.clone().cross(e).normalize(), v = u.clone().cross(f).normalize(), hub = c.clone().addScaledVector(f, r * 0.35), rim = (k) => c.clone().addScaledVector(u, Math.cos(k / n * TAU) * r).addScaledVector(v, Math.sin(k / n * TAU) * r);
  for (let k = 0; k < n; k++) tri(to, hub, rim(k), rim(k + 1));
}
/* Leaflets out from one point, like the fingers of a hand. spread = how much of the round they take. */
function hand({ leaf }, to, p, a, n, L, spread, dy, broad) { for (let k = 0; k < n; k++) { const d = ((k + 0.5) / n - 0.5) * spread; leaf(to, p, a + d, L * (1 - 0.25 * Math.abs(d) / Math.PI), dy, broad, 0.08); } }
/* The bare soil where something will come up. */
const empty = (T, r) => { T.bed(r); return { out: T.out, c: { soil: "soil" } }; };

export const drawings = growMore({
  /* Several low limbs and large upright flowers like goblets on the twigs in May, before most of the leaves. Furry buds through the winter. */
  magnolia: { best: 5, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.26, fork: 0.14, n: 17, stems: 2, wide: dome(0.72, 0.45, 2), rise: 0.8, arc: 0.12, size: 0.5, flat: 0.72, leaf: [0.56, 0.2, -0.12], full: { ...LEAVES, 5: 0.3 }, core: 0.5, trunk: 0.019, lead: 0.74,
    extra(T, p) {
      const { month, out, ribbon, blob, sphere, V, h } = T; if (during(month, 6, 8)) return;
      for (let k = 0; k < 4; k++) {
        const e = sphere(0.82 - 0.32 * k, p.a + k * GOLD, 0.86); if (month !== 5) { blob(() => out.bud, e, 0.008 * h, 0.02 * h, -1); continue; }
        ribbon(out.wood, [k % 2 ? p.c : p.mid.clone().lerp(p.c, 0.6), e], 0.008 * h, 0.004 * h); cup(T, out.bloom, e, 0.05 * h, 3, 0.42, 0.4 + 0.2 * (k % 3), k); cup(T, out.pale, e, 0.046 * h, 3, 0.4, 0.3, k + 0.5);
      }
    } }, ["bud", "pale"]), c: { ...GREEN, bud: "sage_light", pale: "bloom_pale", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "a", leaf2: "leaf_light" } : {}) } }) },
  /* Leaves like a hand with many fingers, and high spikes of small flowers in June and July that open from below. Dies down for the winter. */
  lupin: { best: 6, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "tip", "soil"]), { V, out, limb, ray, about, ribbon, scale } = T, R = w / 2; if (bare(month)) return empty(T, R * 0.75);
    const up = month === 5 ? 0.6 : 1, flower = during(month, 6, 7);
    for (let k = 0; k < 28; k++) { const f = Math.sqrt((k + 0.5) / 28), a = k * GOLD, y = h * (0.5 - 0.3 * f) * up * about(1, 0.1), p = ray(a, R * 0.68 * f, y); ribbon(out.stalk, [ray(a, R * 0.1 * f, 0), p], 0.008 * h, 0.005 * h); hand(T, k % 3 ? out.leaf : out.leaf2, p, a, 9, R * 0.38 * up, TAU, month === 10 ? -0.35 : 0.12, 0.13); }
    if (!during(month, 6, 8)) return { out, c: { stalk: month === 10 ? "leaf_autumn" : "leaf_light", ...(month === 10 ? { leaf: "leaf_autumn", leaf2: "straw" } : { leaf: "a", leaf2: "leaf_light" }) } };
    for (let k = 0; k < 7; k++) {
      const a = k * GOLD + 0.5, f = Math.sqrt(k / 7), top = h * (k ? about(0.9, 0.06) : 1), foot = ray(a, R * 0.12 * f, 0), e = ray(a, R * 0.55 * f, top); limb(out.stalk, foot, e, 0.006 * h, 0.003 * h, 3);
      for (let j = 0; j < 50; j++) { const t = (j + 0.5) / 50, c = foot.clone().lerp(e, 0.52 + 0.47 * t), b = j * GOLD, r = 0.036 * h * (1 - 0.75 * t ** 1.6); if (!flower && j % 3) continue; scale(!flower ? out.stalk : t > (month === 7 ? 0.85 : 0.62) ? out.tip : out.bloom, c.clone().add(ray(b, r, 0)), V(Math.cos(b), 0.3, Math.sin(b)).normalize(), 0.044 * h * (1.1 - 0.5 * t), 0.034 * h * (1.1 - 0.5 * t), 0.4, 0.8); }
    }
    return { out, c: { leaf: "a", leaf2: "leaf_light", stalk: "leaf_light", bloom: "b", tip: "lupin_tip" } };
  } },
  /* Planted out in June. Dark leaves and large double flowers from July until the first frost blackens them in October. */
  dahlia: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "bloom2", "soil"]), { V, out, limb, ray, about, leaf, petals, blob, bed } = T, R = w / 2, dead = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.6);
    bed(R * 0.5); const up = { 6: 0.4, 7: 0.85 }[month] || 1, n = month === 6 ? 7 : 13;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD + 0.2, top = h * up * (k ? about(0.86, 0.06) - 0.16 * f : 0.95), foot = ray(a, R * 0.1 * f, 0), tip = ray(a, R * 0.72 * f, top); limb(out.stalk, foot, tip, 0.007 * h, 0.004 * h, 3);
      for (let j = 0; j < 7; j++) { const t = 0.2 + 0.1 * j, p = foot.clone().lerp(tip, t); for (const s of [1, -1]) { const b = a + j * 1.57 + (s < 0 ? Math.PI : 0), L = R * (0.6 - 0.3 * t) * (month === 6 ? 0.7 : 1); leaf((j + k) % 3 ? out.leaf : out.leaf2, p, b, L, dead ? -0.8 : -0.12, dead ? 0.14 : 0.3, 0.06); } }
      if (month === 6 || dead) continue; const lean = V(Math.cos(a) * f * 0.8, 1, Math.sin(a) * f * 0.8).normalize(), r = Math.min(0.075, 0.075 * h), c = tip.clone().addScaledVector(lean, r * 0.2);
      if (k % 4 === 3) { blob(() => out.stalk, c, r * 0.28, r * 0.24, -1); continue; }
      petals(out.bloom, c, lean, 11, r, r * 0.5, 0.12, k); petals(out.bloom2, c.clone().addScaledVector(lean, r * 0.12), lean, 9, r * 0.76, r * 0.46, 0.35, k + 0.5); petals(out.bloom, c.clone().addScaledVector(lean, r * 0.22), lean, 6, r * 0.5, r * 0.4, 0.8, k);
    }
    return { out, c: { soil: "soil", bloom: "b", bloom2: "dahlia_deep", ...(dead ? { leaf: "dead_leaf", leaf2: "seed_dark", stalk: "dead_leaf" } : { leaf: "a", leaf2: "leaf_dark", stalk: "leaf_light" }) } };
  } },
  /* Cut leaves like a fern and feathery plumes in July and August. The plumes dry and stay standing through the winter. */
  astilbe: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "snow", "soil"]), { V, out, limb, ray, about, leaf, ribbon, tri, bed, blob } = T, R = w / 2, dry = bare(month) && month !== 4, up = { 4: 0.2, 5: 0.6 }[month] || 1;
    if (bare(month)) bed(R * 0.6);
    if (!dry) for (let k = 0; k < 26; k++) {
      const f = Math.sqrt((k + 0.5) / 26), a = k * GOLD, y = h * (0.52 - 0.26 * f) * up * about(1, 0.1), p = ray(a, R * 0.62 * f, y), L = R * 0.3 * up, to = k % 3 ? out.leaf : out.leaf2; ribbon(out.stalk, [ray(a, R * 0.08, 0), p], 0.007 * h, 0.004 * h);
      for (const [d, s] of [[0, 0.5], [1.3, 0.1], [-1.3, 0.1]]) { const q = p.clone().add(ray(a + d, L * s, 0)); for (const e of [0, 0.95, -0.95]) leaf(to, q, a + d + e, L * (e ? 0.62 : 0.9), about(-0.15, 0.12), 0.24, 0.06); }
    }
    if (month === 4 || month === 5) return { out, c: { soil: "soil", leaf: "a", leaf2: "leaf_rod", stalk: "leaf_rod" } };
    for (let k = 0; k < 10; k++) {   // short side twigs along the stalk, longest at the bottom
      const f = Math.sqrt(k / 10), a = k * GOLD + 0.7, top = h * (k ? about(0.89, 0.06) : 1), foot = ray(a, R * 0.12 * f, 0), e = ray(a, R * 0.52 * f, top); limb(out.stalk, foot, e, 0.0055 * h, 0.002 * h, 3);
      for (let j = 0; j < (dry ? 18 : 32); j++) { const t = (j + 0.5) / (dry ? 18 : 32), c = foot.clone().lerp(e, 0.6 + 0.38 * t), b = j * GOLD, L = h * (month === 6 ? 0.05 : 0.085) * (1 - 0.8 * t), q = c.clone().add(ray(b, L, L * 0.75)), s = V(0, 0.011 * h * (1.1 - 0.5 * t), 0), side = ray(b + 1.571, 0.011 * h, 0); tri(out.bloom, c, q.clone().add(side), q.clone().add(s)); tri(out.bloom, c, q.clone().add(s), q.clone().sub(side)); }
      if (dry) blob(() => out.snow, foot.clone().lerp(e, 0.9), 0.022 * h, 0.012 * h, -1, 0.3);
    }
    return { out, c: { soil: "soil", snow: "snow", bloom: month === 6 ? "leaf_light" : during(month, 7, 8) ? "b" : "cane", ...(dry ? { stalk: "straw" } : month === 10 ? { stalk: "straw", leaf: "leaf_yellow", leaf2: "leaf_autumn" } : { stalk: "leaf_light", leaf: "a", leaf2: "leaf_dark" }) } };
  } },
  /* One thick stalk with large rough leaves and one large flower in August and September. The dry head hangs over the empty stalk in October. */
  sunflower: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "bloom2", "cone", "soil"]), { V, out, limb, ray, about, petals, bed, blob, tri } = T, R = w / 2, dead = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.6);
    bed(R * 0.6); const top = h * ({ 6: 0.22, 7: 0.68 }[month] || 0.93), n = { 6: 8, 7: 18 }[month] || 24, t0 = 0.0085 * h * (month === 6 ? 0.5 : 1); limb(out.stalk, V(0, 0, 0), V(0.01 * h, top * 0.6, 0), t0, t0 * 0.8, 6); limb(out.stalk, V(0.01 * h, top * 0.6, 0), V(0, top, 0.01 * h), t0 * 0.8, t0 * 0.6, 6);
    for (let k = 0; k < n; k++) {   // heart-shaped, on a stalk of their own
      const t = 0.12 + 0.8 * (k + 0.5) / n, a = k * GOLD, L = R * (dead ? 0.55 : 0.88) * Math.sin(Math.PI * (0.25 + 0.62 * t)) * Math.max(0.55, top / h), p = V(0.005 * h, top * t, 0), q = p.clone().add(ray(a, R * 0.24, dead ? -0.02 * h : 0.02 * h)); limb(out.stalk, p, q, t0 * 0.4, t0 * 0.3, 3);
      const drop = dead ? 1.1 : 0.45, at = (x, z) => q.clone().add(ray(a, L * x, -drop * L * x * x + 0.1 * L * Math.abs(z))).add(ray(a + 1.571, L * z, 0)), to = k % 3 ? out.leaf : out.leaf2, g = dead ? 0.4 : 1;
      for (const s of [1, -1]) { tri(to, q, at(-0.06, 0.24 * g * s), at(0.42, 0)); tri(to, at(-0.06, 0.24 * g * s), at(0.36, 0.42 * g * s), at(0.42, 0)); tri(to, at(0.36, 0.42 * g * s), at(1, 0), at(0.42, 0)); }
    }
    if (month > 6) {
      const f = (dead ? V(0.75, -0.65, 0.35) : V(0.75, 0.32, 0.5)).normalize(), c = V(0, top, 0.01 * h).addScaledVector(f, 0.018 * h), r = Math.min(0.085, 0.045 * h);
      if (month === 7) { blob(() => out.leaf2, c, r * 0.5, r * 0.4, 0); petals(out.leaf, c, f, 8, r * 0.7, r * 0.4, 0.5); }
      else { petals(out.leaf2, c.clone().addScaledVector(f, -0.006 * h), f, 10, r * 1.35, r * 0.6, 0.05); if (!dead) { petals(out.bloom, c, f, 19, r * 1.95, r * 0.5, 0.12); petals(out.bloom2, c.clone().addScaledVector(f, 0.003 * h), f, 17, r * 1.7, r * 0.46, 0.22, 0.5); } disc(T, out.cone, c.clone().addScaledVector(f, 0.006 * h), f, r, 14); }
    }
    return { out, c: { soil: "soil", bloom: "b", bloom2: "sun_deep", cone: "seed_dark", ...(dead ? { leaf: "dead_leaf", leaf2: "straw", stalk: "straw" } : { leaf: "a", leaf2: "leaf_dark", stalk: "leaf_light" }) } };
  } },
  /* A low cushion covered with trumpets from June to September. */
  petunia: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "bloom", "throat", "soil"]), { V, out, ray, about, body, petals, scale, bed } = T, R = w / 2, dead = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.7);
    bed(R * 0.7); const g = month === 6 ? 0.65 : dead ? 0.7 : 1, at = (t) => [R * 0.86 * g * Math.cos(t * 1.5) ** 0.7, h * 0.78 * g * Math.sin(0.12 + t * 1.4)]; body(out.leaf2, (t) => (t < 1 ? [at(t)[0] * 0.92, at(t)[1] * 0.92] : [0, h * 0.75 * g]), 4, 10);
    for (let k = 0; k < 250; k++) { const t = 1 - Math.sqrt(1 - (k + 0.5) / 250 * 0.98), a = k * GOLD, [r, y] = at(t), nr = V(Math.cos(a) * Math.cos(t * 1.4), 0.25 + Math.sin(t * 1.4), Math.sin(a) * Math.cos(t * 1.4)).normalize(); scale(k % 3 ? out.leaf : out.leaf2, ray(a, r * about(0.97, 0.05), y * about(0.97, 0.05)), nr, R * 0.24, R * 0.13, dead ? 0 : 0.3, 0.4); }
    if (!dead) for (let k = 0; k < (month === 6 ? 14 : 34); k++) { const n = month === 6 ? 14 : 34, t = 1 - Math.sqrt(1 - (k + 0.5) / n * 0.96), a = k * GOLD + 0.4, [r, y] = at(t), f = V(Math.cos(a) * Math.cos(t * 1.3), 0.35 + Math.sin(t * 1.3), Math.sin(a) * Math.cos(t * 1.3)).normalize(), c = ray(a, r, y).addScaledVector(f, h * 0.05), q = R * 0.17 * about(1, 0.1); petals(out.bloom, c, f, 5, q, q * 1.3, 0.25, k * 0.3); disc(T, out.throat, c.clone().addScaledVector(f, q * 0.16), f, q * 0.26, 5); }
    return { out, c: { soil: "soil", bloom: "b", throat: "petunia_deep", ...(dead ? { leaf: "straw", leaf2: "dead_leaf" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
  /* Orange flowers with many narrow petals over pale green, tongue-shaped leaves, July to September and often into October. */
  potMarigold: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "bloom2", "cone", "soil"]), { V, out, limb, ray, about, leaf, petals, blob, bed } = T, R = w / 2, late = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.65);
    bed(R * 0.55); const up = month === 6 ? 0.45 : 1, n = 14;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.2) / n), a = k * GOLD, top = h * up * (k ? about(0.86, 0.06) - 0.2 * f * f : 0.96), foot = ray(a, R * 0.12 * f, 0), tip = ray(a, R * 0.72 * f, top); limb(out.stalk, foot, tip, 0.009 * h, 0.006 * h, 3);
      for (let j = 0; j < 8; j++) { const t = 0.08 + 0.1 * j; leaf((j + k) % 3 ? out.leaf : out.leaf2, foot.clone().lerp(tip, t), a + j * GOLD, R * (0.62 - 0.4 * t) * (month === 6 ? 0.8 : 1), about(0.15, 0.2) - (late ? 0.4 : 0), 0.2, 0.05); }
      if (month === 6 || (late && k % 3)) { if (month !== 6) blob(() => out.cone, tip, 0.03 * h, 0.022 * h, -1); continue; }
      const lean = V(Math.cos(a) * f * 0.6, 1, Math.sin(a) * f * 0.6).normalize(), r = 0.095 * h, c = tip.clone().addScaledVector(lean, 0.02 * h); if (k % 5 === 4) { blob(() => out.stalk, c, r * 0.3, r * 0.3, -1); continue; }
      petals(out.bloom, c, lean, 15, r, r * 0.3, 0.1, k); petals(out.bloom2, c.clone().addScaledVector(lean, r * 0.08), lean, 12, r * 0.74, r * 0.28, 0.22, k + 0.5); disc(T, out.cone, c.clone().addScaledVector(lean, r * 0.14), lean, r * 0.26, 7);
    }
    return { out, c: { soil: "soil", bloom: "b", bloom2: "yellow", cone: "cone_orange", ...(late ? { leaf: "leaf_autumn", leaf2: "straw", stalk: "straw" } : { leaf: "a", leaf2: "leaf_light", stalk: "leaf_light" }) } };
  } },
  /* Dark leathery leaves like a hand all year, and white bowls with yellow stamens from late winter. The flowers turn green and fade in May. */
  christmasRose: { best: 3, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "eye", "snow"]), { V, out, limb, ray, about, ribbon, petals, blob } = T, R = w / 2;
    for (let k = 0; k < 24; k++) { const f = Math.sqrt((k + 0.5) / 24), a = k * GOLD, p = ray(a, R * 0.62 * f, h * (0.62 - 0.36 * f) * about(1, 0.08)); limb(out.stalk, ray(a, R * 0.08, 0), p, 0.013 * h, 0.009 * h, 3); hand(T, k % 3 ? out.leaf : out.leaf2, p, a, 7, R * 0.44, 4.4, -0.22, 0.19); if (k % 3 === 0) blob(() => out.snow, p.clone().add(ray(a, R * 0.14, 0.03 * h)), R * 0.17, h * 0.045, -1, 0.3); }
    if (month === 12 || month <= 5) for (let k = 0; k < 9; k++) {
      const f = Math.sqrt((k + 0.2) / 9), a = k * GOLD + 0.8, early = month === 12 || month === 1, y = h * (early ? 0.72 : k ? about(0.88, 0.05) : 0.95), p = ray(a, R * 0.6 * f, y), o = V(Math.cos(a) * 0.75, 0.6, Math.sin(a) * 0.75).normalize(), r = R * 0.27; limb(out.stalk, ray(a, R * 0.14 * f, 0), p, 0.014 * h, 0.011 * h, 3);
      if (early && k % 3) { blob(() => out.bloom, p, r * 0.32, r * 0.42, -1); continue; } petals(out.bloom, p, o, 5, r, r * 1.25, 0.22, k * 0.4); blob(() => out.eye, p.clone().addScaledVector(o, r * 0.16), r * 0.24, r * 0.2, -1);
    }
    return { out, c: { snow: "snow", leaf: "a", leaf2: "leaf_dark", stalk: "leaf_light", bloom: month === 5 ? "bloom_young" : "b", eye: "yellow" } };
  } },
  /* A group of corms: cups close to the ground in April, thin leaves with a pale line that yellow in June. */
  crocus: { best: 4, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "bloom2", "eye", "soil"]), { V, out, limb, ray, about, ribbon, arch, blob } = T, R = w / 2; if (!during(month, 3, 6)) return empty(T, R * 0.85);
    const n = 19, old = month === 6;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD, foot = ray(a, R * 0.78 * f, 0), y = h * about(0.94, 0.06), L = h * (month === 3 ? 0.35 : month === 4 ? 0.62 : 0.9);
      for (let j = 0; j < 5; j++) { const b = a + j * 1.3; ribbon(j % 3 ? out.leaf : out.leaf2, arch(foot, b, L * (old ? 0.8 : 0.4), L * (old ? 0.35 : 0.95), L * (old ? 0.05 : 0.75), 3), 0.035 * h, 0.01 * h, j % 2 ? 0.7 : 0); }
      if (month !== 4) continue; const size = y * 0.62, tip = foot.clone().setY(y - size); limb(out.stalk, foot, tip, 0.018 * h, 0.022 * h, 4); cup(T, out.bloom, tip, size, 3, 0.4, 0.34 + 0.16 * (k % 3) / 2, k * 0.4); cup(T, out.bloom2, tip, size * 0.94, 3, 0.36, 0.26, k * 0.4 + 0.5); limb(out.eye, tip, tip.clone().add(V(0, size * 0.72, 0)), 0.012 * h, 0.03 * h, 3);
    }
    return { out, c: { stalk: "cream", bloom: "b", bloom2: "crocus_pale", eye: "trumpet", ...(old ? { leaf: "leaf_autumn", leaf2: "straw" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
  /* A tuft of narrow grey-green leaves with one white drop hanging from each stalk in March and April. */
  snowdrop: { best: 3, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "mark", "soil"]), { V, out, ray, about, ribbon, arch, blob } = T, R = w / 2; if (!during(month, 2, 6)) return empty(T, R * 0.8);
    const n = 20, old = month === 6;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD, foot = ray(a, R * 0.62 * f, 0), y = h * (month === 2 ? 0.45 : 1) * (k ? about(0.9, 0.08) : 1);
      for (const s of [0.7, -0.7]) { const L = h * (month === 2 ? 0.4 : month === 3 ? 0.68 : 0.95); ribbon(s > 0 ? out.leaf : out.leaf2, arch(foot, a + s, L * (old ? 0.7 : 0.28), L * (old ? 0.35 : 0.97), L * (old ? 0.06 : 0.86), 3), 0.055 * h, 0.022 * h, s > 0 ? 0 : 0.9); }
      if (month > 4) continue; const line = arch(foot, a, R * 0.2, y, y * 0.93, 4), e = line[4]; ribbon(out.stalk, line, 0.022 * h, 0.012 * h, 0.8); ribbon(out.stalk, line, 0.022 * h, 0.012 * h, 2.2); const size = 0.24 * h * (month === 2 ? 0.7 : 1);
      blob(() => out.mark, e, 0.02 * h, 0.03 * h, -1); cup(T, out.bloom, e, -size, 3, month === 2 ? 0.2 : 0.42, month === 2 ? 0.05 : 0.42, k * 0.3); cup(T, out.mark, e, -size * 0.55, 3, 0.36, 0.3, k * 0.3 + 0.5);
    }
    return { out, c: { bloom: "b", mark: "leaf_light", stalk: "leaf_light", ...(old ? { leaf: "leaf_autumn", leaf2: "straw" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  magnolia: {"group":"Outdoor","m":[450,450,500],"f":["#5f9040","#d58aae"],"modeKey":"floor","template":"magnolia","seasons":true,"pal":{"bark":"#6b5540","bloom_pale":"#f0c3d4","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","sage_light":"#9fae8c","snow":"#eef3fb"}},
  lupin: {"group":"Outdoor","m":[55,55,110],"f":["#5a8a48","#5a55a8"],"modeKey":"floor","template":"lupin","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_light":"#7da64c","lupin_tip":"#a9a6cf","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  dahlia: {"group":"Outdoor","m":[60,60,100],"f":["#4a7838","#c8386e"],"modeKey":"floor","template":"dahlia","seasons":true,"pal":{"dahlia_deep":"#8f1f4a","dead_leaf":"#7d6440","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","seed_dark":"#3a2a22","snow":"#eef3fb","soil":"#5a4636"}},
  astilbe: {"group":"Outdoor","m":[50,50,80],"f":["#4f7f3c","#d9789c"],"modeKey":"floor","template":"astilbe","seasons":true,"pal":{"cane":"#8a7256","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_rod":"#8a4a3a","leaf_yellow":"#d9bb3f","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  sunflower: {"group":"Outdoor","m":[50,50,200],"f":["#4f7f3c","#f2bf2a"],"modeKey":"floor","template":"sunflower","seasons":true,"pal":{"dead_leaf":"#7d6440","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","seed_dark":"#3a2a22","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","sun_deep":"#e09a1e"}},
  petunia: {"group":"Outdoor","m":[40,40,30],"f":["#5a8a42","#a0489a"],"modeKey":"floor","template":"petunia","seasons":true,"pal":{"dead_leaf":"#7d6440","leaf_light":"#7da64c","petunia_deep":"#5a2a6e","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  potMarigold: {"group":"Outdoor","m":[40,40,45],"f":["#6f9a50","#ef8a1e"],"modeKey":"floor","template":"potMarigold","seasons":true,"pal":{"cone_orange":"#b5562a","leaf_autumn":"#a8a04a","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","yellow":"#e8c84a"}},
  christmasRose: {"group":"Outdoor","m":[40,40,30],"f":["#3f6b3c","#f3efe6"],"modeKey":"floor","template":"christmasRose","seasons":true,"pal":{"bloom_young":"#c9d6a0","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","yellow":"#e8c84a"}},
  crocus: {"group":"Outdoor","m":[30,30,12],"f":["#4f7f3c","#7b55b5"],"modeKey":"floor","template":"crocus","seasons":true,"pal":{"cream":"#efe6bf","crocus_pale":"#b9a3dc","leaf_autumn":"#a8a04a","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","trumpet":"#ec9a2c"}},
  snowdrop: {"group":"Outdoor","m":[20,20,16],"f":["#6f9470","#f6f6f0"],"modeKey":"floor","template":"snowdrop","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
};
