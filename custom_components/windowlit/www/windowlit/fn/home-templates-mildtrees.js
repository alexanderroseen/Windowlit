/* Catalogue: trees and bushes of places with mild winters. They are drawn with the tools of garden-plants.js; the trees of the north are drawn there.
 * Colours: "a" = leaves, "b" = what the plant is chosen for: the flower, the fruit or the bark. Months are for Sweden, as for every plant: the look follows the month the card asks for. */
import { bare, crown, during, dome, GOLD, GREEN, growMore, LEAVES, tools } from "./garden-plants.js";

const ALWAYS = Object.fromEntries(Array.from({ length: 12 }, (_, k) => [k + 1, 1]));
/* Snow that lies on the top of an evergreen crown. */
const cap = ({ month, out, blob, sphere, h }, p) => { if (bare(month) && p.k % 2) blob(() => out.snow, sphere(0.86, p.a, 0.92), p.size * 0.42, 0.014 * h, -1, 0.3); };
/* Fruit that hangs in the outer leaves: n on each part of the crown, r = its size as a share of the height, long = how much higher than wide. */
const hangFruit = ({ out, blob, sphere, h }, p, n, r, long = 1, detail = -1) => { for (let k = 0; k < n; k++) blob(() => out.fruit, sphere(0.25 - 0.55 * k, p.a + (k % 2 ? 0.9 : -0.6), 0.9), r * h, r * h * long, detail); };
const dots = ({ out, scale, sphere, V, h }, p, n, L) => { for (let k = 0; k < n; k++) scale(out.bloom, sphere(0.85 - 1.3 * k / n, p.a + k * GOLD, 0.98), V(0, 1, 0), L * h, L * h * 0.8); };

/* Lemon and orange are one form: a low round crown, thick with glossy leaves all year. fruit(month) = its colour, or nothing. */
const citrus = (o) => ({ best: o.best, trunk: true, draw: (rnd, m) => { const fruit = o.fruit(m.month); return { out: crown(rnd, m, { low: 0.3, fork: 0.24, n: 15, wide: dome(0.8, 0.42, 2.1), rise: 0.7, arc: 0.04, size: 0.56, flat: 0.8, leaf: [0.42, 0.21, -0.16], full: ALWAYS, core: 0.52, trunk: 0.026, lead: 0.7,
  extra(T, p) { cap(T, p); if (fruit) hangFruit(T, p, 1, o.size, o.long, 0); if (during(m.month, 5, 6)) dots(T, p, 7, 0.026); } }),
  c: { ...GREEN, bloom: "white", fruit } }; } });

/* Palms. A trunk of one piece, thick(t) times r from the ground (0) to the top (1). */
const column = ({ body, out }, r, top, rings, thick) => body(out.wood, (t) => [r * thick(t), top * t], rings, 8, 0.03);
/* The rib of a long leaf: it leaves foot in the direction a, rising up radians, and sinks bend radians on the way. */
const frond = ({ ray }, foot, a, up, bend, L, n) => { const line = [foot]; for (let k = 0; k < n; k++) { const e = up - bend * (k + 0.5) / n * 1.6, l = L / n; line.push(line[k].clone().add(ray(a, l * Math.cos(e), l * Math.sin(e)))); } return line; };
/* Leaflets in pairs along a rib, in a V that opens upwards, longest in the middle. */
const feather = ({ tri, ray, along, V }, line, a, L, pairs, to) => {
  for (let k = 0; k < pairs; k++) { const t = 0.16 + 0.8 * k / (pairs - 1), p = along(line, t), q = along(line, Math.min(1, t + 0.075)), l = L * Math.sin(Math.PI * (0.18 + 0.72 * t)); for (const s of [1, -1]) tri(to, p, q, p.clone().add(ray(a + s * 1.571, 0.86 * l, 0.22 * l)).addScaledVector(q.clone().sub(p).normalize(), 0.62 * l)); }
};
/* A leaf like an open hand: n fingers over the angle 2 × open round c, tilted up radians, whose tips hang by droop. */
const fan = ({ tri, V }, c, a, up, L, n, open, droop, to) => {
  const o = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), s = V(-Math.sin(a), 0, Math.cos(a)), dir = (b, l) => c.clone().addScaledVector(o, Math.cos(b) * l).addScaledVector(s, Math.sin(b) * l);
  for (let k = 0; k < n; k++) { const b = open * (2 * (k + 0.5) / n - 1), half = open / n, l = L * (0.82 + 0.18 * Math.cos(b)), p = dir(b - half, 0.6 * l), q = dir(b + half, 0.6 * l), tip = dir(b, l); tip.y -= droop * l; tri(to, c, p, q); tri(to, p, tip, q); }
};

export const drawings = growMore({
  /* A short gnarled trunk that divides low down, and an airy grey-green crown of narrow leaves that are silver below. Tiny cream flowers in June and July; olives that turn from green to black. */
  olive: { best: 9, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.32, fork: 0.2, n: 18, stems: 2, wide: dome(0.72, 0.45, 2), rise: 0.75, arc: 0.02, crook: 0.09, size: 0.52, flat: 0.72, leaf: [0.46, 0.085, -0.12], full: ALWAYS, core: 0, most: 40, trunk: 0.034, lead: 0.62,
    extra(T, p) { cap(T, p); if (m.month >= 8) hangFruit(T, p, 3, 0.0085, 1.35); if (during(m.month, 6, 7)) dots(T, p, 6, 0.016); } }),
    c: { ...GREEN, wood: "olive_bark", leaf2: "olive_silver", bloom: "cream", fruit: m.month === 8 ? "leaf_light" : "b" } }) },
  lemon: citrus({ best: 7, size: 0.019, long: 1.3, fruit: () => "b" }),   // flowers and ripe fruit at the same time, all year
  orange: citrus({ best: 11, size: 0.0195, long: 1, fruit: (month) => (during(month, 7, 9) ? "leaf_light" : month >= 10 || month <= 4 ? "b" : null) }),
  /* Low and wide, with smooth grey limbs and large leaves like open hands. Purple figs in August and September, yellow leaves in October, bare in winter. */
  fig: { best: 9, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.2, fork: 0.12, n: 14, stems: 3, wide: dome(0.8, 0.4, 2), rise: 0.6, arc: 0.12, crook: 0.06, size: 0.5, flat: 0.7, leaf: [0.22, 0.1, -0.1], full: { 5: 0.1, 6: 0.1, 7: 0.1, 8: 0.1, 9: 0.1, 10: 0.06 }, core: 0, trunk: 0.03, lead: 0.6,
    extra(T, p) {
      const { month, out, leaf, sphere, V } = T; if (during(month, 8, 9)) hangFruit(T, p, 2, 0.013, 1.3); if (bare(month)) return;
      for (let k = 0; k < (month === 5 ? 7 : 10); k++) { const y = 0.97 - 1.5 * k / 10, b = p.a + k * GOLD, e = sphere(y, b, 0.76), L = p.size * (month === 5 ? 0.4 : 0.62); for (const [turn, l] of [[-1, 0.72], [0, 1], [1, 0.72]]) leaf((k + p.k) % 3 ? out.leaf : out.leaf2, e.clone().add(V(0, 0.01 * (k % 3), 0)), b + turn, L * l, -0.22, 0.3, 0.05); }
    } }), c: { ...GREEN, wood: "fig_bark", fruit: m.month === 8 ? "leaf_light" : "b", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : {}) } }) },
  /* A bush of many thin stems with small glossy leaves. Orange-red crinkled flowers in July and August, round red fruit with a crown in September and October, clear yellow leaves. */
  pomegranate: { best: 8, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.16, fork: 0.08, n: 18, stems: 5, wide: dome(0.68, 0.5, 1.8), rise: 1.1, arc: 0.12, size: 0.46, flat: 0.8, leaf: [0.42, 0.11, -0.1], full: LEAVES, core: 0, most: 34, trunk: 0.013, lead: 0.74,
    extra(T, p) {
      const { month, out, petals, sphere, V, h, blob } = T;
      if (during(month, 7, 8)) for (let k = 0; k < 2; k++) { const e = sphere(0.7 - 0.8 * k, p.a + k * 1.7, 0.9), f = V(Math.cos(p.a), 0.7, Math.sin(p.a)).normalize(); petals(out.bloom, e, f, 5, 0.022 * h, 0.018 * h, 0.5, k); }
      if (during(month, 9, 10) && p.k % 2) { const e = sphere(-0.15, p.a, 0.85); blob(() => out.fruit, e, 0.02 * h, 0.0195 * h, 0); petals(out.fruit, e.clone().add(V(0, -0.017 * h, 0)), V(0, -1, 0), 4, 0.01 * h, 0.008 * h, 1.2); }
    } }), c: { ...GREEN, bloom: "b", fruit: "b", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "pome_young", leaf2: "leaf_light" } : {}) } }) },
  /* A small tree with a dark trunk. Pale pink all over in April, long before the leaves; furry green husks from July that split in September. */
  almond: { best: 4, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.32, fork: 0.22, n: 17, wide: dome(0.72, 0.5, 2), rise: 0.95, arc: -0.04, size: 0.5, flat: 0.74, leaf: [0.52, 0.12, -0.32], full: LEAVES, core: 0.45, trunk: 0.024, lead: 0.68,
    extra(T, p) {
      const { month, out, blob, about, ribbon, sphere, h } = T;
      if (month === 4) for (let k = 0; k < 6; k++) { const e = sphere(0.95 - 0.3 * k, p.a + k * GOLD, 0.92); ribbon(out.wood, [k % 2 ? p.c : p.mid.clone().lerp(p.c, 0.6), e], 0.008 * h, 0); blob(() => (k % 3 ? out.bloom : out.pale), e, 0.031 * h * about(1, 0.2), 0.025 * h, -1, 0.5); }
      if (during(month, 7, 9)) hangFruit(T, p, 2, 0.008, 1.5);
    } }, ["pale"]), c: { ...GREEN, wood: "almond_bark", pale: "almond_pale", fruit: m.month === 9 ? "cane" : "sage_light", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : {}) } }) },
  /* A dense dark bush with leaves down to the ground that narrows upwards. Small cream flowers in May, lighter shoots in June. */
  bayLaurel: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "young", "bloom", "snow"]), { V, out, limb, ray, about, body, leaf, blob } = T, R = w / 2, n = 390, L = 0.034 * (w + h) / 2 + 0.03;
    const at = (t) => [R * 0.9 * (t < 0.3 ? 0.74 + 0.87 * t : Math.max(0.03, 1 - ((t - 0.3) / 0.7) ** 1.7 * 0.93)), h * (0.07 + 0.87 * t)];
    for (let k = 0; k < 4; k++) limb(out.wood, ray(k * 1.571, 0.09 * w, 0), ray(k * 1.571 + 0.3, 0.12 * w, h * 0.2), 0.011 * h, 0.008 * h, 5); body(out.leaf2, (t) => { const [r, y] = at(t); return [r * 0.72, y]; }, 7, 9, 0.06);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, a = k * GOLD, [r, y] = at(t), p = ray(a, r * about(0.84, 0.08), y); leaf(during(month, 5, 6) && k % 6 === 0 ? out.young : k % 5 < 3 ? out.leaf : out.leaf2, p, a + about(0, 0.7), L * about(1.75, 0.3), about(0.75, 0.35), 0.2, 0.06);
      if (month === 5 && k % 9 === 4) blob(() => out.bloom, ray(a, r * 1.02, y + 0.01 * h), 0.009 * h, 0.009 * h, -1); if (k % 24 === 11 && t > 0.15) blob(() => out.snow, ray(a, r * 0.95, y + 0.02 * h), 0.11 * R, 0.012 * h, -1, 0.3);
    }
    return { out, c: { ...GREEN, wood: "b", bloom: "cream", young: "leaf_light" } };
  } },
  /* A tall dark column, pointed at the top, that keeps its shape by itself. Round cones sit on it all year. */
  italianCypress: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "young", "fruit", "snow"]), { out, V, tri, limb, ray, about, body, blob } = T, R = w / 2, n = 560, L0 = Math.min(h * 0.06, w * 0.55);
    const at = (t) => [R * (t < 0.35 ? 0.72 + 0.8 * t : Math.max(0.015, 1 - ((t - 0.35) / 0.65) ** 2.3)), h * (0.035 + 0.92 * t)];
    limb(out.wood, V(0, 0, 0), V(0, h * 0.07, 0), 0.09 * w + 0.004 * h, 0.08 * w + 0.004 * h, 6); body(out.leaf2, (t) => { const [r, y] = at(t); return [r * 0.8, y * 0.985]; }, 8, 9);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, a = k * GOLD, [r, y] = at(t), L = L0 * about(1, 0.25), foot = ray(a, r * 0.74, y), tip = ray(a + about(0, 0.1), Math.min(R, r * about(0.95, 0.05)), Math.min(h, y + L)), side = ray(a + 1.571 + about(0, 0.4), L * 0.2, 0), mid = foot.clone().lerp(tip, 0.5), to = during(month, 5, 6) && k % 5 === 0 ? out.young : k % 5 < 3 ? out.leaf : out.leaf2;
      tri(to, foot, mid.clone().add(side), tip); tri(to, foot, tip, mid.clone().sub(side));
      if (k % 37 === 9 && t < 0.85) blob(() => out.fruit, ray(a, r * 0.97, y), 0.026 * w, 0.026 * w, -1); if (k % 40 === 21 && t > 0.1) blob(() => out.snow, tip.clone().lerp(mid, 0.4), L * 0.4, L * 0.16, -1, 0.3);
    }
    return { out, c: { ...GREEN, wood: "bark", leaf2: "conifer_dark", fruit: "b", young: "sage_light" } };
  } },
  /* Tall and thin with peeling red-brown bark, and round silver leaves on hanging twigs that let the light through. New leaves are paler in May and June. */
  silverDollarGum: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.3, fork: 0.3, n: 17, wide: dome(0.62, 0.35, 1.9), rise: 0.95, arc: -0.08, crook: 0.05, size: 0.54, flat: 0.85, leaf: [0.3, 0.27, -0.2], full: ALWAYS, core: 0.34, most: 32, trunk: 0.016, lead: 0.84,
    extra(T, p) { cap(T, p); const { out, ribbon, sphere, V, h } = T; for (let k = 0; k < 3; k++) { const e = sphere(-0.2 - 0.25 * k, p.a + k * 2.1, 0.9); ribbon(out.wood, [p.c, e, e.clone().add(V(0, -0.02 * h, 0))], 0.0035 * h, 0); } } }),
    c: { ...GREEN, wood: "b", leaf2: during(m.month, 5, 6) ? "gum_young" : "gum_dark" } }) },
  /* A thick straight trunk with a diamond for every leaf that has fallen, a swelling of old leaf stalks, and some forty feather leaves in a round crown. Cream flowers in May and June, orange dates in July to September. */
  canaryDatePalm: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "scar", "leaf", "leaf2", "bloom", "fruit", "snow"]), { V, out, tri, ray, about, limb, body, blob } = T, R = w / 2, top = Math.max(0.3 * h, h - 0.78 * R), r = Math.min(0.11 * R, 0.06 * h), n = 40;
    column(T, r, top, 11, (t) => (t < 0.06 ? 1.25 : t > 0.9 ? 1 + 2.6 * (t - 0.9) : 1));
    for (let k = 0; k < 44; k++) { const y = top * (0.04 + 0.86 * k / 44), a = k * GOLD, at = (d, f, up) => ray(a + d, r * f, y + up); tri(out.scar, at(-0.32, 1.05, 0), at(0, 1.1, 0.055 * top), at(0.32, 1.05, 0)); }
    body(out.scar, (t) => [r * (1.3 + 1.1 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.85 * t))) * (t > 0.98 ? 0.2 : 1), top - 1.1 * r + 3 * r * t], 3, 9, 0.08);
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), line = frond(T, ray(k * GOLD, 0.5 * r, top + 0.6 * r), k * GOLD, 1.5 - 1.75 * t, 0.75 + 0.35 * t, R * about(1.03 - 0.1 * t, 0.03), 5); feather(T, line, k * GOLD, 0.2 * R * about(1, 0.08), 11, k % 3 ? out.leaf : out.leaf2);
      if (bare(month) && k % 4 === 1 && t < 0.6) blob(() => out.snow, line[2].clone().add(V(0, 0.03 * R, 0)), 0.12 * R, 0.03 * R, -1, 0.3);
    }
    if (during(month, 5, 9)) for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.3, e = ray(a, 0.36 * R, top + 0.05 * R), to = month <= 6 ? out.bloom : out.fruit; limb(out.scar, ray(a, r, top + 0.5 * r), e, 0.012 * R, 0.008 * R, 3); for (let j = 0; j < 3; j++) blob(() => to, e.clone().add(ray(a + j - 1, 0.05 * R, -0.05 * R * j)), 0.06 * R, 0.1 * R, -1, 0.4); }
    return { out, c: { wood: "b", scar: "palm_scar", leaf: "a", leaf2: "palm_dark", bloom: "cream", fruit: "date_orange", snow: "snow" } };
  } },
  /* A thin trunk that swells at the foot, high up a round head of fans whose tips hang, and under it a skirt of dead leaves. Cream flowers in July, small black fruit in August to October. */
  mexicanFanPalm: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "dead", "stalk", "bloom", "fruit", "snow"]), { V, out, ray, about, ribbon, blob } = T, R = w / 2, top = Math.max(0.3 * h, h - 0.9 * R), r = Math.min(0.11 * R, 0.03 * h), n = 30;
    column(T, r, top, 12, (t) => 1 + 0.9 * (1 - Math.min(1, t / 0.12)) ** 2 - 0.25 * t);
    for (let k = 0; k < 26; k++) { const a = k * GOLD, y = top - R * (0.06 + 0.8 * k / 26), foot = ray(a, 0.9 * r, y), end = ray(a, r + R * (0.24 - 0.12 * k / 26), y - 0.22 * R); fan(T, end, a, -1.35, 0.42 * R, 5, 1, 0.05, out.dead); ribbon(out.dead, [foot, end], 0.03 * R, 0.02 * R); }
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = k * GOLD, up = 1.45 - 1.75 * t, L = 0.5 * R * about(1, 0.05), foot = ray(a, 0.6 * r, top), end = foot.clone().add(ray(a, L * Math.cos(up), L * Math.sin(up))); ribbon(out.stalk, [foot, end], 0.028 * R, 0.018 * R);
      fan(T, end, a, up - 0.35, 0.5 * R, 9, 1.25, 0.34, k % 3 ? out.leaf : out.leaf2); if (bare(month) && k % 4 === 1 && t < 0.6) blob(() => out.snow, end.clone().add(V(0, 0.05 * R, 0)), 0.14 * R, 0.035 * R, -1, 0.3);
    }
    if (during(month, 7, 10)) for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.5, p = [ray(a, r, top), ray(a, 0.55 * R, top + 0.12 * R), ray(a, 0.86 * R, top - 0.14 * R), ray(a, 0.94 * R, top - 0.42 * R)]; ribbon(out.stalk, p, 0.02 * R, 0.01 * R); for (let j = 0; j < 7; j++) blob(() => (month === 7 ? out.bloom : out.fruit), p[2].clone().lerp(p[3], j / 6).add(ray(j * GOLD, 0.05 * R, 0)), (month === 7 ? 0.05 : 0.03) * R, (month === 7 ? 0.06 : 0.035) * R, -1, 0.3); }
    return { out, c: { wood: "b", leaf: "a", leaf2: "palm_dark", dead: "palm_dead", stalk: "leaf_light", bloom: "cream", fruit: "seed_dark", snow: "snow" } };
  } },
  /* Small, with a trunk wrapped in brown hairy fibre that is thickest at the top, and stiff fans on long stalks. Yellow flowers hang among them in July and August, blue-black fruit in September and October. */
  windmillPalm: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "fibre", "leaf", "leaf2", "stalk", "bloom", "fruit", "snow"]), { V, out, ray, about, ribbon, blob } = T, R = w / 2, top = Math.max(0.3 * h, h - 0.85 * R), r = Math.min(0.1 * R, 0.05 * h), n = 26;
    column(T, r, top, 9, (t) => 0.75 + 0.5 * t);
    for (let k = 0; k < 70; k++) { const t = (k + 0.5) / 70, a = k * GOLD, y = top * (0.05 + 0.95 * t), q = r * (0.75 + 0.5 * t); ribbon(out.fibre, [ray(a, q, y), ray(a + about(0, 0.3), q * about(1.5, 0.2), y - about(0.07, 0.03) * top)], 0.5 * r, 0); }
    for (let k = 0; k < n; k++) {
      const t = k / (n - 1), a = k * GOLD, up = 1.4 - 1.9 * t, L = 0.52 * R * about(1, 0.06), foot = ray(a, 0.5 * r, top - 0.06 * R * t), end = foot.clone().add(ray(a, L * Math.cos(up), L * Math.sin(up))); ribbon(out.stalk, [foot, end], 0.03 * R, 0.022 * R);
      fan(T, end, a, up - 0.25, 0.47 * R, 13, 1.75, 0.12, k % 3 ? out.leaf : out.leaf2); if (bare(month) && k % 4 === 1 && t < 0.6) blob(() => out.snow, end.clone().add(V(0, 0.05 * R, 0)), 0.15 * R, 0.035 * R, -1, 0.3);
    }
    if (during(month, 7, 10)) for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.8, p = [ray(a, r, top), ray(a, 0.3 * R, top + 0.08 * R), ray(a, 0.46 * R, top - 0.12 * R), ray(a, 0.5 * R, top - 0.36 * R)]; ribbon(out.stalk, p, 0.04 * R, 0.02 * R); for (let j = 0; j < 9; j++) blob(() => (month <= 8 ? out.bloom : out.fruit), p[2].clone().lerp(p[3], j / 8).add(ray(j * GOLD, 0.07 * R, 0)), (month <= 8 ? 0.055 : 0.032) * R, (month <= 8 ? 0.06 : 0.036) * R, -1, 0.3); }
    return { out, c: { wood: "b", fibre: "palm_fibre", leaf: "a", leaf2: "palm_dark", stalk: "leaf_light", bloom: "yellow", fruit: "berry_blue", snow: "snow" } };
  } },
});
export const rows = {
  olive: {"group":"Outdoor","m":[460,460,610],"f":["#7f9068","#3b2f3a"],"modeKey":"floor","template":"olive","seasons":true,"pal":{"cream":"#efe6bf","leaf_light":"#7da64c","olive_bark":"#7d7466","olive_silver":"#a9b59c","snow":"#eef3fb"}},
  lemon: {"group":"Outdoor","m":[310,310,320],"f":["#4a7d38","#f2cf2e"],"modeKey":"floor","template":"lemon","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","snow":"#eef3fb","white":"#f4f3ea"}},
  orange: {"group":"Outdoor","m":[310,310,400],"f":["#437534","#ee8a1d"],"modeKey":"floor","template":"orange","seasons":true,"pal":{"bark":"#6b5540","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb","white":"#f4f3ea"}},
  fig: {"group":"Outdoor","m":[350,350,350],"f":["#568a3e","#5a3a58"],"modeKey":"floor","template":"fig","seasons":true,"pal":{"fig_bark":"#9a958b","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","snow":"#eef3fb"}},
  pomegranate: {"group":"Outdoor","m":[250,250,320],"f":["#5f9040","#d2402a"],"modeKey":"floor","template":"pomegranate","seasons":true,"pal":{"bark":"#6b5540","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","pome_young":"#a87a4a","snow":"#eef3fb"}},
  almond: {"group":"Outdoor","m":[600,600,600],"f":["#5f9040","#eeb8c8"],"modeKey":"floor","template":"almond","seasons":true,"pal":{"almond_bark":"#54463c","almond_pale":"#f8e9ec","cane":"#8a7256","leaf_autumn":"#a8a04a","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","leaf_yellow":"#d9bb3f","sage_light":"#9fae8c","snow":"#eef3fb"}},
  bayLaurel: {"group":"Outdoor","m":[250,250,300],"f":["#3f6b38","#6a6258"],"modeKey":"floor","template":"bayLaurel","seasons":true,"pal":{"cream":"#efe6bf","leaf_dark":"#3a5f2c","leaf_light":"#7da64c","snow":"#eef3fb"}},
  italianCypress: {"group":"Outdoor","m":[120,120,900],"f":["#40613a","#7a6a54"],"modeKey":"floor","template":"italianCypress","seasons":true,"pal":{"bark":"#6b5540","conifer_dark":"#2c4632","sage_light":"#9fae8c","snow":"#eef3fb"}},
  silverDollarGum: {"group":"Outdoor","m":[350,350,800],"f":["#9db5ab","#8a5a44"],"modeKey":"floor","template":"silverDollarGum","seasons":true,"pal":{"gum_dark":"#7f9a90","gum_young":"#c3d3cd","snow":"#eef3fb"}},
  canaryDatePalm: {"group":"Outdoor","m":[750,750,1200],"f":["#5d8a45","#8a7358"],"modeKey":"floor","template":"canaryDatePalm","seasons":true,"pal":{"cream":"#efe6bf","date_orange":"#d98a2b","palm_dark":"#456f38","palm_scar":"#a68c6a","snow":"#eef3fb"}},
  mexicanFanPalm: {"group":"Outdoor","m":[300,300,1500],"f":["#5f9440","#9a8b7a"],"modeKey":"floor","template":"mexicanFanPalm","seasons":true,"pal":{"cream":"#efe6bf","leaf_light":"#7da64c","palm_dark":"#456f38","palm_dead":"#a88a5c","seed_dark":"#3a2a22","snow":"#eef3fb"}},
  windmillPalm: {"group":"Outdoor","m":[200,200,300],"f":["#4f7f3e","#6b5138"],"modeKey":"floor","template":"windmillPalm","seasons":true,"pal":{"berry_blue":"#3f4f8f","leaf_light":"#7da64c","palm_dark":"#456f38","palm_fibre":"#7d6246","snow":"#eef3fb","yellow":"#e8c84a"}},
};
