/* Catalogue: flowering bushes, climbers and rosettes of places with mild winters. They are drawn with the tools of garden-plants.js; roses, hydrangeas and lavender are drawn there.
 * Colours: "a" = leaves, "b" = what the plant is chosen for, most often the flower. Months are for Sweden, as for every plant. The climbers stand by themselves and have no trellis. */
import { bare, during, GOLD, growMore, tools } from "./garden-plants.js";
import { climb } from "./home-templates-climbers.js";

const EVER = { wood: "bark", snow: "snow", leaf: "a", leaf2: "leaf_dark", bloom: "b" };
/* An evergreen bush of shoots from the ground, with leaves in rings round each. n shoots of `rings` rings with `round` leaves; L, broad = the leaf; dy = how it stands or hangs;
 * lean = how far out the shoots go, foot = where they start; low = where the leaves begin; tip(T, end, direction, number) = what sits at the end of a shoot. */
function bush(rnd, { w, h, month }, o, more = []) {
  const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "snow", ...more]), { V, out, limb, ray, about, leaf, blob, along } = T, R = w / 2;
  for (let k = 0; k < o.n; k++) {
    const f = Math.sqrt((k + 0.3) / o.n), a = k * GOLD, top = h * (1 - o.dome * f ** 2.4) * (k ? about(0.92, 0.05) : 0.96), end = ray(a, R * o.lean * f, top), foot = ray(a, R * o.foot * f, 0), line = [foot, foot.clone().lerp(end, 0.55).add(ray(a, R * 0.1 * f, 0)), end];
    limb(out.wood, line[0], line[1], o.thick * h, o.thick * h * 0.7, 4); limb(out.wood, line[1], line[2], o.thick * h * 0.7, o.thick * h * 0.3, 3);
    for (let j = 0; j < o.rings; j++) { const t = o.low + (0.97 - o.low) * j / (o.rings - 1), p = along(line, t); for (let i = 0; i < o.round; i++) leaf((i + j + k) % 5 < 3 ? out.leaf : out.leaf2, p, a + j * 1.1 + i * 6.283 / o.round, R * o.L * about(1, 0.14) * (1 - 0.25 * t), o.dy + (t > 0.9 ? 0.35 : 0), o.broad, 0.07); }
    if (bare(month) && k % 2) blob(() => out.snow, end.clone(), R * 0.17, 0.022 * h, -1, 0.3);
    o.tip?.({ ...T, h, R, month }, end, V(Math.cos(a) * f, 0.75, Math.sin(a) * f).normalize(), k);
  }
  return out;
}

export const drawings = growMore({
  /* Straight shoots with long narrow leaves in threes, and loose bunches of pink flowers at the ends from July to September. */
  oleander: { best: 8, draw: (rnd, m) => ({ out: bush(rnd, m, { n: 18, rings: 7, round: 3, L: 0.4, broad: 0.1, dy: 0.45, lean: 0.8, foot: 0.22, dome: 0.42, low: 0.1, thick: 0.008,
    tip({ out, petals, ray, h, month }, end, f, k) { if (!during(month, 7, 9) || k % 7 >= (month === 8 ? 6 : 4)) return; for (let j = 0; j < 3; j++) petals(j ? out.bloom : out.pale, end.clone().add(ray(j * 2.094 + k, j ? 0.028 * h : 0, 0.012 * h * (j % 2))), f, 5, 0.024 * h, 0.019 * h, 0.2, j * 0.4); } }, ["pale"]), c: { ...EVER, pale: "oleander_pale" } }) },
  /* Large open flowers, one by one, with a long yellow column in the middle, among broad glossy leaves. */
  chineseHibiscus: { best: 8, draw: (rnd, m) => ({ out: bush(rnd, m, { n: 16, rings: 9, round: 3, L: 0.33, broad: 0.3, dy: -0.12, lean: 0.76, foot: 0.2, dome: 0.4, low: 0.1, thick: 0.009,
    tip({ out, petals, limb, blob, h, month }, end, f, k) { if (!during(month, 7, 9) || k % 5 > (month === 8 ? 3 : 2)) return; const c = end.clone().addScaledVector(f, 0.02 * h), e = c.clone().addScaledVector(f, 0.055 * h); petals(out.bloom, c, f, 5, 0.052 * h, 0.05 * h, 0.35, k * 0.3); limb(out.eye, c, e, 0.004 * h, 0.003 * h, 3); blob(() => out.eye, e, 0.007 * h, 0.007 * h, -1); } }, ["eye"]), c: { ...EVER, eye: "yellow" } }) },
  /* Arching twigs with short stiff leaves and red brushes of thin threads round the twig in June and July. Beads of seed stay on the wood below. */
  bottlebrush: { best: 6, draw: (rnd, m) => ({ out: bush(rnd, m, { n: 15, rings: 10, round: 3, L: 0.23, broad: 0.13, dy: 0.5, lean: 0.82, foot: 0.12, dome: 0.4, low: 0.1, thick: 0.008,
    tip({ out, limb, leaf, ray, blob, h, month }, end, f, k) {
      if (during(month, 6, 7)) { if (month === 7 && k % 2) return; const c = (t) => end.clone().addScaledVector(f, t * h); limb(out.bloom, c(-0.045), c(0.04), 0.019 * h, 0.015 * h, 6); for (let j = 0; j < 6; j++) leaf(out.bloom, c(-0.04 + 0.014 * j), j * GOLD, 0.032 * h, 0.25, 0.22, 0.05); }
      else if (k % 2) for (let j = 0; j < 2; j++) blob(() => out.seed, end.clone().addScaledVector(f, -0.02 * h * (j + 1)).add(ray(j * 2, 0.006 * h, 0)), 0.006 * h, 0.006 * h, -1);
    } }, ["seed"]), c: { ...EVER, seed: "cane" } }) },
  /* Long thorny shoots hidden by papery bracts from July to September, three round each tiny cream flower. Green in the other months. */
  bougainvillea: { best: 8, draw(rnd, m) {
    const { w, h, month } = m, T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "deep", "eye", "snow"]), { V, out, limb, ray, about, leaf, petals, scale } = T, spots = climb(T, rnd, m, { n: 8, steps: 7, thick: 0.003 * h, z: 0.5, snow: bare(month) }), L = Math.min(0.2, 0.056 * h), flower = during(month, 7, 9);
    limb(out.wood, V(0, 0, 0), V(0.03 * w, h * 0.14, 0), 0.01 * h, 0.007 * h, 5);
    spots.forEach(([p, u, k]) => {
      if (u < 0.1) return; const a = about(0, 3.1); for (let j = 0; j < (flower ? 2 : 3); j++) leaf((j + k) % 3 ? out.leaf : out.leaf2, p, a + j * 2.1, L * about(1, 0.15), -0.2, 0.36, 0.08);
      if (flower && u > 0.3 && k % 5 < (month === 8 ? 3 : 2)) for (let j = 0; j < 2; j++) { const face = p.z >= 0 ? 1 : -1, f = V(about(0, 0.7), about(0.3, 0.3), face).normalize(), c = p.clone().add(ray(a + j * 2.6, L * 0.8, L * 0.3)).addScaledVector(f, L * 0.6); petals((j + k) % 3 ? out.bloom : out.deep, c, f, 3, L * 0.82, L * 0.85, 0.55, j); if (!j) scale(out.eye, c.clone().addScaledVector(f, L * 0.3), f, L * 0.2, L * 0.2); }
    });
    return { out, c: { wood: "bark", snow: "snow", leaf: "a", leaf2: "leaf_dark", bloom: "b", deep: "bougain_deep", eye: "cream" } };
  } },
  /* Thin twining stems with feathery leaves, and clusters of small white stars from July to September. The leaves fall where the winter is cold. */
  commonJasmine: { best: 8, draw(rnd, m) {
    const { w, h, month } = m, T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "bud", "snow"]), { V, out, ray, about, leaf, petals, blob } = T, green = !bare(month), spots = climb(T, rnd, m, { n: 7, steps: 7, thick: 0.0021 * h, z: 0.36, snow: !green }), L = Math.min(0.18, 0.052 * h) * (month === 5 ? 0.7 : 1);
    spots.forEach(([p, u, k]) => {
      if (green) { const a = about(0, 3.1), q = p.clone().add(ray(a, L * 1.5, -0.2 * L)); for (const s of [1, -1]) leaf(out.leaf2, p.clone().lerp(q, 0.4), a + s * 1.1, L, -0.1, 0.24, 0.05); leaf(out.leaf, q, a, L * 1.35, -0.2, 0.24, 0.05); }
      if (during(month, 7, 9) && u > 0.25 && k % 7 < (month === 8 ? 2 : 1)) { const face = p.z >= 0 ? 1 : -1; for (let j = 0; j < 3; j++) { const f = V(about(0, 0.5), 0.35, face).normalize(), c = p.clone().add(V((j - 1) * L * 0.6, (j % 2) * L * 0.5, face * L * 1.1)); if (j === 2) blob(() => out.bud, c, 0.12 * L, 0.3 * L, -1); else petals(out.bloom, c, f, 5, L * 0.5, L * 0.26, 0.1, j); } }
    });
    return { out, c: { wood: "cane", snow: "snow", bud: "bloom_pale", bloom: "b", ...(month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
  /* A rosette of thick blue-grey leaves with thorns along the edge and a dark spine at the tip. The newest stand close together in the middle and are paler in early summer. */
  centuryPlant: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "young", "spine", "snow"]), { V, out, tri, ray, about, arch, limb, blob } = T, R = w / 2, n = 24, fresh = during(month, 5, 6);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = k * GOLD, reach = R * (0.97 - 0.74 * t ** 1.8), high = h * (0.36 + 0.6 * t ** 0.8) * (k ? about(1, 0.04) : 1), line = arch(ray(a, 0.05 * R, 0.02 * h), a, reach, high, high * (k % 6 === 0 && t < 0.5 ? 0.72 : 0.97), 6), W = [0.09, 0.115, 0.13, 0.12, 0.09, 0.05, 0].map((v) => v * R * (1.1 - 0.62 * t)), side = ray(a + 1.571, 1, 0), to = fresh && t > 0.7 ? out.young : out.leaf;
      const edge = (j, s) => line[j].clone().addScaledVector(side, s * W[j]).add(V(0, W[j] * 0.55, 0));
      for (let j = 0; j < 6; j++) for (const s of [1, -1]) {
        tri(to, line[j], line[j + 1], edge(j, s)); if (j < 5) tri(to, line[j + 1], edge(j + 1, s), edge(j, s));
        const low = (i) => line[i].clone().add(V(0, -W[i] * 0.45, 0)); tri(out.leaf2, low(j), edge(j, s), low(j + 1)); if (j < 5) { tri(out.leaf2, low(j + 1), edge(j, s), edge(j + 1, s)); if (j) { const e = edge(j, s), g = edge(j + 1, s), q = e.clone().lerp(g, 0.5); tri(out.spine, e.clone().lerp(g, 0.38), e.clone().lerp(g, 0.62), q.clone().addScaledVector(side, s * 0.022 * R).add(V(0, 0.012 * R, 0))); } }
      }
      const d = line[6].clone().sub(line[5]).normalize(); limb(out.spine, line[6].clone().addScaledVector(d, -0.03 * R), line[6].clone().addScaledVector(d, 0.02 * R), 0.011 * R, 0.001, 3); if (k % 3 === 1 && t < 0.85) blob(() => out.snow, line[3].clone().add(V(0, 0.03 * h, 0)), 0.13 * R, 0.025 * h, -1, 0.3);
    }
    return { out, c: { leaf: "a", leaf2: "agave_under", young: "agave_young", spine: "b", snow: "snow" } };
  } },
  /* A clump of long strap leaves that stays green, and bare stalks with a globe of blue trumpets in July and August. Dry seed heads until October. */
  agapanthus: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "tip", "snow"]), { V, out, limb, ray, about, ribbon, arch, petals, blob } = T, R = w / 2, flower = during(month, 7, 8), dry = during(month, 9, 10), n = 40;
    for (let k = 0; k < n; k++) { const f = Math.sqrt((k + 0.5) / n), a = k * GOLD, high = h * (0.56 - 0.22 * f) * about(1, 0.1), line = arch(ray(a, R * 0.2 * f, 0), a, R * (0.35 + 0.62 * f), high, high * (0.75 - 0.5 * f), 5); ribbon(k % 3 ? out.leaf : out.leaf2, line, 0.036 * h, 0.012 * h); if (bare(month) && k % 6 === 1) blob(() => out.snow, line[3].clone().add(V(0, 0.012 * h, 0)), 0.13 * R, 0.018 * h, -1, 0.3); }
    if (flower || dry || month === 6) for (let k = 0; k < 5; k++) {
      const a = k * GOLD + 0.4, f = Math.sqrt(k / 5), end = ray(a, R * 0.6 * f, h * (month === 6 ? 0.68 : k ? about(0.84, 0.04) : 0.9)); limb(out.stalk, ray(a, R * 0.15 * f, 0), end, 0.007 * h, 0.005 * h, 4); if (month === 6) { blob(() => out.tip, end.clone().add(V(0, 0.02 * h, 0)), 0.014 * h, 0.035 * h, -1); continue; }
      for (let j = 0; j < 17; j++) { const y = 1 - 1.55 * (j + 0.5) / 17, b = j * GOLD, q = Math.sqrt(1 - y * y), d = V(Math.cos(b) * q, y, Math.sin(b) * q), e = end.clone().addScaledVector(d, 0.066 * h); ribbon(out.stalk, [end, e], 0.003 * h, 0.002 * h); if (dry) { if (j % 2) blob(() => out.tip, e, 0.007 * h, 0.012 * h, -1); } else petals(j % 4 ? out.bloom : out.tip, e.clone().addScaledVector(d, -0.012 * h), d, 5, 0.034 * h, 0.017 * h, 0.9, j); }
    }
    return { out, c: { snow: "snow", leaf: "a", leaf2: "leaf_light", stalk: dry ? "straw" : "leaf_light", bloom: "b", tip: dry ? "seed_dark" : month === 6 ? "leaf_light" : "agapanthus_pale" } };
  } },
});
export const rows = {
  oleander: {"group":"Outdoor","m":[200,200,240],"f":["#4f7a48","#e0628c"],"modeKey":"floor","template":"oleander","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","oleander_pale":"#f0b5c6","snow":"#eef3fb"}},
  chineseHibiscus: {"group":"Outdoor","m":[160,160,180],"f":["#3f7434","#d8283c"],"modeKey":"floor","template":"chineseHibiscus","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","snow":"#eef3fb","yellow":"#e8c84a"}},
  bottlebrush: {"group":"Outdoor","m":[300,300,300],"f":["#5f8250","#c8202e"],"modeKey":"floor","template":"bottlebrush","seasons":true,"pal":{"bark":"#6b5540","cane":"#8a7256","leaf_dark":"#3a5f2c","snow":"#eef3fb"}},
  bougainvillea: {"group":"Outdoor","m":[200,50,320],"f":["#4f8038","#d42a86"],"modeKey":"floor","template":"bougainvillea","seasons":true,"pal":{"bark":"#6b5540","bougain_deep":"#a11f68","cream":"#efe6bf","leaf_dark":"#3a5f2c","snow":"#eef3fb"}},
  commonJasmine: {"group":"Outdoor","m":[160,45,300],"f":["#4a7f3a","#f7f5ee"],"modeKey":"floor","template":"commonJasmine","seasons":true,"pal":{"bloom_pale":"#f0c3d4","cane":"#8a7256","leaf_autumn":"#a8a04a","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","snow":"#eef3fb"}},
  centuryPlant: {"group":"Outdoor","m":[200,200,180],"f":["#8fa79a","#4a3428"],"modeKey":"floor","template":"centuryPlant","seasons":true,"pal":{"agave_under":"#6f8a80","agave_young":"#a9bfae","snow":"#eef3fb"}},
  agapanthus: {"group":"Outdoor","m":[60,60,100],"f":["#5a8f46","#4f63c4"],"modeKey":"floor","template":"agapanthus","seasons":true,"pal":{"agapanthus_pale":"#8f9fe0","leaf_light":"#7da64c","seed_dark":"#3a2a22","snow":"#eef3fb","straw":"#b8a47a"}},
};
