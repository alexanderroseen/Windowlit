/* Catalogue: more vegetables, and herbs. They are drawn with the tools of garden-plants.js; tomato, squash, rhubarb and chives are drawn there.
 * Colours: "a" = leaves, "b" = what is eaten, or the flower. Months are for Sweden; an annual is a bare bed from late autumn until it is sown. */
import { bare, during, GOLD, growMore, tools } from "./garden-plants.js";
import { climb, lobed } from "./home-templates-climbers.js";

const TAU = Math.PI * 2, GREENS = { soil: "soil", snow: "snow", leaf: "a", leaf2: "leaf_dark", stalk: "leaf_light" };
const empty = (T, r) => { T.bed(r); return { out: T.out, c: { soil: "soil" } }; };
/* Leaflets in pairs along the line from p to q, and one at the end. */
function feather({ leaf, along }, to, line, a, pairs, L, broad, dy = -0.1) { for (let k = 0; k < pairs; k++) for (const s of [1, -1]) leaf(to, along(line, 0.35 + 0.55 * k / Math.max(1, pairs - 1)), a + s * 1.15, L * (0.75 + 0.25 * Math.sin(k + 1)), dy, broad, 0.06); leaf(to, line[line.length - 1], a, L * 1.15, dy, broad, 0.06); }

/* A herb with small leaves on many upright or leaning shoots. n shoots of j pairs; L, broad = the leaf; lean = how far out the shoots go; heads = the flowers at the top. */
function herb(rnd, { w, h, month }, o) {
  const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "snow", "soil"]), { V, out, limb, ray, about, leaf, blob, along } = T, R = w / 2, [from, to] = o.months || [1, 12]; if (!during(month, from, to)) return empty(T, R * 0.8);
  if (o.bed) T.bed(R * 0.6);
  const up = (o.grow || {})[month] || 1, flower = o.flower && during(month, ...o.flower), n = o.n;
  for (let k = 0; k < n; k++) {
    const f = Math.sqrt((k + 0.4) / n), a = k * GOLD, top = h * up * (1 - o.round * f * f) * (k ? about(0.92, 0.06) : 1), tip = ray(a, R * o.lean * f * (0.5 + 0.5 * up), top), foot = ray(a, R * o.foot * f, 0), line = [foot, foot.clone().lerp(tip, 0.5).add(ray(a, R * 0.06, 0)), tip]; limb(out.wood, line[0], line[1], o.thick * h, o.thick * h * 0.7, 3); limb(out.wood, line[1], line[2], o.thick * h * 0.7, o.thick * h * 0.3, 3);
    for (let j = 0; j < o.pairs; j++) { const t = o.from + (0.98 - o.from) * j / (o.pairs - 1), p = along(line, t), size = R * o.L * (0.55 + 0.45 * up) * (1 - o.taper * t) * about(1, 0.12); for (const s of [0, Math.PI]) leaf((j + k) % 3 ? out.leaf : out.leaf2, p, a + j * (o.turn || 1.571) + s, size, o.rise + (t > 0.9 ? 0.4 : 0), o.broad, 0.06); }
    if (flower && k % o.heads[0] === 0) for (let j = 0; j < o.heads[1]; j++) blob(() => out.bloom, o.along ? along(line, 0.55 + 0.4 * j / o.heads[1]).add(ray(a + j * 2.1, R * 0.05, 0)) : tip.clone().add(V(0, h * (0.01 + o.heads[2] * 1.5 * j), 0)), h * o.heads[2] * (1 - 0.2 * j), h * o.heads[2] * (o.along ? 0.8 : 1.1), -1, 0.4);
    if (bare(month) && k % 3 === 1) blob(() => out.snow, tip.clone().add(V(0, -0.01 * h, 0)), R * 0.2, h * 0.04, -1, 0.3);
  }
  return { out, c: { soil: "soil", snow: "snow", wood: o.wood || "leaf_light", leaf: "a", leaf2: o.leaf2 || "leaf_dark", bloom: "b", ...(o.look ? o.look(month) : {}) } };
}

export const drawings = growMore({
  /* Comes up in May, flowers in July and withers in September, when the tubers are ready. */
  potato: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "eye", "soil"]), { V, out, limb, ray, about, petals, blob, body } = T, R = w / 2, old = month === 9; body(out.soil, (t) => [R * (0.85 - 0.6 * t), h * 0.14 * t], 2, 10); body(out.soil, (t) => [R * 0.25 * (1 - t), h * 0.14 + 0.001], 1, 10); if (!during(month, 5, 9)) return { out, c: { soil: "soil" } };
    const up = { 5: 0.35, 6: 0.8, 9: 0.75 }[month] || 1, n = 11;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD, foot = ray(a, R * 0.16 * f, h * 0.12), tip = ray(a, R * (old ? 0.8 : 0.62) * f, h * (0.12 + 0.76 * up * (1 - 0.35 * f * f))); limb(out.stalk, foot, tip, 0.016 * h, 0.009 * h, 4);
      for (let j = 0; j < 6; j++) { const t = 0.25 + 0.15 * j, p = foot.clone().lerp(tip, Math.min(1, t)), b = a + j * GOLD, L = R * 0.42 * (0.5 + 0.5 * up); feather(T, (j + k) % 3 ? out.leaf : out.leaf2, [p, p.clone().add(ray(b, L * 0.5, 0.05 * h)), p.clone().add(ray(b, L, old ? -0.12 * h : 0.01 * h))], b, 2, L * 0.55, old ? 0.18 : 0.34, old ? -0.6 : -0.15); }
      if (month === 7 && k % 2 === 0) for (let j = 0; j < 3; j++) { const c = tip.clone().add(ray(j * 2.1, 0.045 * h, h * 0.09)), o = V(Math.cos(j * 2.1) * 0.5, 0.85, Math.sin(j * 2.1) * 0.5).normalize(); limb(out.stalk, tip, c, 0.004 * h, 0.003 * h, 3); petals(out.bloom, c, o, 5, 0.045 * h, 0.05 * h, 0.1); blob(() => out.eye, c.clone().addScaledVector(o, 0.01 * h), 0.011 * h, 0.018 * h, -1); }
    }
    return { out, c: { ...GREENS, bloom: "b", eye: "yellow", ...(old ? { leaf: "leaf_autumn", leaf2: "straw", stalk: "straw" } : {}) } };
  } },
  /* Climbs on a string or a net: large rough leaves, yellow flowers and hanging fruits in July and August. */
  cucumber: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "fruit", "soil"]), { V, out, ray, about, petals, body, bed, limb, blob } = T, R = w / 2, old = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.6);
    bed(R * 0.6); const high = h * ({ 6: 0.35, 7: 0.8 }[month] || 0.97), spots = climb(T, rnd, { w: w * 0.8, h }, { n: 3, steps: month === 6 ? 5 : 11, high, thick: 0.0035 * h, z: 0.35 }), L = 0.075 * h, OUT = [[-2.4, 0.75], [-1.3, 0.95], [-0.7, 0.8], [0, 1.15], [0.7, 0.8], [1.3, 0.95], [2.4, 0.75]];
    spots.forEach(([p, u, k]) => { const a = k * GOLD, q = p.clone().add(ray(a, L * 0.7, L * 0.25)); limb(out.wood, p, q, 0.002 * h, 0.0015 * h, 3); lobed(T, k % 3 ? out.leaf : out.leaf2, q, a, L * about(1, 0.12) * (1.1 - 0.3 * u), old ? 1.1 : 0.6, OUT); });
    if (!old && month > 6) for (let k = 0; k < 9; k++) {
      const [p] = spots[(k * 7 + 3) % spots.length], a = k * GOLD, c = p.clone().add(ray(a, 0.045 * h, -0.01 * h)); if (k % 3 === 2 || month === 7 && k % 2) { petals(out.bloom, c.setY(c.y + 0.02 * h), V(Math.cos(a), 0.4, Math.sin(a)).normalize(), 5, 0.018 * h, 0.018 * h, 0.2); continue; }
      const top = Math.max(0.19 * h, c.y), len = (month === 7 ? 0.09 : 0.15) * h, r = 0.017 * h; limb(out.wood, p, c.clone().setY(top), 0.002 * h, 0.002 * h, 3);
      const g = [[0.3, 0], [0.9, 0.12], [1, 0.5], [0.85, 0.88], [0.25, 1]], ring = (j) => Array.from({ length: 7 }, (_, i) => c.clone().setY(top - len * g[j][1]).add(ray(i / 7 * TAU, r * g[j][0], 0))); for (let j = 0; j < 4; j++) { const x = ring(j), y = ring(j + 1); for (let i = 0; i < 7; i++) { const e = (i + 1) % 7; T.tri(out.fruit, x[i], x[e], y[i]); T.tri(out.fruit, x[e], y[e], y[i]); } }
    }
    return { out, c: { soil: "soil", wood: "leaf_light", leaf: "a", leaf2: "leaf_dark", bloom: "yellow", fruit: "b", ...(old ? { leaf: "leaf_autumn", leaf2: "straw", wood: "straw" } : {}) } };
  } },
  /* A short row: finely cut leaves, and the orange shoulders of the roots at the ground from August. */
  carrot: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "fruit", "soil"]), { V, out, ray, about, ribbon, arch, bed, along, leaf, body } = T, R = w / 2; bed(R); if (!during(month, 6, 10)) return { out, c: { soil: "soil" } };
    const up = { 6: 0.5, 7: 0.8 }[month] || 1, n = 7;
    for (let k = 0; k < n; k++) {
      const f = k ? 0.6 : 0, m = ray(k * 1.047, R * f, 0); if (month > 7) { const r = R * 0.075, g = [[1, 0], [1, 0.05], [0.4, 0.075]].map(([x, y]) => Array.from({ length: 7 }, (_, i) => m.clone().add(ray(i / 7 * TAU, r * x, h * y * 1.4)))); for (let j = 0; j < 2; j++) for (let i = 0; i < 7; i++) { const e = (i + 1) % 7; T.tri(out.fruit, g[j][i], g[j][e], g[j + 1][i]); T.tri(out.fruit, g[j][e], g[j + 1][e], g[j + 1][i]); } }
      for (let j = 0; j < 7; j++) {
        const a = j * GOLD + k, L = h * up * about(0.95, 0.06), line = arch(m.clone().setY(0.03 * h), a, R * (0.2 + 0.05 * j) * up, L, L * (0.95 - 0.06 * j), 3), to = (j + k) % 3 ? out.leaf : out.leaf2; ribbon(to, line, 0.022 * h, 0.012 * h);
        for (let i = 0; i < 4; i++) for (const s of [1, -1]) leaf(to, along(line, 0.42 + 0.16 * i), a + s * about(1.05, 0.2), R * 0.32 * up * (1 - 0.15 * i), about(0.25, 0.2), 0.16, 0.03); leaf(to, line[3], a, R * 0.16, 0.2, 0.2, 0.03);
      }
    }
    return { out, c: { ...GREENS, fruit: "b", ...(month === 10 ? { leaf2: "leaf_autumn" } : {}) } };
  } },
  /* One head: wavy outer leaves round a pale heart. Small in May, ready from June to September. */
  lettuce: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "heart", "soil"]), { V, out, ray, about, tri, bed, body } = T, R = w / 2; if (!during(month, 5, 9)) return empty(T, R * 0.8);
    bed(R * 0.7); const g = month === 5 ? 0.45 : 1, n = 15; body(out.heart, (t) => [R * 0.56 * g * Math.sin(Math.PI * (0.12 + 0.88 * t)) ** 0.7 * (t > 0.99 ? 0 : 1), h * g * (0.06 + 0.8 * t)], 6, 11, 0.07);
    for (let k = 0; k < n; k++) {   // a leaf is a fan with a frilly edge that stands up more the closer to the middle it sits
      const t = k / 18, a = k * GOLD, up = 0.35 + 0.85 * t, L = R * (1.08 - 0.32 * t) * g, foot = ray(a, R * 0.1, 0.05 * h), to = t > 0.8 ? out.heart : k % 3 ? out.leaf : out.leaf2, at = (d, r, y) => foot.clone().add(ray(a + d, L * r * Math.cos(up) + L * 0.25 * r * r * (t > 0.6 ? -0.5 : 0.4), Math.min(1.1, r) * h * 1.02 * g * Math.sin(up) + y * h * g));
      const e = 8, mid = Array.from({ length: e + 1 }, (_, j) => at((j / e - 0.5) * 1.5, 0.6, 0.02)), rim = Array.from({ length: e + 1 }, (_, j) => at((j / e - 0.5) * 1.75, 1 - 0.3 * (2 * j / e - 1) ** 2, (j % 2 ? 0.07 : -0.05) * about(1, 0.4)));
      for (let j = 0; j < e; j++) { if (j % 2 === 0) tri(to, foot, mid[Math.min(e, j + 2)], mid[j]); tri(to, mid[j], mid[j + 1], rim[j]); tri(to, mid[j + 1], rim[j + 1], rim[j]); }
    }
    return { out, c: { ...GREENS, leaf2: "leaf_light", heart: "b" } };
  } },
  /* A small bush with glossy leaves. White flowers in July, green fruits that ripen in August and September. */
  pepper: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "fruit", "young", "soil"]), { V, out, limb, ray, about, leaf, petals, bed, tri } = T, R = w / 2, old = month === 10; if (!during(month, 6, 10)) return empty(T, R * 0.6);
    bed(R * 0.55); const up = { 6: 0.55, 7: 0.85 }[month] || 1, crotch = V(0, h * 0.28 * up, 0); limb(out.stalk, V(0, 0, 0), crotch, 0.016 * h, 0.012 * h, 6);
    const berry = (to, c, r, len) => { const g = [[0.35, 0.02], [0.95, 0], [1, -0.4], [0.75, -0.9], [0.2, -1]], ring = (j) => Array.from({ length: 8 }, (_, i) => c.clone().add(ray(i / 8 * TAU, r * g[j][0] * (i % 2 ? 0.86 : 1), len * g[j][1]))); for (let j = 0; j < 4; j++) { const x = ring(j), y = ring(j + 1); for (let i = 0; i < 8; i++) { const e = (i + 1) % 8; tri(to, x[i], x[e], y[i]); tri(to, x[e], y[e], y[i]); } } };
    for (let k = 0; k < 9; k++) {
      const f = Math.sqrt((k + 0.3) / 9), a = k * GOLD, tip = ray(a, R * 0.7 * f * up, h * up * (0.95 - 0.35 * f * f)); limb(out.stalk, crotch, tip, 0.011 * h, 0.005 * h, 4);
      for (let j = 0; j < 9; j++) { const t = 0.22 + 0.095 * j; leaf((j + k) % 3 ? out.leaf : out.leaf2, crotch.clone().lerp(tip, t), a + j * GOLD, R * 0.5 * (0.6 + 0.4 * up), old ? -0.9 : about(-0.3, 0.15), 0.27, 0.08); }
      const c = crotch.clone().lerp(tip, 0.62).add(ray(a + 1, R * 0.26, 0.02 * h)); if (month === 7) petals(out.bloom, c, V(Math.cos(a + 1), 0.2, Math.sin(a + 1)).normalize(), 6, 0.035 * h, 0.03 * h, 0.1); else if (month > 7 && !old && k % 3 !== 1) { limb(out.stalk, crotch.clone().lerp(tip, 0.62), c, 0.006 * h, 0.006 * h, 3); berry(month === 8 && k % 3 === 0 && k ? out.young : out.fruit, c, 0.062 * h, 0.15 * h); }
    }
    return { out, c: { ...GREENS, bloom: "white", fruit: "b", young: "pepper_young", ...(old ? { leaf: "leaf_autumn", leaf2: "straw", stalk: "straw" } : {}) } };
  } },
  /* A short row on twigs that hold it up. White flowers in June and July, pods in July, straw in August. */
  pea: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "pod", "stick", "soil"]), { V, out, limb, ray, about, leaf, ribbon, tri } = T, X = w / 2, Z = w / 4, old = month === 8, NZ = 12, rim = Array.from({ length: NZ }, (_, i) => V(Math.cos(i / NZ * TAU) * X * 0.97, 0.001, Math.sin(i / NZ * TAU) * Z * 0.9)); for (let i = 0; i < NZ; i++) tri(out.soil, V(0, 0.015, 0), rim[(i + 1) % NZ], rim[i]);
    if (!during(month, 5, 8)) return { out, c: { soil: "soil" } }; const up = { 5: 0.3, 6: 0.78 }[month] || 0.96;
    for (let k = 0; k < 5; k++) limb(out.stick, V((k / 4 - 0.5) * 1.7 * X, 0, 0), V((k / 4 - 0.5) * 1.75 * X + about(0, 0.04 * w), h * (k % 2 ? 0.92 : 1), about(0, 0.05 * w)), 0.0045 * h, 0.003 * h, 4);
    for (let k = 0; k < 9; k++) {
      const x = ((k + 0.5) / 9 - 0.5) * 1.75 * X, line = Array.from({ length: 6 }, (_, j) => V(x + Math.sin(j * 1.6 + k) * 0.035 * w, h * up * j / 5 * (k % 2 ? 0.92 : 1), Math.sin(j * 1.9 + k * 2) * Z * 0.4)); ribbon(out.stalk, line, 0.007 * h, 0.005 * h); ribbon(out.stalk, line, 0.007 * h, 0.005 * h, 1.571);
      for (let j = 1; j < 9; j++) { const p = T.along(line, j / 8.4), a = j * 2.2 + k, to = (j + k) % 3 ? out.leaf : out.leaf2, L = 0.075 * h * (month === 5 ? 0.7 : 1), q = p.clone().add(ray(a, L, 0.01 * h)); leaf(to, p, a + 0.9, L, old ? -0.5 : 0.1, 0.42, 0.06); leaf(to, p, a - 0.9, L, old ? -0.5 : 0.1, 0.42, 0.06); for (const s of [0.9, -0.9]) leaf(to, q, a + s, L * 0.9, old ? -0.6 : 0, 0.42, 0.06);
        if (month === 6 && j > 4 && (j + k) % 2 || month === 7 && j > 6 && k % 2) T.petals(out.bloom, p.clone().add(ray(a + 2, 0.045 * h, 0.02 * h)), ray(a + 2, 1, 0.2).normalize(), 4, 0.022 * h, 0.026 * h, 0.15);
        if (month >= 7 && j > 2 && (j + k) % 3 === 0) { const c = p.clone().add(ray(a + 2, 0.035 * h, 0)), e = c.clone().add(V(0, -0.075 * h, 0)), m = c.clone().lerp(e, 0.5); for (const s of [0, 1.571]) { const d = ray(a + s, 0.0095 * h, 0); tri(out.pod, c, m.clone().add(d), e); tri(out.pod, c, e, m.clone().sub(d)); } } }
    }
    return { out, c: { ...GREENS, stick: "cane", bloom: "b", pod: old ? "straw" : "leaf_light", ...(old ? { leaf: "straw", leaf2: "leaf_autumn", stalk: "straw" } : {}) } };
  } },
  /* A few onions half above the ground with round hollow leaves, that fall over and yellow in August when the onion is ready. */
  onion: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "fruit", "soil"]), { V, out, ray, about, arch, bed, limb, tri } = T, R = w / 2; bed(R); if (!during(month, 5, 8)) return { out, c: { soil: "soil" } };
    const up = { 5: 0.5, 6: 0.85 }[month] || 1, old = month === 8, size = { 5: 0.35, 6: 0.65 }[month] || 1;
    for (let k = 0; k < 5; k++) {
      const m = ray(k * 1.571, k ? R * 0.6 : 0, 0), r = R * 0.21 * size, g = [[0.75, 0], [1, 0.35], [0.85, 0.75], [0.35, 1.05], [0.2, 1.35]].map(([x, y]) => Array.from({ length: 9 }, (_, i) => m.clone().add(ray(i / 9 * TAU, r * x, r * y * 1.15)))); for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) { const e = (i + 1) % 9; tri(out.fruit, g[j][i], g[j][e], g[j + 1][i]); tri(out.fruit, g[j][e], g[j + 1][e], g[j + 1][i]); }
      for (let j = 0; j < 6; j++) { const a = j * GOLD + k, L = h * up * about(0.94, 0.06), foot = m.clone().setY(r * 1.35), line = old ? arch(foot, k * 1.3 + j * 0.25, R * 0.62, r * 2.2, 0.01 * h, 3) : arch(foot, a, R * (0.12 + 0.07 * j), L, L * (1 - 0.09 * j), 3), t = 0.016 * h; for (let i = 0; i < 3; i++) limb((j + k) % 3 ? out.leaf : out.leaf2, line[i], line[i + 1], t * [0.8, 1.1, 0.9][i], t * [1.1, 0.9, 0.1][i], 4); }
    }
    return { out, c: { ...GREENS, fruit: "b", ...(old ? { leaf: "straw", leaf2: "leaf_autumn" } : {}) } };
  } },
  /* Large curly leaves round a thick stem. Stands through the winter and carries the snow. */
  kale: { best: 9, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "snow", "soil"]), { V, out, limb, ray, about, tri, bed, blob, arch, ribbon } = T, R = w / 2; bed(R * 0.6); if (month === 4 || month === 5) return { out, c: { soil: "soil" } };
    const up = { 6: 0.4, 7: 0.7, 8: 0.9 }[month] || 1, winter = bare(month), n = winter ? 15 : 21, top = h * up * 0.55; limb(out.stalk, V(0, 0, 0), V(0, top, 0), 0.035 * h * up, 0.022 * h * up, 7);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = k * GOLD, L = R * (1.02 - 0.42 * t) * (0.4 + 0.6 * up), foot = V(0, top * (0.3 + 0.7 * t), 0), line = arch(foot, a, L, foot.y + h * up * (0.12 + (winter ? 0.26 : 0.34) * t), foot.y + h * up * ((winter ? -0.12 : 0) + 0.4 * t), 5), to = k % 3 ? out.leaf : out.leaf2, side = (s) => ray(a + s * 1.571, L, 0); ribbon(out.stalk, line, 0.035 * h * up, 0.01 * h * up);
      const W = [0, 0.1, 0.3, 0.36, 0.28, 0.06]; for (const s of [1, -1]) for (let j = 1; j < 5; j++) { const e = (i, d) => line[i].clone().addScaledVector(side(s), W[i] * d).add(V(0, (d > 0.6 ? ((i + k) % 2 ? 0.055 : -0.035) : 0.012) * h * up, 0)), m = line[j].clone().lerp(line[j + 1], 0.5).addScaledVector(side(s), (W[j] + W[j + 1]) * 0.62).add(V(0, ((j + k) % 2 ? -0.05 : 0.05) * h * up, 0)); tri(to, line[j], line[j + 1], e(j, 1)); tri(to, line[j + 1], e(j + 1, 1), e(j, 1)); tri(to, e(j, 1), e(j + 1, 1), m); }
      if (k % 2) blob(() => out.snow, line[3].clone().add(V(0, 0.03 * h, 0)), L * 0.26, 0.05 * h, -1, 0.3);
    }
    return { out, c: { ...GREENS, stalk: "b", leaf2: "kale_blue" } };
  } },
  /* Herbs share one form; the leaf, the way of growing and the months differ. */
  basil: { best: 7, draw: (rnd, m) => herb(rnd, m, { months: [6, 9], bed: true, n: 13, pairs: 7, L: 0.5, broad: 0.32, rise: 0.05, taper: 0.35, lean: 0.62, foot: 0.12, round: 0.3, from: 0.22, thick: 0.014, grow: { 6: 0.6 }, leaf2: "b" }) },
  mint: { best: 8, draw: (rnd, m) => herb(rnd, m, { months: [4, 10], n: 19, pairs: 8, L: 0.34, broad: 0.22, rise: 0.05, taper: 0.45, lean: 0.72, foot: 0.4, round: 0.22, from: 0.15, thick: 0.008, grow: { 4: 0.18, 5: 0.5, 6: 0.8 }, flower: [7, 9], heads: [2, 4, 0.022], look: (month) => (month === 10 ? { leaf: "leaf_autumn", leaf2: "straw" } : {}) }) },
  thyme: { best: 6, draw: (rnd, m) => herb(rnd, m, { n: 28, pairs: 7, L: 0.17, broad: 0.3, rise: 0.2, taper: 0.3, lean: 0.92, foot: 0.55, round: 0.45, from: 0.2, thick: 0.011, flower: [6, 7], heads: [1, 1, 0.045], wood: "bark" }) },
  rosemary: { best: 5, draw: (rnd, m) => herb(rnd, m, { n: 17, pairs: 15, L: 0.21, broad: 0.09, rise: 0.75, taper: 0.45, lean: 0.8, foot: 0.12, round: 0.3, from: 0.1, thick: 0.008, turn: 1.9, flower: [4, 5], heads: [2, 3, 0.015], along: true, wood: "bark" }) },
  /* A dense tuft of curly leaves on stalks of their own. Lives through a mild winter as a small tuft. */
  parsley: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "soil"]), { V, out, ray, about, limb, leaf } = T, R = w / 2; if (!during(month, 5, 10)) return empty(T, R * 0.8);
    const up = { 5: 0.45, 6: 0.8 }[month] || 1, n = 30;
    for (let k = 0; k < n; k++) { const f = Math.sqrt((k + 0.4) / n), a = k * GOLD, p = ray(a, R * 0.72 * f * up, h * up * (0.86 - 0.42 * f * f) * about(1, 0.06)); limb(out.stalk, ray(a, R * 0.1 * f, 0), p, 0.012 * h, 0.008 * h, 3); for (let j = 0; j < 3; j++) { const c = p.clone().add(ray(a + (j - 1) * 1.5, R * 0.13, j === 1 ? 0.03 * h : -0.02 * h)); for (let i = 0; i < 5; i++) leaf((k + j) % 3 ? out.leaf : out.leaf2, c, a + (j - 1) * 0.9 + (i - 2) * 0.75, R * 0.2, i % 2 ? 0.55 : -0.25, 0.32, 0.12); } }
    return { out, c: { ...GREENS, leaf2: "b" } };
  } },
  /* Thread-thin blue-green leaves and flat yellow umbels in July and August. Brown with seeds in September. */
  dill: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "soil"]), { V, out, limb, ray, about, ribbon, bed, blob, along } = T, R = w / 2, old = month === 9; bed(R * 0.55); if (!during(month, 6, 9)) return { out, c: { soil: "soil" } };
    const up = month === 6 ? 0.45 : 1, n = 5;
    for (let k = 0; k < n; k++) {
      const a = k * GOLD, f = Math.sqrt(k / n), foot = ray(a, R * 0.3 * f, 0), tip = ray(a, R * 0.62 * f, h * up * (k ? about(0.86, 0.06) : 0.96)), line = [foot, foot.clone().lerp(tip, 0.5), tip]; limb(out.stalk, foot, tip, 0.0065 * h, 0.0035 * h, 5);
      for (let j = 0; j < 5; j++) { const t = 0.12 + 0.15 * j, p = along(line, t), b = j * GOLD + k, L = R * (0.72 - 0.45 * t), q = p.clone().add(ray(b, L, L * (old ? 0.1 : 0.55))), to = (j + k) % 3 ? out.leaf : out.leaf2; ribbon(to, [p, q], 0.006 * h, 0.003 * h); for (let i = 0; i < 5; i++) for (const s of [1, -1]) { const e = p.clone().lerp(q, 0.3 + 0.16 * i), l = L * 0.42 * (1 - 0.1 * i); ribbon(to, [e, e.clone().add(ray(b + s * 0.75, l, l * (old ? -0.5 : 0.35)))], 0.012 * h, 0); } }
      if (month > 6) { const r = R * (k ? 0.3 : 0.38); for (let j = 0; j < 9; j++) { const g = Math.sqrt((j + 0.5) / 9), b = j * GOLD, e = tip.clone().add(ray(b, r * g, 0.055 * h - 0.02 * h * g * g)); ribbon(out.stalk, [tip, e], 0.003 * h, 0.0015 * h); blob(() => out.bloom, e, r * 0.19, 0.007 * h, 0, 0.3); } }
    }
    return { out, c: { ...GREENS, bloom: old ? "cane" : "b", ...(old ? { leaf: "straw", leaf2: "leaf_autumn", stalk: "straw" } : { leaf2: "leaf_light" }) } };
  } },
});

/* The rows of catalog.json without names, search words and sources, for people who only look at the home. Written by: node tests/check-catalogue.mjs --write */
export const rows = {
  potato: {"group":"Outdoor","m":[45,45,55],"f":["#4f7f3c","#f2ecf4"],"modeKey":"floor","template":"potato","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","yellow":"#e8c84a"}},
  cucumber: {"group":"Outdoor","m":[60,45,180],"f":["#5a8a42","#2f6a2c"],"modeKey":"floor","template":"cucumber","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","yellow":"#e8c84a"}},
  carrot: {"group":"Outdoor","m":[40,40,35],"f":["#5a9040","#e0762a"],"modeKey":"floor","template":"carrot","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","snow":"#eef3fb","soil":"#5a4636"}},
  lettuce: {"group":"Outdoor","m":[30,30,25],"f":["#7db04a","#c3d98a"],"modeKey":"floor","template":"lettuce","seasons":true,"pal":{"leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636"}},
  pepper: {"group":"Outdoor","m":[40,40,60],"f":["#4a7d38","#c8281e"],"modeKey":"floor","template":"pepper","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","pepper_young":"#5a8a34","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a","white":"#f4f3ea"}},
  pea: {"group":"Outdoor","m":[60,30,120],"f":["#6a9c50","#f4f3ea"],"modeKey":"floor","template":"pea","seasons":true,"pal":{"cane":"#8a7256","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  onion: {"group":"Outdoor","m":[30,30,45],"f":["#5f9460","#c98a3c"],"modeKey":"floor","template":"onion","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  kale: {"group":"Outdoor","m":[50,50,60],"f":["#4f7f5c","#a9bf86"],"modeKey":"floor","template":"kale","seasons":true,"pal":{"kale_blue":"#5f8a78","snow":"#eef3fb","soil":"#5a4636"}},
  basil: {"group":"Outdoor","m":[25,25,35],"f":["#5f9c3c","#8cbf5a"],"modeKey":"surface","template":"basil","seasons":true,"pal":{"leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636"}},
  parsley: {"group":"Outdoor","m":[25,25,25],"f":["#4a8a38","#76ad4c"],"modeKey":"surface","template":"parsley","seasons":true,"pal":{"leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636"}},
  rosemary: {"group":"Outdoor","m":[90,90,120],"f":["#5f7f60","#8fa0d0"],"modeKey":"floor","template":"rosemary","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","snow":"#eef3fb"}},
  thyme: {"group":"Outdoor","m":[30,30,20],"f":["#6f8a5c","#c79ac8"],"modeKey":"surface","template":"thyme","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","snow":"#eef3fb"}},
  mint: {"group":"Outdoor","m":[45,45,50],"f":["#4f8f48","#b9a3d0"],"modeKey":"surface","template":"mint","seasons":true,"pal":{"leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
  dill: {"group":"Outdoor","m":[60,60,100],"f":["#6f9c4c","#dcc840"],"modeKey":"floor","template":"dill","seasons":true,"pal":{"cane":"#8a7256","leaf_autumn":"#a8a04a","leaf_light":"#7da64c","snow":"#eef3fb","soil":"#5a4636","straw":"#b8a47a"}},
};
