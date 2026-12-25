/* The plants of the garden: trees, shrubs, hedges, flowers and vegetables. Plants in pots are in potted-plants.js. */
import * as THREE from "../three.module.min.js";
import { hydrangea } from "./hydrangea.js";
import { plantShape, shaper, shades, species } from "./plant-shapes.js";
import { random, treeGeo } from "./tree-shapes.js";
const NN = (n, f) => Array.from({ length: n }, (_, k) => f(k));

/* Outdoor species. One model per species: the size is the saved measure, the look follows the month and the snow and is never saved.
 * The drawings are the ones the garden map and the trees already use, made lighter for the catalogue. Colours: "a" = foliage, "b" = what the
 * species is chosen for (flower, fruit or bark), the rest are the garden map's colour names and stand in the catalogue row's palette. */
const TAU = Math.PI * 2, MAX_TRIANGLES = 1480;
const light = (detail) => Object.assign({}, THREE, { IcosahedronGeometry: class extends THREE.IcosahedronGeometry { constructor(r, d) { super(r, Math.min(d, detail)); } } });
const bare = (month) => month >= 11 || month <= 4;
const points = (g) => (g ? Array.from((g.index ? g.toNonIndexed() : g).attributes.position.array) : []);
const listed = (type, words = "", own = {}) => ({ ...species(type, { nameLabel: words }), ...own });

// draw = how it is drawn, s = the garden map's description, best = the month the catalogue shows, b = the part that takes the second colour
const OUTDOOR = {
  thujaSmaragd: { draw: "thuja", best: 7, b: "wood" },
  spruce: { draw: "crown", tree: "spruce", best: 7, b: "wood" },
  scotsPine: { draw: "crown", tree: "pine", best: 7, b: "wood" },
  conifer: { draw: "crown", tree: "spruce", best: 7, b: "wood" },
  rowan: { draw: "crown", tree: "rowan", best: 8, b: "wood", s: listed("lov", "rowan", { early: true, fruit: [8, 12, "fall_orange", 0.04] }) },
  maple: { draw: "crown", tree: "maple", best: 7, b: "wood", s: listed("lov", "", { early: true }) },
  birch: { draw: "crown", tree: "birch", best: 7, b: "wood", s: listed("lov", "", { early: true, fall: ["yellow", "leaf_autumn"] }) },
  deciduous: { draw: "crown", tree: "deciduous", best: 7, b: "wood", s: listed("lov", "", { early: true }) },
  appleTree: { s: listed("frukttrad", "apple"), best: 8, b: "fruit" },
  pearTree: { s: listed("frukttrad", "pear"), best: 8, b: "fruit" },
  plumTree: { s: listed("frukttrad", "plum"), best: 8, b: "fruit" },
  crabApple: { s: listed("prydnadsapel"), best: 6, b: "bloom" },
  blueberry: { s: listed("blabar"), best: 7, b: "fruit" },
  honeyberry: { s: listed("blabarstry"), best: 7, b: "fruit" },
  currant: { s: listed("vinbar"), best: 7, b: "fruit" },
  gooseberry: { s: listed("krusbar"), best: 7, b: "fruit" },
  raspberry: { s: listed("hallon"), best: 7, b: "fruit" },
  blackberry: { s: listed("bjornbar"), best: 8, b: "fruit" },
  bushCherry: { s: listed("korsbarsbuske"), best: 7, b: "fruit" },
  wingedSpindle: { s: listed("benved", "", { fall: ["fall_pink", "fall_red"] }), best: 7, b: "wood" },
  europeanSpindle: { s: listed("benved", "", { wide: 0.9 }), best: 7, b: "wood" },
  mockOrange: { s: listed("schersmin"), best: 7, b: "bloom" },
  snowballBush: { s: listed("snoboll"), best: 6, b: "bloom" },
  lilacBush: { s: listed("shrub", "", { stems: 9, big: 1.2, bloom: [5, 7, "purple", 0.045] }), best: 6, b: "bloom", panicle: 2 },
  smoothHydrangea: { draw: "hydrangea", head: "globe", fades: true, best: 7, b: "bloom" },
  bigleafHydrangea: { draw: "hydrangea", head: "globe", best: 7, b: "bloom" },
  panicleHydrangea: { draw: "hydrangea", head: "cone", fades: true, best: 8, b: "bloom" },
  hopVine: { s: listed("humle"), best: 8, b: "fruit" },
  featherReedGrass: { s: listed("tuvror"), best: 8, b: "wood" },
  hosta: { s: listed("funkia"), best: 7, b: "leaf2" },
  rhubarb: { s: listed("rabarber"), best: 7, b: "wood" },
  strawberry: { draw: "strawberry", best: 7, b: "fruit" },
};
/** "summer" and "winter" are the two looks every species has; the card can also ask for a month and say if there is snow. */
export function seasonOf(type, season = "summer") {
  if (season === "winter") return { month: 1, snow: true };
  const month = Number(season?.month);
  return Number.isInteger(month) && month >= 1 && month <= 12 ? { month, snow: !!season.snow } : { month: OUTDOOR[type].best, snow: false };
}

/** Thuja 'Smaragd': narrow, pointed and dense. A dark core covered with upright sprays; the snow lies on the sprays. */
function thuja(rnd, w, h) {
  const { V, out, tri, limb, blob, done } = shaper(THREE, rnd, ["wood", "leaf", "leaf2", "snow"]), R = w / 2, rings = 9, n = 10;
  const wide = (u) => { const T = [0.8, 0.96, 1, 0.97, 0.9, 0.8, 0.66, 0.48, 0.27, 0.04], x = Math.min(0.999, Math.max(0, u)) * 9, k = Math.floor(x); return R * (T[k] + (T[k + 1] - T[k]) * (x - k)); };
  const at = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r), core = (j, i) => at((i + (j % 2) / 2) / n * TAU, wide(j / rings) * (i % 2 ? 0.7 : 0.8), h * (0.03 + 0.93 * j / rings));
  limb(out.wood, V(0, 0, 0), V(0, h * 0.12, 0), 0.012 + 0.012 * h, 0.01 + 0.01 * h, 6);
  for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const p = core(j, i), q = core(j, i + 1), s = core(j + 1, i), t = core(j + 1, i + 1); tri(out.leaf2, p, q, s); tri(out.leaf2, q, t, s); }
  const sprays = 250, L = Math.min(h * 0.13, w * 0.5);
  for (let k = 0; k < sprays; k++) {
    const u = 0.93 * (1 - Math.pow(1 - (k + 0.5) / sprays, 0.72)), a = k * 2.39996 + 0.3 * rnd(), r = wide(u), l = L * (0.8 + 0.4 * rnd()) * (1 - 0.3 * u), half = l * 0.24, y = h * (0.02 + 0.97 * u), turn = 0.9 * (rnd() - 0.5);
    const foot = at(a, r * 0.72, y), tip = at(a, Math.min(R, r * (0.93 + 0.1 * rnd())), Math.min(h * 0.985, y + l)), mid = at(a, r * 0.97, y + l * 0.5), side = V(-Math.sin(a + turn), 0.1, Math.cos(a + turn)).multiplyScalar(half);
    const l1 = mid.clone().add(side), l2 = mid.clone().sub(side), to = rnd() < 0.7 ? out.leaf : out.leaf2;
    tri(to, foot, l1, tip); tri(to, foot, tip, l2);
    const lie = rnd(), size = rnd();
    if (lie < 0.2 + 0.4 * u) blob(() => out.snow, mid.clone().lerp(tip, 0.35).add(at(a, 0.01 * w, 0.004 * h)), l * (0.2 + 0.14 * size), l * (0.1 + 0.05 * size), -1, 0.3);   // a cushion on the spray
  }
  for (const [y, r, dx] of [[1, 0.1, 0.03], [0.96, 0.16, -0.05], [0.95, 0.15, 0.07]]) { const p = V(R * dx, h * y, R * dx), q = V(R * r, 0, R * r * 0.4), foot = V(0, h * 0.82, 0); tri(out.leaf, foot, p, q.clone().setY(h * 0.88)); tri(out.leaf, foot, q.clone().multiplyScalar(-1).setY(h * 0.88), p); }
  blob(() => out.snow, V(R * 0.02, h * 0.985, R * 0.02), R * 0.17, h * 0.014, 0, 0.3);
  return done();
}

/** Strawberries: a low mat of three-part leaves with flowers in May and June and berries June to August; brown leaves on the ground in winter. */
function strawberry(rnd, w, h, month) {
  const { V, out, blob, leaf, limb, done } = shaper(THREE, rnd, ["wood", "leaf", "leaf2", "bloom", "fruit"]), R = w / 2, green = !bare(month), n = 26;
  for (let k = 0; k < n; k++) {
    const a = k * 2.4 + 0.3 * rnd(), f = Math.sqrt((k + 0.5) / n), y = green ? h * (0.96 - 0.4 * f * f - 0.15 * rnd()) : h * 0.12, p = V(Math.cos(a) * R * 0.72 * f, y, Math.sin(a) * R * 0.72 * f), L = Math.min(R * 0.3, h * 0.6);
    if (!green) { if (k % 3 === 0) leaf(out.wood, p, a, L, -0.1, 0.4, 0.05); continue; }
    limb(out.wood, V(p.x * 0.4, 0, p.z * 0.4), p, 0.003, 0.002, 3);
    for (const t of [-1.3, 0, 1.3]) leaf(rnd() < 0.62 ? out.leaf : out.leaf2, p, a + t, L, -0.2, 0.42, 0.1);
    const q = p.clone().multiplyScalar(1.15).setY(y * (month <= 6 ? 1 : 0.5));
    if (month <= 6 && k % 3 === 0) blob(() => out.bloom, q, 0.018, 0.008, -1);
    if (month >= 6 && month <= 8 && k % 2) blob(() => out.fruit, q, 0.017, 0.022, 0, 0.1, -0.5);
  }
  return done();
}

/** Trees drawn by tree-shapes.js. Its crown is a number of clumps: here each one is a small core with leaves or needles around it, so the tree gets
 *  the same outline from far fewer faces. The same seed gives the same branches in every month. */
const FOLIAGE = { pine: { wide: 0.3, droop: 0.12, core: 0.78 }, birch: { wide: 0.36, droop: -0.55, core: 0.6 }, maple: { wide: 0.62, droop: -0.15, core: 0 }, rowan: { wide: 0.4, droop: -0.2, core: 0.62 }, deciduous: { wide: 0.42, droop: -0.1, core: 0.4 } };
function clumps(p) {
  const list = [];
  for (let f = 0; f + 180 <= p.length; f += 180) { const { lo, hi } = box(p.slice(f, f + 180)); list.push({ c: lo.map((v, k) => (v + hi[k]) / 2), r: lo.map((v, k) => (hi[k] - v) / 2) }); }
  return list;
}
function tree(o, w, h, month, snow) {
  const seed = 31, geo = treeGeo(light(0), o.tree, h, w / 2, seed, 1), out = { wood: points(geo.trunk), leaf: [], leaf2: [] }, p = points(geo.lov), cover = points(geo.snow);
  for (let k = 0; k < cover.length; k += 3) cover[k + 1] += 0.006 * h + 0.09 * Math.hypot(cover[k], cover[k + 2]);   // lies on top of the branch
  if (o.tree === "spruce") {
    const colour = geo.lov.attributes.color;
    for (let f = 0; f < p.length; f += 9) ((colour.getX(f / 3) + colour.getX(f / 3 + 1) + colour.getX(f / 3 + 2)) / 3 > 0.62 ? out.leaf : out.leaf2).push(...p.slice(f, f + 9));
    return { ...out, snow: snow ? cover : [] };
  }
  const pine = o.tree === "pine", crown = clumps(p), rnd = random(seed), { V, out: more, tri, strip, blob } = shaper(THREE, rnd, ["wood", "twig", "snow", "bloom", "fruit", "mark"]);
  if (pine || !bare(month)) {
    const look = FOLIAGE[o.tree], n = Math.min(26, Math.floor(((MAX_TRIANGLES - 40 - (out.wood.length + cover.length) / 9) / crown.length - (look.core ? 8 : 0) - (o.s?.fruit ? 6.4 : 0)) / 2));
    for (const { c, r } of crown) {
      if (look.core) blob(() => (pine ? out.leaf2 : out.leaf), V(...c), Math.max(r[0], r[2]) * look.core, r[1] * look.core, -1, 0.2);
      for (let k = 0; k < n; k++) {
        const y = 1 - 1.8 * (k + 0.5) / n, a = k * 2.39996 + 6.28 * rnd(), q = Math.sqrt(1 - y * y), far = 0.95 + 0.25 * rnd(), on = (f, dy = 0) => V(c[0] + Math.cos(a) * q * r[0] * f, c[1] + (y * f + dy) * r[1], c[2] + Math.sin(a) * q * r[2] * f);
        const foot = on(0.42), tip = on(far, look.droop), mid = on(0.75, look.droop * 0.2), side = V(-Math.sin(a), 0.5 * (rnd() - 0.5), Math.cos(a)).multiplyScalar((r[0] + r[2]) / 2 * look.wide), top = rnd() < 0.35 + 0.3 * y, to = pine ? (top || k % 3 ? out.leaf : out.leaf2) : top ? out.leaf2 : out.leaf, l1 = mid.clone().add(side), l2 = mid.clone().sub(side);
        tri(to, foot, l1, tip); tri(to, foot, tip, l2);
      }
    }
  }
  if (pine) return { ...out, snow: snow ? cover : [] };
  const q = Array.from(geo.twig.attributes.position.array), t = 0.0016 * h;
  if (bare(month)) for (let k = 0; k < q.length; k += 6) {
    const a = V(q[k], q[k + 1], q[k + 2]), b = V(q[k + 3], q[k + 4], q[k + 5]);
    if (a.distanceTo(b) < 0.01) continue;
    const s = V(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(t), up = V(0, t, 0);
    tri(more.twig, a.clone().add(s), a.clone().add(up), b); tri(more.twig, a.clone().add(up), a.clone().sub(s), b);
    if (snow && k % 12 === 0) strip(more.snow, a, b, t * 1.6, t * 1.4);
  }
  if (o.tree === "birch") {   // the dark marks on the white bark
    const base = out.wood.slice(0, 144), top = Math.max(...base.filter((_, k) => k % 3 === 1)), ends = [0, 1].map((e) => { const l = []; for (let k = 0; k < 144; k += 3) if (base[k + 1] > top / 2 === !!e) l.push(base.slice(k, k + 3)); return [0, 2].map((j) => l.reduce((n, v) => n + v[j], 0) / l.length).concat(Math.max(...l.map((v) => Math.hypot(v[0] - l[0][0], v[2] - l[0][2]))) / 2); });
    for (let k = 0; k < 16; k++) {
      const u = (k + 0.3 + 0.5 * rnd()) / 16, a = k * 2.4, r = (ends[0][2] + (ends[1][2] - ends[0][2]) * u) * 1.03, x = ends[0][0] + (ends[1][0] - ends[0][0]) * u, z = ends[0][1] + (ends[1][1] - ends[0][1]) * u, e = (d, dy) => V(x + Math.cos(a + d) * r, top * u + dy, z + Math.sin(a + d) * r), m = 0.004 * h * (0.7 + rnd());
      tri(more.mark, e(-0.5, 0), e(0, -m), e(0.5, 0)); tri(more.mark, e(-0.5, 0), e(0.5, 0), e(0, m));
    }
  }
  const now = (span) => span && month >= span[0] && month <= span[1], ripe = now(o.s.bloom) ? "bloom" : now(o.s.fruit) ? "fruit" : "";
  if (ripe) crown.forEach(({ c, r }, k) => {   // flat clusters among the outer leaves, on the bare twigs in winter
    if (k % 5 === 4) return;
    const a = Math.atan2(c[2], c[0]), e = bare(month) ? V(...c) : V(c[0] + Math.cos(a) * r[0] * 0.55, c[1] + r[1] * 0.5, c[2] + Math.sin(a) * r[2] * 0.55);
    blob(() => more[ripe], e, w * 0.034, w * 0.018, -1, 0.3);
  });
  return { ...out, twig: more.twig, mark: more.mark, snow: more.snow, bloom: more.bloom, fruit: more.fruit };
}

/** Fewer flowers, fruits or leaves when the plant would be too heavy: whole ones (size triangles each) are left out, evenly. */
function thin(groups, names, size) {
  const count = (list) => list.reduce((n, k) => n + (groups[k]?.length || 0) / 9, 0), have = count(names), room = MAX_TRIANGLES - count(Object.keys(groups).filter((k) => !names.includes(k)));
  if (have > room) for (const name of names) {
    const list = groups[name], n = list.length / 9 / size, keep = Math.floor(n * Math.max(0, room) / have);
    groups[name] = []; for (let k = 0; k < keep; k++) { const f = Math.floor(k * n / keep) * size * 9; for (let i = f; i < f + size * 9; i++) groups[name].push(list[i]); }
  }
}
/** Round flower heads become upright, pointed ones, as on a lilac. */
function panicles(p, size, high) {
  const step = size * 9;
  for (let f = 0; f < p.length; f += step) {
    let x = 0, z = 0, low = Infinity, top = -Infinity; for (let k = f; k < f + step; k += 3) { x += p[k] * 3 / step; z += p[k + 2] * 3 / step; low = Math.min(low, p[k + 1]); top = Math.max(top, p[k + 1]); }
    for (let k = f; k < f + step; k += 3) { const u = (p[k + 1] - low) / (top - low || 1), r = 1.15 - 0.8 * u; p[k] = x + (p[k] - x) * r; p[k + 2] = z + (p[k + 2] - z) * r; p[k + 1] = low + (p[k + 1] - low) * high; }
  }
}

/* Common garden species with a drawing of their own. Each one gets the month and says itself which parts there are and which colours they have, so buds,
 * new shoots, withered leaves and the bare bed of an annual can differ from month to month. Colours: "a" and "b" as above. Months are for Sweden. */
const during = (month, from, to) => month >= from && month <= to, GOLD = 2.39996;
function tools(rnd, names) {
  const s = shaper(THREE, rnd, names), { V, out, tri } = s, ray = (a, d, y) => V(Math.cos(a) * d, y, Math.sin(a) * d), about = (v, off) => v + off * (2 * rnd() - 1);
  // A flat strip along a line, widest at w0 and w1 at the end. Two triangles per piece, one for the last when it ends in a point.
  const ribbon = (to, line, w0, w1 = 0, turn = 0) => {
    const d = line[line.length - 1].clone().sub(line[0]), a = Math.atan2(d.z, d.x) + turn, side = V(-Math.sin(a), 0, Math.cos(a)), n = line.length - 1, at = (k, f) => line[k].clone().addScaledVector(side, f * (w0 + (w1 - w0) * k / n) / 2);
    for (let k = 0; k < n; k++) { tri(to, at(k, 1), at(k, -1), at(k + 1, 1)); if (w1 || k < n - 1) tri(to, at(k, -1), at(k + 1, -1), at(k + 1, 1)); }
  };
  // A bow from foot in the direction a: up to the height high and out to reach, where the tip is at the height end.
  const arch = (foot, a, reach, high, end, n = 4) => { const e = Math.min(end, high * 0.999), c = high + Math.sqrt(high * (high - e)); return NN(n + 1, (k) => { const t = k / n; return foot.clone().add(ray(a, reach * (0.7 * t + 0.3 * t * t), 0)).setY(Math.max(0.004, foot.y * (1 - t) ** 2 + 2 * t * (1 - t) * c + t * t * e)); }); };
  const along = (line, t) => { const n = line.length - 1, k = Math.min(n - 1, Math.floor(t * n)); return line[k].clone().lerp(line[k + 1], t * n - k); };
  // A small leaf lying on a surface with the normal n; rise lifts its tip from the surface, up turns it towards the sky.
  const scale = (to, c, n, L, W, rise = 0.3, up = 0) => {
    const e = Math.abs(n.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0), t1 = n.clone().cross(e).normalize(), t2 = t1.clone().cross(n).normalize(), q = up ? about(Math.PI / 2, 1.2 * (1 - up)) : rnd() * TAU;
    const u = t1.clone().multiplyScalar(Math.cos(q)).addScaledVector(t2, Math.sin(q)), v = n.clone().cross(u), foot = c.clone().addScaledVector(u, -L * 0.5), tip = c.clone().addScaledVector(u, L * 0.5).addScaledVector(n, L * rise), l = c.clone().addScaledVector(v, W / 2).addScaledVector(n, L * rise * 0.7), r = c.clone().addScaledVector(v, -W / 2).addScaledVector(n, L * rise * 0.7);
    tri(to, foot, l, tip); tri(to, foot, tip, r);
  };
  // A body turned around the middle: at(t) = [radius, height] from the ground (0) to the top (1).
  const body = (to, at, rings, n, uneven = 0) => {
    const p = NN(rings + 1, (j) => NN(n, (i) => { const [r, y] = at(j / rings); return ray((i + (j % 2) / 2) / n * TAU, r * about(1, uneven), y); }));
    for (let j = 0; j < rings; j++) for (let i = 0; i < n; i++) { const a = p[j][i], b = p[j][(i + 1) % n], c = p[j + 1][i], d = p[j + 1][(i + 1) % n]; tri(to, a, b, c); if (at((j + 1) / rings)[0] > 1e-4) tri(to, b, d, c); }
  };
  const bed = (r, y = 0.015) => { const rim = NN(12, (k) => ray(k / 12 * TAU, r * about(0.92, 0.08), 0.001)), top = V(0, y, 0); for (let k = 0; k < 12; k++) tri(out.soil, top, rim[(k + 1) % 12], rim[k]); };
  // A flower seen from the front: petals in a ring round c, facing the direction f. cup = how far they lean forward.
  const petals = (to, c, f, n, L, W, cup, turn = 0) => {
    const e = Math.abs(f.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0), u = f.clone().cross(e).normalize(), v = u.clone().cross(f).normalize();
    for (let k = 0; k < n; k++) { const a = (k + turn) / n * TAU, o = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)), s2 = u.clone().multiplyScalar(-Math.sin(a)).addScaledVector(v, Math.cos(a)), mid = c.clone().addScaledVector(o, L * 0.55).addScaledVector(f, L * cup * 0.35), tip = c.clone().addScaledVector(o, L).addScaledVector(f, L * cup), l = mid.clone().addScaledVector(s2, W / 2), r = mid.clone().addScaledVector(s2, -W / 2); tri(to, c, l, tip); tri(to, c, tip, r); }
  };
  return { ...s, ray, about, ribbon, arch, along, scale, body, bed, petals };
}
const GREEN = { leaf: "a", leaf2: "leaf_dark", wood: "bark", bloom: "b", snow: "snow", soil: "soil" };

/** Leaves close together on a clipped or rounded body: at(t) as in body(). Same places in every month, so an evergreen stays the same plant. */
function clad({ V, ray, scale, out }, rnd, n, at, L, W, pick, rise, up) {
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n, a = k * GOLD, [r, y] = at(t), [r1, y1] = at(Math.min(1, t + 0.02)), [r0, y0] = at(Math.max(0, t - 0.02)), l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, normY = (r0 - r1) / l;
    scale(pick(k, normY, out), ray(a, r, y), V(Math.cos(a) * nr, normY, Math.sin(a) * nr), L * (0.8 + 0.4 * rnd()), W, rise, up);
  }
}

const GROW = {
  /* Clipped to a ball, dense down to the ground. Light new shoots in May and June. */
  boxwood: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "young", "snow"]), { V, out, limb, body, about } = T, R = w / 2, L = (w + h) / 2 * 0.085;
    const at = (t) => { const v = 2 * t - 1, q = v < 0 ? 3.4 : 2.1; return [R * 0.95 * Math.max(0, 1 - Math.abs(v * (v < 0 ? 0.985 : 1)) ** q) ** (1 / q), h * (0.02 + 0.95 * t)]; };
    limb(out.wood, V(0, 0, 0), V(0, h * 0.2, 0), 0.03 * w, 0.03 * w, 5); body(out.leaf2, (t) => { const [r, y] = at(t); return [r * 0.9, y * 0.96]; }, 6, 10);
    clad(T, rnd, 580, at, L, L * 0.62, (k, normY, o) => (during(month, 5, 6) && k % 5 < 2 ? o.young : k % 8 < 5 ? o.leaf : o.leaf2), 0.32);
    const cap = [0.87, 0.93, 0.98, 1].map(at); body(out.snow, (t) => { const k = Math.round(t * 3); return [k < 3 ? cap[k][0] * about(k ? 0.98 : 1.02, k ? 0.02 : 0.09) : 0, cap[k][1] + h * [0.02, 0.05, 0.06, 0.063][k]]; }, 3, 12);
    return { out, c: { ...GREEN, wood: "b", young: "leaf_light" } };
  } },
  /* A broad, upright evergreen with several leaders. Flat dark sprays that point outwards and up; light tips in May and June. */
  yew: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "young", "snow"]), { V, out, limb, blob, ray, about, leaf } = T, R = w / 2, L = Math.min(w * 0.26, h * 0.16);
    const heads = [[0, 0, 1, 0.62], ...NN(6, (k) => [k * 1.047 + 0.3 * rnd(), 0.5, 0.74 + 0.18 * ((k * 5) % 6) / 5, 0.5])];
    for (const [a, d, top, r] of heads) {
      const o = ray(a, R * d, 0), y = h * top, wide = (t) => R * r * Math.min(1, 0.72 + 1.3 * t) * (1 - Math.max(0, t - 0.2) ** 1.9 * 1.45);
      limb(out.wood, ray(a, R * d * 0.3, 0), o.clone().setY(h * 0.3), 0.012 * h, 0.008 * h, 4);
      const rim = (t, i) => o.clone().add(ray(i / 6 * TAU, Math.max(0, wide(t)) * (t ? 0.58 : 0.34), y * (0.05 + 0.88 * t)));
      for (const [t, u] of [[0, 0.4], [0.4, 0.92]]) for (let i = 0; i < 6; i++) { T.tri(out.leaf2, rim(t, i), rim(t, i + 1), rim(u, i)); T.tri(out.leaf2, rim(t, i + 1), rim(u, i + 1), rim(u, i)); }
      const n = d ? 80 : 74;
      for (let k = 0; k < n; k++) {
        const t = d ? (k + 0.5) / n : 0.42 + 0.58 * (k + 0.5) / n, b = k * GOLD, q = Math.max(0.02 * R, wide(t)), away = ray(b, q * 0.6, y * (0.03 + 0.9 * t)).add(o), inner = Math.hypot(away.x, away.z) < R * 0.3 && t < 0.4;
        const size = L * about(1, 0.2) * (1 - 0.35 * t), to = during(month, 5, 6) && k % 3 === 0 ? out.young : k % 7 < 4 ? out.leaf : out.leaf2; if (inner) continue;
        leaf(to, away, b, size, 0.3 + 0.75 * t, 0.27, 0.1);
        if (t > 0.3 && k % 19 === 4) blob(() => out.snow, away.clone().add(ray(b, size * 0.55, size * (0.32 + 0.4 * t))), size * 0.6, size * 0.17, -1, 0.3);
      }
      leaf(out.leaf, o.clone().setY(y * 0.9), a, y * 0.06, 1.6, 0.35, 0.8); leaf(out.leaf, o.clone().setY(y * 0.9), a + 2, y * 0.05, 1.9, 0.35, 0.9);
    }
    return { out, c: { ...GREEN, wood: "b", leaf2: "conifer_dark", young: "leaf_light" } };
  } },
  /* A clipped hedge of beech, a little wider at the foot. The leaves turn brown in October and stay on until the new ones come in May. */
  beechHedge: { best: 7, hedge: true, draw(rnd, { b, d, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "snow"]), { V, out, tri, limb, scale, about } = T, x = b / 2, z = d / 2, lean = 0.1 * d, sides = [[b, h, (u, v) => [V(u * x, v * h, z - lean * v), V(0, 0.08, 1)]], [b, h, (u, v) => [V(u * x, v * h, -z + lean * v), V(0, 0.08, -1)]], [d, h, (u, v) => [V(x, v * h, u * (z - lean * v)), V(1, 0, 0)]], [d, h, (u, v) => [V(-x, v * h, u * (z - lean * v)), V(-1, 0, 0)]], [b, d - 2 * lean, (u, v) => [V(u * x, h, (2 * v - 1) * (z - lean)), V(0, 1, 0)]]];
    const dry = bare(month), n = 640, area = sides.reduce((s, [p, q]) => s + p * q, 0), L = Math.sqrt(area / n) * 1.55, trunks = Math.min(9, Math.max(3, Math.round(b / 0.3)));
    for (let k = 0; k < trunks; k++) { const u = ((k + 0.5) / trunks * 2 - 1) * x * 0.94; limb(out.wood, V(u, 0, about(0, z * 0.2)), V(u, h * 0.3, about(0, z * 0.3)), 0.011 + 0.004 * h, 0.008 + 0.003 * h, 4); }
    const inn = 0.88, y0 = h * 0.07, y1 = h - 0.06 * d, p = (sx, sy, sz) => V(sx * (x - (1 - inn) * z), sy ? y1 : y0, sz * (z * inn - (sy ? lean : 0)));   // the dark inside
    for (const f of [[[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]]) { const q = f.map((e) => p(...e)); tri(out.leaf2, q[0], q[1], q[2]); tri(out.leaf2, q[0], q[2], q[3]); }
    for (const [p1, q1, on] of sides) {
      const m = Math.round(n * p1 * q1 / area), cols = Math.max(1, Math.round(Math.sqrt(m * p1 / q1))), rows = Math.max(1, Math.floor(m / cols));
      for (let k = 0; k < cols * rows; k++) {
        const low = q1 === h ? 0.07 : 0, u = ((k % cols + 0.5 + about(0, 0.4)) / cols) * 2 - 1, v = low + (1 - low) * (Math.floor(k / cols) + 0.5 + about(0, 0.4)) / rows, [c, normal] = on(u * 0.97, v * 0.985), to = rnd() < 0.68 ? out.leaf : out.leaf2, miss = rnd() < 0.12;
        c.addScaledVector(normal, -L * 0.22 * rnd()); scale(dry && miss ? out.leaf2 : to, c, normal, L * (dry ? 0.86 : 1), L * (dry ? 0.5 : 0.66), 0.3);
      }
    }
    const step = Math.max(4, Math.min(24, Math.round(b / 0.16))), ridge = (k, s) => V((k / step * 2 - 1) * x * 0.98, h * 1.004 + (s ? 0 : 0.035 + 0.02 * ((k * 7) % 5) / 4), s * (z - lean) * (0.86 + 0.12 * ((k * 3) % 4) / 3));
    for (let k = 0; k < step; k++) for (const s of [-1, 1]) { tri(out.snow, ridge(k, 0), ridge(k + 1, 0), ridge(k, s)); tri(out.snow, ridge(k + 1, 0), ridge(k + 1, s), ridge(k, s)); }
    return { out, c: { wood: "b", snow: "snow", ...(dry ? { leaf: "beech_brown", leaf2: "beech_dark" } : month === 5 ? { leaf: "leaf_light", leaf2: "a" } : month === 10 ? { leaf: "beech_gold", leaf2: "beech_brown" } : { leaf: "a", leaf2: "leaf_dark" }) } };
  } },
  /* Thin arching branches that turn white with small flower clusters in May and June, before the leaves are full-grown. */
  spirea: { best: 5, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "snow"]), { V, out, tri, ray, about, ribbon, arch, along, leaf } = T, R = w / 2, n = 26, flower = during(month, 5, 6), green = !bare(month);
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.5) / n), a = k * GOLD + about(0, 0.2), top = h * (0.97 - 0.38 * f ** 2.4) * about(1, 0.03), line = arch(ray(a, R * 0.24 * f, 0), a, R * (0.1 + 0.68 * f), top, top * (1 - 0.6 * f), 5);
      ribbon(out.wood, line, 0.011 * h, 0.004 * h); ribbon(out.wood, line.slice(0, 3), 0.011 * h, 0.007 * h, 1.57);
      if (!green) { for (let j = 0; j < 4; j++) { const p = along(line, 0.4 + 0.15 * j), b = a + (j % 2 ? 0.9 : -0.9); ribbon(out.wood, [p, p.clone().add(ray(b, h * 0.09, h * 0.05))], 0.006 * h); } if (f > 0.3) ribbon(out.snow, line.slice(1, 6).map((p) => p.clone().add(V(0, 0.008 * h, 0))), 0.02 * h, 0.012 * h); continue; }
      const m = flower ? 7 : 21;
      for (let j = 0; j < m; j++) { const t = 0.16 + 0.84 * (j + rnd()) / m; leaf(rnd() < 0.62 ? out.leaf : out.leaf2, along(line, Math.min(1, t)), a + (j % 2 ? 1 : -1) * about(1, 0.5), h * (month === 5 ? 0.05 : 0.085), about(-0.1, 0.3), 0.26, 0.1); }
      if (flower) for (let j = 0; j < 7; j++) {   // a low dome of small flowers on the upper side
        const c = along(line, Math.min(1, 0.32 + 0.68 * (j + 0.5 * rnd()) / 6.5)), r = h * 0.034 * about(1, 0.2), top2 = c.clone().add(V(0, r * 1.1, 0)), rim = NN(4, (i) => c.clone().add(ray(i * 1.571 + j, r * about(1.05, 0.2), r * about(0.1, 0.25))));
        for (let i = 0; i < 4; i++) tri(out.bloom, top2, rim[(i + 1) % 4], rim[i]);
      }
    }
    return { out, c: { ...GREEN, ...(month === 10 ? { leaf: "leaf_autumn", leaf2: "fall_orange" } : month === 5 ? { leaf: "a", leaf2: "leaf_light" } : { leaf2: "leaf_light" }) } };
  } },
  /* A shrub rose: arching canes, leaves with leaflets, double flowers from June to September. */
  rose: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "bloom2", "snow"]), { V, out, limb, ray, about, ribbon, arch, along, leaf, petals } = T, R = w / 2, n = 11, green = !bare(month), flower = during(month, 6, 9), t0 = 0.009 * h, ends = [];
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.4) / n), a = k * GOLD + about(0, 0.25), top = h * (0.95 - 0.3 * f ** 2) * about(1, 0.03), line = arch(ray(a, R * 0.1 * f, 0), a, R * (0.12 + 0.62 * f), top, top * (1 - 0.12 * f), 4);
      for (let j = 0; j < 4; j++) limb(out.wood, line[j], line[j + 1], t0 * (1 - 0.15 * j), t0 * (0.85 - 0.15 * j), 3);
      if (green || k % 3) ends.push([line[4], a]);
      for (const [t, side] of [[0.45, 1], [0.62, -1], [0.78, 1]]) { const p = along(line, t), b = a + side * about(1, 0.3), e = p.clone().add(ray(b, R * 0.3, h * about(0.13, 0.03))); ribbon(out.wood, [p, e], t0 * 1.6, t0 * 0.7); if (t > 0.5) ends.push([e, b]); if (!green) ribbon(out.snow, [p, e].map((q) => q.clone().add(V(0, t0 * 1.2, 0))), t0 * 2.4, t0);
        if (green) for (let i = 0; i < 2; i++) sprig(along([p, e], 0.35 + 0.5 * i), b + (i ? 1.2 : -1.2)); }
      if (green) for (let i = 0; i < 5; i++) sprig(along(line, 0.1 + 0.85 * (i + rnd()) / 5), a + i * GOLD);
    }
    function sprig(p, a) { const L = h * (month === 5 ? 0.08 : 0.115), to = rnd() < 0.6 ? out.leaf : out.leaf2, q = p.clone().add(ray(a, L * 0.7, L * 0.1)); leaf(to, q, a, L, -0.3, 0.32, 0.1); leaf(to, q, a + 1.3, L * 0.85, -0.2, 0.32, 0.1); leaf(to, q, a - 1.3, L * 0.85, -0.2, 0.32, 0.1); }
    if (flower) ends.forEach(([p, a], k) => {
      if ((k * 7 + month * 3) % 10 > (month === 7 ? 6 : 4)) return;
      const f = V(Math.cos(a) * 0.55, 0.85, Math.sin(a) * 0.55).normalize(), r = Math.min(0.065, 0.062 * h) * about(1, 0.12), c = p.clone().addScaledVector(f, r * 0.4); petals(out.bloom, c, f, 5, r, r * 1.2, 0.4); petals(out.bloom2, c.clone().addScaledVector(f, r * 0.12), f, 4, r * 0.62, r * 0.95, 0.75, 0.5);
    });
    return { out, c: { ...GREEN, wood: "cane", bloom2: "rose_deep", ...(month === 10 ? { leaf: "leaf_autumn", leaf2: "leaf_dark" } : month === 5 ? { leaf: "a", leaf2: "leaf_rod" } : {}) } };
  } },
  /* A broad evergreen dome of leathery leaves in whorls, with a round truss at the shoot tips in June and fat buds the rest of the year. */
  rhododendron: { best: 6, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bud", "snow"]), head = shaper(THREE, random(5), ["bloom"]), { V, out, tri, limb, ray, about, body, blob } = T, R = w / 2, n = 58, L = Math.min(0.19, 0.12 * (w + h) / 2 + 0.02), at = (t) => [R * 0.86 * Math.cos(t * 1.5) ** 0.75, h * (0.16 + 0.76 * Math.sin(t * 1.5))];
    for (let k = 0; k < 5; k++) limb(out.wood, ray(k * GOLD, R * 0.12, 0), ray(k * GOLD, R * 0.5, h * 0.42), 0.014 * h, 0.009 * h, 3);
    body(out.leaf2, (t) => [at(t)[0] * (t < 0.01 ? 0.5 : 0.76), at(t)[1] * 0.84], 4, 9);
    for (let k = 0; k < n; k++) {
      const t = 1 - Math.sqrt(1 - (k + 0.5) / n * 0.985), a = k * GOLD, [r, y] = at(t), tilt = Math.min(1.35, 0.25 + t * 1.5), f = V(Math.cos(a) * Math.cos(tilt), Math.sin(tilt), Math.sin(a) * Math.cos(tilt)), c = ray(a, r * about(1, 0.05), y * about(1, 0.02)), u = f.clone().cross(V(0.01, 1, 0.02)).normalize(), v = u.clone().cross(f).normalize(), m = 7, turn = rnd(), dark = rnd() < 0.4;
      for (let i = 0; i < m; i++) {   // the whorl: long leaves that hang a little
        const b = (i + turn) / m * TAU, o = u.clone().multiplyScalar(Math.cos(b)).addScaledVector(v, Math.sin(b)), side = u.clone().multiplyScalar(-Math.sin(b)).addScaledVector(v, Math.cos(b)), mid = c.clone().addScaledVector(o, L * 0.5).addScaledVector(f, L * 0.12), tip = c.clone().addScaledVector(o, L).addScaledVector(f, -L * 0.1).add(V(0, -L * 0.15, 0)), l = mid.clone().addScaledVector(side, L * 0.19), q = mid.clone().addScaledVector(side, -L * 0.19); tip.y = Math.max(0.005, tip.y);
        const to = dark || i % 3 === 0 ? out.leaf2 : out.leaf; tri(to, c, l, tip); tri(to, c, tip, q);
      }
      if (k % 5 < 3 && t > 0.06) { const p = c.clone().addScaledVector(f, L * 0.16); if (month === 6) head.blob(() => head.out.bloom, c.clone().addScaledVector(f, L * 0.42), L * 0.6, L * 0.5, k % 5 ? 0 : -1, 0.35); else if (month !== 7) blob(() => out.bud, p, L * 0.07, L * 0.15, -1); }
      if (t > 0.3 && k % 2) blob(() => out.snow, c.clone().add(V(0, L * 0.2, 0)), L * about(0.6, 0.12), L * 0.17, -1, 0.3);
    }
    return { out: { ...out, ...head.out }, c: { ...GREEN, bud: "leaf_light" } };   // the trusses have a chance of their own, so the leaves are the same all year
  } },
  /* Climbs as high as it is given. Cut down in April, back at full height in July, with large flat flowers July to September. */
  clematis: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "eye", "snow"]), { V, out, ray, about, ribbon, leaf, petals, blob } = T, R = w / 2, green = !bare(month), high = h * ({ 4: 0.1, 5: 0.35, 6: 0.75 }[month] || 1), n = 7, spots = [];
    for (let k = 0; k < n; k++) {
      let p = ray(k * 0.9, R * 0.18, 0); const top = high * (k ? about(0.86, 0.09) : 0.97), steps = Math.max(2, Math.round(9 * top / h)), lane = (k / (n - 1) * 2 - 1) * R * 0.72;
      for (let j = 1; j <= steps; j++) { const u = j / steps, q = V(lane * Math.min(1, 0.25 + 1.4 * u) + Math.sin(j * 1.7 + k * 2.1) * R * 0.22, top * u, Math.cos(j * 1.9 + k) * R * 0.3); ribbon(out.wood, [p, q], 0.006 + 0.0012 * h, 0.005 + 0.001 * h); if (!green && j % 2) ribbon(out.snow, [p, q].map((e) => e.clone().add(V(0, 0.006, 0.004))), 0.008, 0.005); if (j > 1 || month === 5) spots.push([p.clone().lerp(q, 0.4 * rnd()), u], [q, u]); p = q; }
    }
    const L = Math.min(0.16, 0.064 * h) * (month === 5 ? 0.8 : 1);
    spots.forEach(([p, u], k) => {
      const face = p.z >= 0 ? 1 : -1, a = face * about(1.57, 1.1);
      if (green) for (const t of [-1.1, 0, 1.1]) leaf(rnd() < 0.6 ? out.leaf : out.leaf2, p.clone().add(ray(a, L * 0.4, 0)), a + t, L * (t ? 0.8 : 1), -0.45, 0.32, 0.08);
      const order = (k * 5) % 9;
      if (during(month, 7, 9) && u > 0.22 && order < (month === 7 ? 4 : month === 8 ? 3 : 2)) { const f = V(about(0, 0.4), 0.25, face).normalize(), r = Math.min(0.075, 0.032 * h), c = p.clone().addScaledVector(f, L * 0.9); petals(out.bloom, c, f, 5, r, r * 0.85, 0.1, k * 0.3); blob(() => out.eye, c.clone().addScaledVector(f, r * 0.12), r * 0.16, r * 0.16, -1); }
    });
    return { out, c: { ...GREEN, wood: "cane", eye: "cream", ...(month === 10 ? { leaf: "leaf_autumn", leaf2: "leaf_dark" } : { leaf2: "leaf_light" }) } };
  } },
  /* Red shoots in April, a dense bush of cut leaves, heavy double flowers in June and July. Cut down for the winter. */
  peony: { best: 6, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "bloom2", "soil"]), { V, out, limb, ray, about, leaf, petals, blob, bed, tri } = T, R = w / 2, n = 17;
    if (bare(month)) { bed(R * 0.5); for (let k = 0; k < 9; k++) { const p = ray(k * GOLD, R * 0.3 * Math.sqrt(k / 9), 0); limb(out.wood, p, p.clone().add(V(0, h * (month === 4 ? 0.2 : 0.06) * about(1, 0.2), 0)), 0.006, month === 4 ? 0.002 : 0.005, 4); } return { out, c: { soil: "soil", wood: month === 4 ? "peony_red" : "cane" } }; }
    const high = h * (month === 5 ? 0.62 : 0.86), flower = during(month, 6, 7);
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.4) / n), a = k * GOLD + about(0, 0.2), top = high * (1 - 0.34 * f * f) * about(1, 0.04), foot = ray(a, R * 0.16 * f, 0), tip = ray(a, R * 0.66 * f, top), full = month === 5 ? 0.8 : 1;
      limb(out.wood, foot, tip, 0.005, 0.0035, 3);
      for (const [t, turn] of [[0.42, 1.2], [0.62, -1.1], [0.8, 0.9], [0.95, -0.4]]) {   // a leaf of five narrow leaflets on a stalk
        const p = foot.clone().lerp(tip, t), b = a + turn + about(0, 0.4), q = p.clone().add(ray(b, R * 0.2 * full, h * 0.035)), L = R * 0.36 * full, to = rnd() < 0.62 ? out.leaf : out.leaf2; if (f < 0.5 && t < 0.5) continue;
        for (const [d, g] of [[0, 1], [0.6, 0.88], [-0.6, 0.88], [1.35, 0.66], [-1.35, 0.66]]) { const o = ray(b + d, L * g, 0), s = ray(b + d + 1.571, L * g * 0.17, 0), e = q.clone().add(o).add(V(0, -L * 0.3, 0)), m = q.clone().addScaledVector(o, 0.45).add(V(0, L * 0.06, 0)); tri(to, q, m.clone().add(s), e); tri(to, q, e, m.clone().sub(s)); }
      }
      if (k % 5 > 2 || !during(month, 5, 7)) continue;
      const up = V(Math.cos(a) * f * 0.5, 1, Math.sin(a) * f * 0.5).normalize(), c = tip.clone().addScaledVector(up, h * 0.045), r = Math.min(0.085, R * 0.2);
      limb(out.wood, tip, c, 0.0035, 0.003, 3);
      if (!flower || (month === 7 && k % 2)) { if (month === 5) blob(() => out.bloom, c, r * 0.26, r * 0.28, 0); continue; }
      petals(out.bloom, c, up, 7, r * 1.15, r * 1.25, 0.35); petals(out.bloom2, c.clone().addScaledVector(up, r * 0.12), up, 7, r * 0.9, r, 0.75, 0.5); blob(() => (rnd() < 0.6 ? out.bloom : out.bloom2), c.clone().addScaledVector(up, r * 0.42), r * 0.62, r * 0.46, 0, 0.45);
    }
    return { out, c: { ...GREEN, wood: month === 5 ? "peony_red" : "leaf_light", bloom2: "bloom_pale", ...(month === 5 ? { leaf2: "peony_red" } : month === 10 ? { leaf: "leaf_autumn", leaf2: "peony_red" } : {}) } };
  } },
  /* A grey-green cushion that keeps its narrow leaves all year. Spikes on thin stalks above it in July and August; trimmed after flowering. */
  lavender: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "stalk", "bloom", "bud", "snow"]), { V, out, tri, limb, ray, about, ribbon, body, blob } = T, R = w / 2, low = h * 0.52, at = (t) => [R * 0.72 * Math.cos(t * 1.5) ** 0.6, low * (0.08 + 0.74 * Math.sin(t * 1.5))];
    for (let k = 0; k < 4; k++) limb(out.wood, ray(k * GOLD, R * 0.08, 0), ray(k * GOLD, R * 0.4, low * 0.4), 0.016 * h, 0.01 * h, 3);
    body(out.leaf2, (t) => [at(t)[0] * 0.7, at(t)[1] * 0.72], 3, 9);
    for (let k = 0; k < 300; k++) {   // shoots with narrow leaves, outwards at the foot and upright in the middle
      const t = 1 - Math.sqrt(1 - (k + 0.5) / 300 * 0.98), a = k * GOLD, [r, y] = at(t), tilt = 0.35 + t * 1.2 + about(0, 0.25), L = low * about(0.3, 0.07), p = ray(a, r * 0.9, y * 0.86), o = V(Math.cos(a + about(0, 0.5)) * Math.cos(tilt), Math.sin(tilt), Math.sin(a + about(0, 0.5)) * Math.cos(tilt)), s = ray(a + 1.571, L * 0.11, 0), m = p.clone().addScaledVector(o, L * 0.55), to = k % 8 < 5 ? out.leaf : out.leaf2;
      tri(to, p, m.clone().add(s), p.clone().addScaledVector(o, L)); tri(to, p, p.clone().addScaledVector(o, L), m.clone().sub(s));
      if (t > 0.25 && k % 22 === 0) blob(() => out.snow, p.clone().addScaledVector(o, L * 0.7), R * about(0.24, 0.05), h * 0.045, 0, 0.3);
    }
    if (during(month, 6, 8)) for (let k = 0; k < 40; k++) {
      const f = Math.sqrt((k + 0.5) / 40), a = k * GOLD + 0.4, young = month === 6, y = h * (young ? 0.78 : 1) * (1 - 0.3 * f ** 2.2) * (k ? about(0.95, 0.045) : 1), foot = ray(a, R * 0.42 * f, low * 0.7), tip = ray(a, R * 0.95 * f, y), len = h * (young ? 0.1 : 0.22), d = tip.clone().sub(foot).normalize(), cut = tip.clone().addScaledVector(d, -len);
      ribbon(out.stalk, [foot, cut], 0.008 * h, 0.006 * h);
      for (const [from, to, r] of young ? [[0, 1, 0.012]] : [[0, 0.3, 0.02], [0.32, 1, 0.029]]) { const p = cut.clone().addScaledVector(d, len * from), q = cut.clone().addScaledVector(d, len * to), m = p.clone().lerp(q, 0.4), rim = NN(4, (i) => m.clone().add(ray(i * 1.571 + k, r * h * 0.95, 0))); for (let i = 0; i < 4; i++) { tri(young ? out.bud : out.bloom, p, rim[i], rim[(i + 1) % 4]); tri(young ? out.bud : out.bloom, q, rim[(i + 1) % 4], rim[i]); } }
    }
    return { out, c: { ...GREEN, leaf2: "sage_dark", stalk: "sage_light", bud: "sage_light" } };
  } },
  /* A group of bulbs. Leaves in April, one cup on each stem in May, yellow leaves in June. Nothing above the ground from August to March. */
  tulip: { best: 5, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "bloom2", "soil"]), { V, out, tri, limb, ray, about, ribbon, arch, bed, blob } = T, R = w / 2, n = 11, small = month === 4 ? 0.42 : 1;
    if (!during(month, 4, 7)) { bed(R * 0.85); return { out, c: { soil: "soil" } }; }
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD + 0.5, foot = ray(a, R * 0.62 * f, 0), y = h * (k ? about(0.93, 0.06) : 1), size = h * 0.15;
      for (let j = 0; j < (month === 7 ? 1 : 3); j++) {   // broad leaves that clasp the stem and bend out
        const b = a + j * 2.2 + about(0, 0.4), L = h * [0.62, 0.55, 0.42][j] * small, line = month === 7 ? [foot.clone().setY(0.006), foot.clone().add(ray(b, L * 0.3, 0.012)), foot.clone().add(ray(b, L * 0.6, 0.004))] : arch(foot, b, L * (month === 6 ? 0.62 : 0.36), L * (month === 6 ? 0.6 : 0.95), L * (month === 6 ? 0.25 : 0.86), 4), W = h * 0.1 * small, s = ray(b + 1.571, 1, 0), wide = [0.55, 1, 0.92, 0.55, 0];
        for (let i = 0; i < line.length - 1; i++) for (const e of [1, -1]) { const g = line.length === 3 ? [0.6, 0.8, 0] : wide, up = (q, m) => q.clone().addScaledVector(s, e * W * g[m] / 2).add(V(0, W * 0.16 * g[m], 0)), to = (j + k) % 3 ? out.leaf : out.leaf2; tri(to, line[i], up(line[i], i), line[i + 1]); if (g[i + 1]) tri(to, up(line[i], i), up(line[i + 1], i + 1), line[i + 1]); }
      }
      if (!during(month, 5, 6)) continue;
      const tip = foot.clone().add(ray(a, R * 0.16 * f, y - size)); limb(out.stalk, foot, tip, 0.008 * h, 0.006 * h, 4);
      if (month === 6) { blob(() => out.stalk, tip.clone().add(V(0, h * 0.02, 0)), h * 0.013, h * 0.035, -1); continue; }
      for (let i = 0; i < 6; i++) {   // three petals inside and three outside
        const b = i * TAU / 6 + k, r = size * (i % 2 ? 0.36 : 0.42), at = (d, q, z) => tip.clone().add(ray(b + d, q, z * size)), p0 = tip, l = at(-0.55, r, 0.42), m = at(0, r * 1.12, 0.4), q = at(0.55, r, 0.42), l2 = at(-0.42, r * 0.86, 0.8), q2 = at(0.42, r * 0.86, 0.8), e = at(0, r * 0.78, i % 2 ? 0.94 : 1), to = i % 2 ? out.bloom2 : out.bloom;
        tri(to, p0, m, l); tri(to, p0, q, m); tri(to, l, m, l2); tri(to, m, q, q2); tri(to, m, e, l2); tri(to, m, q2, e);
      }
    }
    return { out, c: { ...GREEN, stalk: month === 6 ? "leaf_autumn" : "leaf_light", bloom2: "tulip_deep", ...(month === 6 ? { leaf: "leaf_autumn", leaf2: "a" } : month === 7 ? { leaf: "straw", leaf2: "straw" } : { leaf2: "leaf_light" }) } };
  } },
  /* A group of bulbs: narrow upright leaves, and flowers with a trumpet that look out to the sides in April and May. */
  daffodil: { best: 5, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "trumpet", "soil"]), { V, out, tri, limb, ray, about, ribbon, arch, bed, petals } = T, R = w / 2, n = 12, fade = month === 6, lie = month === 7;
    if (!during(month, 3, 7)) { bed(R * 0.85); return { out, c: { soil: "soil" } }; }
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.3) / n), a = k * GOLD, foot = ray(a, R * 0.6 * f, 0), y = h * (k ? about(0.88, 0.07) : 0.93);
      for (let j = 0; j < (lie ? 2 : 4); j++) { const b = a + j * 1.7 + about(0, 0.4), L = h * about(0.78, 0.08) * (month === 3 ? 0.3 : 1); ribbon((j + k) % 3 ? out.leaf : out.leaf2, lie ? [foot.clone().setY(0.005), foot.clone().add(ray(b, L * 0.6, 0.008))] : arch(foot, b, L * (fade ? 0.75 : 0.26), L * (fade ? 0.5 : 0.97), L * (fade ? 0.12 : 0.9), 4), h * 0.034, h * 0.012, j % 2 ? 0 : 0.8); }
      if (lie || month === 3) continue;
      const tip = foot.clone().add(ray(a, R * 0.12 * f, y)); limb(out.stalk, foot, tip, 0.008 * h, 0.006 * h, 4); if (fade) continue;
      const b = a + about(0, 0.5), o = V(Math.cos(b) * 0.97, 0.12, Math.sin(b) * 0.97).normalize(), r = h * 0.105, c = tip.clone().addScaledVector(o, r * 0.45).add(V(0, r * 0.12, 0));
      limb(out.stalk, tip, c, 0.006 * h, 0.009 * h, 3); petals(out.bloom, c, o, 6, r, r * 0.72, 0.02);
      const u = V(-o.z, 0, o.x).normalize(), v = u.clone().cross(o), ring = (i, q, z) => c.clone().addScaledVector(o, z).addScaledVector(u, Math.cos(i / 7 * TAU) * q).addScaledVector(v, Math.sin(i / 7 * TAU) * q);
      for (let i = 0; i < 7; i++) { const p = [ring(i, r * 0.26, r * 0.03), ring(i + 1, r * 0.26, r * 0.03), ring(i, r * 0.32, r * 0.6), ring(i + 1, r * 0.32, r * 0.6), ring(i + 0.5, r * 0.46, r * 0.72)]; tri(out.trumpet, p[0], p[1], p[2]); tri(out.trumpet, p[1], p[3], p[2]); tri(out.trumpet, p[2], p[3], p[4]); }
    }
    return { out, c: { ...GREEN, stalk: fade ? "leaf_autumn" : "leaf_light", trumpet: "trumpet", ...(fade ? { leaf: "leaf_autumn", leaf2: "a" } : lie ? { leaf: "straw", leaf2: "straw" } : { leaf2: "leaf_light" }) } };
  } },
  /* A tight tuft of round, hollow leaves with purple balls in June and July. Dry straws in winter. */
  chives: { best: 6, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom"]), { out, limb, ray, about, ribbon, arch, blob } = T, R = w / 2, dry = month >= 11 || month <= 3, n = dry ? 60 : 150, tall = h * (dry ? 0.2 : { 4: 0.45, 5: 0.8 }[month] || 0.86), limp = month === 10 ? 0.5 : dry ? 0.7 : 0;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.5) / n), a = k * GOLD + about(0, 0.4), L = tall * about(0.9, 0.1) * (1 - 0.12 * f), foot = ray(a, R * 0.36 * f, 0);
      ribbon(k % 5 < 3 ? out.leaf : out.leaf2, arch(foot, a, R * (0.06 + 0.5 * f + 0.25 * limp), L, L * (1 - 0.16 * f - limp * rnd()), 3), 0.016 * h, 0.004 * h, k % 2 ? 0.7 : 1.571);
    }
    if (during(month, 5, 7)) for (let k = 0; k < 16; k++) {
      const f = Math.sqrt((k + 0.2) / 16), a = k * GOLD + 0.3, y = h * (k ? about(0.9, 0.05) : 0.95) * (month === 5 ? 0.86 : 1), tip = ray(a, R * 0.62 * f, y), r = month === 5 ? 0.022 : 0.048; limb(out.stalk, ray(a, R * 0.3 * f, 0), tip, 0.006 * h, 0.005 * h, 3); blob(() => out.bloom, tip, r * h * 1.1, r * h * (month === 5 ? 1.5 : 1), month === 5 ? -1 : 0, 0.35);
    }
    return { out, c: { ...GREEN, stalk: "leaf_light", ...(dry ? { leaf: "straw", leaf2: "straw" } : month === 10 ? { leaf: "leaf_autumn", leaf2: "straw" } : {}) } };
  } },
  /* Tied to a stake. Planted out in June, green fruit in July, ripe in August and September, killed by the frost in October. An empty bed until June. */
  tomato: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "stalk", "fruit", "unripe", "bloom", "soil"]), { V, out, tri, limb, ray, about, ribbon, along, blob, bed, petals, leaf } = T, R = w / 2, dead = month === 10;
    bed(R * 0.7); if (!during(month, 6, 10)) return { out, c: { soil: "soil" } };
    const high = h * ({ 6: 0.3, 7: 0.72 }[month] || 0.96), n = { 6: 7, 7: 14 }[month] || 20, stem = NN(7, (k) => V(Math.sin(k * 1.9) * 0.02 * h * 0.5, high * k / 6, Math.cos(k * 1.4) * 0.012 * h * 0.5));
    limb(out.wood, V(0.03, 0, 0), V(0.03, h, 0), 0.011, 0.011, 5); for (let k = 0; k < 6; k++) limb(out.stalk, stem[k], stem[k + 1], 0.008, 0.007, 3);
    for (let k = 0; k < n; k++) {   // long leaves with toothed leaflets in pairs, bending down
      const u = 0.1 + 0.9 * (k + 0.5) / n, a = k * GOLD, p = along(stem, Math.min(1, u)), L = R * 1.05 * Math.min(1, month === 6 ? 0.6 : 1.35 - 0.75 * Math.abs(u - 0.35)), y = p.y, drop = dead ? 1.1 : 0.35, line = NN(4, (j) => { const t = j / 3; return p.clone().add(ray(a, L * (dead ? 0.45 : 0.8) * t, 0)).setY(Math.max(0.02, y + L * (0.3 * t - drop * 1.3 * t * t))); });
      ribbon(out.stalk, line, 0.008, 0.004);
      for (const [t, g, d] of [[0.38, 0.4, 1.2], [0.38, 0.4, -1.2], [0.72, 0.44, 1], [0.72, 0.44, -1], [0.95, 0.54, 0]]) { const c = along(line, t), b = a + d, q = L * g * (dead ? 0.7 : 1), o = ray(b, q, 0), s = ray(b + 1.571, q * 0.36, 0), at = (x, z, dy) => c.clone().addScaledVector(o, x).addScaledVector(s, z).add(V(0, dy * q, 0)).setY(Math.max(0.01, c.y + dy * q)), to = (k + (d > 0)) % 3 ? out.leaf : out.leaf2, m = at(0.5, 0, 0.04), e = at(1.05, 0, dead ? -0.7 : -0.3); tri(to, c, at(0.3, 1, 0), m); tri(to, at(0.3, 1, 0), at(0.72, 0.75, -0.1), m); tri(to, m, at(0.72, 0.75, -0.1), e); tri(to, c, m, at(0.3, -1, 0)); tri(to, at(0.3, -1, 0), m, at(0.72, -0.75, -0.1)); tri(to, m, e, at(0.72, -0.75, -0.1)); }
    }
    const trusses = { 7: 3, 8: 5, 9: 5 }[month] || 0;
    for (let k = 0; k < trusses; k++) {
      const y = h * (0.2 + 0.14 * k), a = k * 2.2 + 0.8, p = V(0, y, 0), e = p.clone().add(ray(a, R * 0.42, -0.02)), ripe = month === 9 ? 5 : month === 8 ? 3 : 0; ribbon(out.stalk, [p, e, e.clone().add(V(0, -0.1, 0))], 0.007, 0.005);
      for (let j = 0; j < 5; j++) { const c = e.clone().add(V((j % 2 ? 1 : -1) * 0.024, 0.005 - 0.026 * j, (j % 3 - 1) * 0.02)), r = Math.min(0.03, 0.06 * w) * (month === 7 ? 0.7 : 1) * about(1, 0.1); blob(() => (k < ripe && (month === 9 || j < 5 - k) ? out.fruit : out.unripe), c, r, r * 0.9, 0); }
    }
    if (during(month, 7, 8)) for (let k = 0; k < 6; k++) petals(out.bloom, along(stem, 0.88 - 0.07 * (k % 3)).add(ray(k * 1.3, R * 0.3, 0)), V(Math.cos(k * 1.3), 0.1, Math.sin(k * 1.3)).normalize(), 5, 0.016, 0.01, -0.2);
    return { out, c: { wood: "pale", leaf: dead ? "straw" : "a", leaf2: dead ? "dead_leaf" : "leaf_dark", stalk: dead ? "dead_leaf" : "leaf_light", fruit: "b", unripe: "leaf_light", bloom: "yellow", soil: "soil" } };
  } },
  /* A bush squash: large lobed leaves on stiff stalks from one point, yellow flowers, and fruit lying at the foot. An empty bed until June. */
  squash: { best: 8, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "fruit", "bloom", "soil"]), { V, out, tri, limb, ray, about, bed, blob, petals } = T, R = w / 2, dead = month === 10;
    bed(R * 0.55); if (!during(month, 6, 10)) return { out, c: { soil: "soil" } };
    const grown = { 6: 0.42, 7: 0.82 }[month] || 1, n = { 6: 8, 7: 18 }[month] || 24;
    for (let k = 0; k < n; k++) {
      const f = Math.sqrt((k + 0.4) / n), a = k * GOLD + about(0, 0.2), y = h * grown * (dead ? 0.28 : 0.94 - 0.5 * f * f) * about(1, 0.05), size = R * 0.44 * grown * about(1, 0.1) * (dead ? 0.7 : 1), c = ray(a, R * 0.66 * f * grown, y), to = k % 3 ? out.leaf : out.leaf2;
      limb(out.stalk, ray(a, R * 0.05, 0.01), c, 0.011 * (0.5 + 0.5 * grown), 0.008 * (0.5 + 0.5 * grown), 4);
      const rim = [[-2.75, 0.62], [-2.2, 0.8], [-1.75, 0.6], [-1.3, 0.95], [-0.85, 0.66], [-0.42, 0.98], [0, 1.15], [0.42, 0.98], [0.85, 0.66], [1.3, 0.95], [1.75, 0.6], [2.2, 0.8], [2.75, 0.62]].map(([d, r], i) => c.clone().add(ray(a + d, size * r * about(1, 0.05), 0)).add(V(0, size * (i % 2 ? -0.06 : 0.1) * 1 - size * (dead ? 0.5 : 0.24) * r * (1 + f * Math.cos(d) * 0.8), 0))), hub = c.clone().add(V(0, size * 0.02, 0));
      rim.forEach((p) => { p.y = Math.max(0.01, p.y); }); for (let i = 0; i < rim.length - 1; i++) tri(to, hub, rim[i + 1], rim[i]);
    }
    if (during(month, 7, 9)) {
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.4, p = ray(a, R * 0.5, h * about(0.74, 0.06) * grown), f = V(Math.cos(a) * 0.5, 0.85, Math.sin(a) * 0.5).normalize(); limb(out.stalk, ray(a, R * 0.08, 0.02), p, 0.006, 0.006, 3); petals(out.bloom, p, f, 5, R * 0.19, R * 0.16, 0.7); }
      for (let k = 0; k < (month === 7 ? 2 : 4); k++) { const a = k * 1.6 + 0.9, len = R * about(0.34, 0.05), r = R * 0.058, p = ray(a, R * 0.12, r * 1.4), q = ray(a + 0.25, R * 0.12 + len, r * 1.05), d = q.clone().sub(p); const cut = NN(4, (j) => p.clone().addScaledVector(d, j / 3)), wide = [0.55, 0.95, 1, 0.6]; for (let j = 0; j < 3; j++) limb(out.fruit, cut[j], cut[j + 1], r * wide[j], r * wide[j + 1], 7); blob(() => out.fruit, q, r * 0.62, r * 0.62, 0); }
    }
    return { out, c: { leaf: dead ? "straw" : "a", leaf2: dead ? "dead_leaf" : "leaf_dark", stalk: dead ? "dead_leaf" : "leaf_light", fruit: "b", bloom: "yellow", soil: "soil" } };
  } },
};
/* Garden trees with a trunk, limbs that each carry a part of the crown, and twigs that show when the leaves are gone. The limbs are drawn first, so a tree has the same
 * branches in every month. o = low (where the crown starts), fork (the lowest limb), n (limbs), wide(t) (outline from the bottom to the top of the crown), rise (how much
 * lower than its end a limb starts), arc (bends up or down on its way), size and flat (a part of the crown), leaf: [length, width, droop], full (share of leaves per month),
 * core (how solid each part is), trunk (thickness), stems, lead (how high the trunk goes), extra (flowers and fruit). */
function crown(rnd, { w, h, month }, o, more = []) {
  const T = tools(rnd, ["wood", "leaf", "leaf2", "bloom", "fruit", "snow", ...more]), { V, out, limb, ray, about, ribbon, strip, blob, tri } = T, R = w / 2, stems = o.stems || 1, t0 = o.trunk * h, parts = [];
  const foot = NN(stems, (s) => (stems > 1 ? [ray(s * TAU / stems, R * 0.07, 0), ray(s * TAU / stems + 0.4, R * 0.3, h * (o.lead - 0.06 * s))] : [V(0, 0, 0), V(R * about(0, 0.05), h * o.lead, R * about(0, 0.05))]));
  const axis = (s, y) => { const [a, b] = foot[s], u = Math.min(1, y / b.y); return a.clone().lerp(b, u).setY(b.y * u); };
  foot.forEach(([, b], s) => { const joints = [0, o.fork * h * 0.12, o.fork * h, b.y * 0.7, b.y], thick = [1.45, 1, 0.82, 0.45, 0.15]; for (let k = 0; k < 4; k++) if (joints[k + 1] > joints[k]) limb(out.wood, axis(s, joints[k]), axis(s, joints[k + 1]), t0 * thick[k], t0 * thick[k + 1], stems > 1 ? 5 : 7); });
  for (let k = 0; k < o.n; k++) {
    const t = (k + 0.5) / o.n, a = k * GOLD + about(0, 0.25), size = R * o.size * about(1, 0.14) * (1 - 0.25 * t), r = Math.max(0, R * o.wide(t) - size * 0.8) * (k % 4 === 3 ? 0.45 : about(0.96, 0.05)), y = Math.min(h - size * o.flat * 0.8, h * (o.low + (1 - o.low) * t));
    const c = ray(a, r, y), s = stems > 1 ? Math.round(((a % TAU) / TAU) * stems) % stems : 0, from = axis(s, Math.min(h * o.lead * 0.97, Math.max(o.fork * h * about(1, 0.05), y - o.rise * r - 0.03 * h))), mid = from.clone().lerp(c, 0.52).add(V(about(0, o.crook || 0.03) * R, o.arc * r + about(0, o.crook || 0.03) * R, about(0, o.crook || 0.03) * R)), thick = t0 * 0.42 * (1 - 0.55 * t);
    limb(out.wood, from, mid, thick, thick * 0.62, 4); limb(out.wood, mid, c, thick * 0.62, thick * 0.25, 3); strip(out.snow, from, mid, thick * 0.9, thick * 0.8); strip(out.snow, mid, c, thick * 0.7, thick * 0.55); parts.push({ c, a, size, mid, k });
  }
  const full = o.full[month] || 0, sphere = ({ c, size }, y, b, f, dy = 0) => { const q = Math.sqrt(1 - y * y); return V(c.x + Math.cos(b) * q * size * f, Math.max(0.03 * h, c.y + (y * f + dy) * size * o.flat), c.z + Math.sin(b) * q * size * f); };
  if (o.extra) for (const p of parts) o.extra({ ...T, h, w, month, sphere: (y, b, f, dy) => sphere(p, y, b, f, dy) }, p);
  const used = () => Object.values(out).reduce((n, l) => n + l.length / 9, 0), twigs = Math.min(11, Math.floor((MAX_TRIANGLES - used()) * (full ? 0.4 : 1) / parts.length / 6.8));
  if (full < 0.6) for (const p of parts) for (let k = 0; k < twigs; k++) {   // twigs out to where the leaves end
    const y = 0.95 - 1.45 * (k + 0.5) / twigs, b = p.a + k * GOLD, e = sphere(p, y, b, 1.05), m = p.mid.clone().lerp(p.c, 0.45 + 0.5 * k / twigs), on = m.clone().lerp(e, 0.5).add(V(0, o.arc * p.size * 0.4, 0)), thin = 0.0042 * h, f = sphere(p, Math.max(-0.9, y - 0.3), b + 0.7, 0.95);
    ribbon(out.wood, [m, on, e], thin, 0); ribbon(out.wood, [m, on], thin * 0.8, thin * 0.5, 1.571); ribbon(out.wood, [on, f], thin * 0.7, 0); if (k % 3 === 0) strip(out.snow, m, on, thin * 0.9, thin * 0.5);
  }
  if (full) {
    const [L, W, droop] = o.leaf, core = o.core && full >= 0.6 ? o.core : 0, n = Math.floor(Math.min(o.most || 26, (MAX_TRIANGLES - used() - (core ? 8 * parts.length : 0)) / 2 / parts.length) * full);
    for (const p of parts) {
      if (core) blob(() => out.leaf2, p.c, p.size * core, p.size * o.flat * core, -1, 0.7);
      for (let k = 0; k < n; k++) {
        const y = 1 - 1.8 * (k + 0.5) / n, b = k * GOLD + 6.28 * rnd(), far = about(1.02, 0.14), q = sphere(p, y, b, far - L * 1.15), tip = sphere(p, y, b, far, droop), m = q.clone().lerp(tip, 0.5).add(V(0, p.size * 0.05, 0)), side = V(-Math.sin(b), about(0, 0.35), Math.cos(b)).multiplyScalar(p.size * W * (full < 0.6 ? 0.8 : 1)), to = rnd() < 0.42 + 0.3 * y ? out.leaf : rnd() < 0.55 ? out.leaf2 : out.leaf;
        tri(to, q, m.clone().add(side), tip); tri(to, q, tip, m.clone().sub(side));
      }
    }
  }
  return out;
}
const LEAVES = { 5: 0.75, 6: 1, 7: 1, 8: 1, 9: 1, 10: 0.85 }, dome = (low, widest, top = 2) => (t) => (t < widest ? low + (1 - low) * Math.sin(t / widest * Math.PI / 2) : Math.max(0, 1 - ((t - widest) / (1 - widest)) ** top * 0.82) ** 0.8);
/* An upright perennial with flowers like a daisy. It stays standing in winter with its dark seed heads, so the snow has something to lie on. */
function daisies(rnd, { w, h, month }, o) {
  const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "cone", "soil", "snow"]), { V, out, limb, ray, about, leaf, blob, petals, bed } = T, R = w / 2, dry = bare(month), up = month === 4 ? 0 : { 5: 0.3, 6: 0.72 }[month] || 1, n = o.n;
  if (dry && !during(month, 1, 3) && month < 11) { bed(R * 0.8); for (let k = 0; k < 9; k++) leaf(out.leaf2, ray(k * GOLD, R * 0.1, 0.01), k * GOLD, R * 0.32, 0.25, 0.26, 0.08); return { out, c: { soil: "soil", leaf2: "leaf_light" } }; }   // cut down in April, the first leaves
  if (!dry) for (let k = 0; k < 16; k++) { const a = k * GOLD, f = 0.35 + 0.65 * ((k * 7) % 16) / 16, L = R * about(0.72, 0.08), p = ray(a, R * 0.25 * f, h * (0.04 + 0.14 * f) * Math.min(1, up + 0.2)); limb(out.stalk, ray(a, R * 0.08, 0), p, 0.006 * h, 0.004 * h, 3); leaf(k % 3 ? out.leaf : out.leaf2, p, a, L, about(0.12, 0.12), o.broad, 0.08); }
  for (let k = 0; k < n; k++) {
    const f = Math.sqrt((k + 0.2) / n), a = k * GOLD + 0.3, top = h * (0.965 - 0.02 * o.cone[1] / 0.03) * (k ? about(0.93, 0.045) - 0.12 * f * f : 1) * up, foot = ray(a, R * 0.26 * f, 0), tip = ray(a, R * (up < 1 ? 0.5 : 0.76) * f, top), late = o.bloom[1] + 1, state = during(month, ...o.bloom) ? ((month === o.bloom[0] && k % 4 === 3) || (month === o.bloom[1] && k % 3 !== 0) ? (month === o.bloom[0] ? "bud" : "seed") : "flower") : dry || month >= late ? "seed" : "bud";
    limb(out.stalk, foot, tip, 0.0075 * h, 0.005 * h, 3);
    if (!dry) for (const [t, turn] of up < 1 ? [[0.45, 0], [0.8, 2.4]] : [[0.24, 0], [0.42, 2.2], [0.62, 4.1]]) leaf((k + turn) % 3 < 1.6 ? out.leaf : out.leaf2, foot.clone().lerp(tip, t), a + turn, R * (0.66 - 0.36 * t), about(0.05, 0.2) - (month === 10 ? 0.35 : 0), o.broad * 0.86, 0.08);
    else if (k % 2) leaf(out.stalk, foot.clone().lerp(tip, 0.5), a + 1, R * 0.26, -0.9, 0.16, 0.05);
    if (up < 0.5) continue;
    const lean = V(Math.cos(a) * f * 0.45, 1, Math.sin(a) * f * 0.45).normalize(), [rx, ry] = [o.cone[0] * h * (state === "bud" ? 0.6 : 1), o.cone[1] * h * (state === "bud" ? 0.6 : 1)], c = tip.clone().addScaledVector(lean, ry * 0.5);
    blob(() => (state === "bud" ? out.stalk : out.cone), c, rx, ry, state === "flower" ? 0 : -1, 0.12, 0.35);
    if (state === "flower") petals(out.bloom, tip.clone(), lean, o.petals, o.long * h * about(1, 0.08), o.long * h * o.slim, o.cup, k * 0.4);
    if (state === "seed") { const r = rx * 1.25, y = c.y + ry * 0.7, rim = NN(5, (i) => V(c.x, y, c.z).add(ray(i / 5 * TAU, r, about(0, ry * 0.12)))); for (let i = 0; i < 5; i++) T.tri(out.snow, V(c.x, y + ry * 0.9, c.z), rim[(i + 1) % 5], rim[i]); }
  }
  return { out, c: { bloom: "b", snow: "snow", cone: o.dark, ...(dry ? { stalk: "straw" } : month === 10 ? { stalk: "leaf_autumn", leaf: "leaf_autumn", leaf2: "dead_leaf" } : { stalk: "leaf_light", leaf: "a", leaf2: "leaf_dark" }) } };
}

/* The other trees of Swedish gardens, a juniper and three late perennials. At the end, so that the plants above keep their shape. */
Object.assign(GROW, {
  /* Broad and heavy: a short thick trunk, crooked limbs that go out almost level, and a crown in separate billows. Turns gold and brown in October. */
  oak: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.3, fork: 0.24, n: 19, wide: dome(0.72, 0.38, 2.4), rise: 0.25, arc: -0.1, crook: 0.1, size: 0.47, flat: 0.66, leaf: [0.52, 0.29, -0.08], full: { ...LEAVES, 5: 0.5 }, core: 0.55, trunk: 0.036, lead: 0.7 }),
    c: { ...GREEN, wood: "b", ...(m.month === 10 ? { leaf: "oak_gold", leaf2: "beech_brown" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "leaf_autumn" } : {}) } }) },
  /* A straight trunk and a high, even dome that hangs a little at the bottom. Pale yellow flowers under the leaves in July, clear yellow in October. */
  linden: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.2, fork: 0.17, n: 22, wide: dome(0.82, 0.3, 2.2), rise: 0.55, arc: 0.16, size: 0.5, flat: 0.8, leaf: [0.44, 0.27, -0.25], full: LEAVES, core: 0.6, trunk: 0.024, lead: 0.86,
    extra({ month, out, ribbon, sphere, V, h }, p) { if (month === 7) for (let k = 0; k < 5; k++) { const e = sphere(0.3 - 0.2 * k, p.a - 1 + k * 0.62, 0.88); ribbon(out.bloom, [e, e.clone().add(V(0, -0.026 * h, 0))], 0.02 * h, 0.012 * h, k); } } }),
    c: { ...GREEN, wood: "b", bloom: "linden_flower", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : { leaf2: "leaf_dark" }) } }) },
  /* Tall and airy: grey limbs that sweep upwards and feathery leaves with the light coming through. Last to get leaves, and thin again in October. Bunches of keys hang on all winter. */
  ash: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.36, fork: 0.32, n: 19, wide: dome(0.62, 0.45, 2.3), rise: 0.95, arc: -0.16, size: 0.52, flat: 0.8, leaf: [0.6, 0.13, -0.28], full: { 5: 0.22, 6: 0.9, 7: 1, 8: 1, 9: 0.95, 10: 0.45 }, core: 0, most: 30, trunk: 0.021, lead: 0.8,
    extra({ month, out, ribbon, sphere, V, h }, p) { if ((month >= 8 || month <= 2) && p.k % 3 !== 1) for (let k = 0; k < 3; k++) { const e = sphere(-0.1 - 0.2 * k, p.a + (k - 1) * 0.8, 0.86); ribbon(out.wood, [p.c, e], 0.004 * h, 0.003 * h); for (const q of [0, 1.571]) ribbon(out.fruit, [e, e.clone().add(V(0, -0.03 * h, 0))], 0.006 * h, 0.016 * h, q + k); } } }),
    c: { ...GREEN, wood: "b", fruit: during(m.month, 8, 9) ? "leaf_light" : "cane", ...(m.month === 10 ? { leaf: "leaf_autumn", leaf2: "leaf_light" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "leaf_light" } : { leaf2: "leaf_light" }) } }) },
  /* A fountain: the trunk divides low down into limbs that rise together and fall outwards at the top, where the crown is widest. Red flowers on bare twigs in April, yellow in October. */
  elm: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.34, fork: 0.2, n: 19, wide: (t) => (t < 0.62 ? 0.5 + 0.5 * Math.sin(t / 0.62 * Math.PI / 2) : Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2.6 * 0.6)), rise: 1.7, arc: 0.26, size: 0.5, flat: 0.55, leaf: [0.5, 0.25, -0.4], full: LEAVES, core: 0.52, trunk: 0.027, lead: 0.5,
    extra({ month, out, scale, sphere, V, h }, p) { if (month === 4) for (let k = 0; k < 12; k++) scale(out.bloom, sphere(0.9 - 0.13 * k, p.a + k * GOLD, 0.92), V(0, 1, 0), 0.02 * h, 0.016 * h); } }),
    c: { ...GREEN, wood: "b", bloom: "elm_flower", ...(m.month === 10 ? { leaf: "leaf_yellow", leaf2: "leaf_autumn" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : {}) } }) },
  /* A smooth grey trunk under a full crown that reaches far down. Fresh green in May, copper in October. */
  beech: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.16, fork: 0.15, n: 23, wide: dome(0.9, 0.25, 2), rise: 0.7, arc: 0.02, size: 0.5, flat: 0.56, leaf: [0.5, 0.25, -0.02], full: LEAVES, core: 0.58, trunk: 0.026, lead: 0.84 }),
    c: { ...GREEN, wood: "b", ...(m.month === 10 ? { leaf: "beech_gold", leaf2: "beech_brown" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : {}) } }) },
  /* Several stems from the ground and leaves almost all the way down. Hanging white clusters in May and June, black berries in August, red and yellow early in autumn. */
  birdCherry: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.16, fork: 0.12, n: 21, stems: 3, wide: dome(0.7, 0.35, 1.7), rise: 0.8, arc: 0.12, size: 0.5, flat: 0.8, leaf: [0.5, 0.21, -0.28], full: LEAVES, core: 0.52, trunk: 0.015, lead: 0.84,
    extra({ month, out, ribbon, blob, sphere, V, h, about }, p) {
      if (during(month, 5, 6)) for (let k = 0; k < (month === 5 ? 7 : 3); k++) { const e = sphere(0.6 - 0.2 * k, p.a + (k % 2 ? 1 : -1) * k * 0.45, 0.93), q = e.clone().add(V(about(0, 0.008) * h, -0.06 * h, about(0, 0.008) * h)); for (const turn of [0, 1.571]) ribbon(out.bloom, [e, q], 0.026 * h, 0.006 * h, turn + k); }
      if (month === 8) for (let k = 0; k < 2; k++) blob(() => out.fruit, sphere(0.1 - 0.4 * k, p.a + (k ? 0.7 : -0.6), 0.86), 0.007 * h, 0.014 * h, -1);
    } }), c: { ...GREEN, wood: "b", bloom: "white", fruit: "black", ...(during(m.month, 9, 10) ? { leaf: m.month === 9 ? "a" : "leaf_yellow", leaf2: "fall_red" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "a" } : {}) } }) },
  /* A small fruit tree with a round open crown and red-brown bark. White all over in May before the leaves are out, cherries in pairs in July and August, orange and red in October. */
  cherryTree: { best: 7, trunk: true, draw: (rnd, m) => ({ out: crown(rnd, m, { low: 0.34, fork: 0.27, n: 16, wide: dome(0.72, 0.42, 1.9), rise: 0.9, arc: -0.04, size: 0.5, flat: 0.75, leaf: [0.5, 0.2, -0.34], full: { ...LEAVES, 5: 0.3 }, core: 0.5, trunk: 0.021, lead: 0.72,
    extra({ month, out, blob, ribbon, sphere, V, h, about }, p) {
      if (month === 5) for (let k = 0; k < 7; k++) { const e = sphere(0.95 - 0.24 * k, p.a + k * GOLD, 0.86); ribbon(out.wood, [k % 2 ? p.c : p.mid.clone().lerp(p.c, 0.6), e], 0.009 * h, 0); blob(() => out.bloom, e, 0.032 * h * about(1, 0.2), 0.026 * h, -1, 0.5); }
      if (during(month, 7, 8)) for (let k = 0; k < 2; k++) { const e = sphere(0.15 - 0.45 * k, p.a + (k ? 0.8 : -0.5), 0.82); for (const s of [-1, 1]) { const q = e.clone().add(V(s * 0.0105 * h, -0.03 * h, about(0, 0.006) * h)); ribbon(out.wood, [e, q], 0.0025 * h, 0.0025 * h); blob(() => out.fruit, q, 0.0115 * h, 0.0115 * h, -1); } }
    } }), c: { ...GREEN, wood: "cherry_bark", bloom: "white", fruit: "b", ...(m.month === 10 ? { leaf: "fall_orange", leaf2: "fall_red" } : m.month === 5 ? { leaf: "leaf_light", leaf2: "leaf_light" } : {}) } }) },
  /* A narrow column of short stiff needles in upright tufts, grey-green all year, with berries that take more than a year to turn blue. */
  juniper: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["wood", "leaf", "leaf2", "young", "fruit", "snow"]), { V, out, tri, limb, ray, about, body, blob } = T, R = w / 2, at = (t) => [R * (t < 0.3 ? 0.62 + 1.2 * t : Math.max(0.02, 1 - ((t - 0.3) / 0.7) ** 2.1) * 0.98), h * (0.02 + 0.93 * t)];
    limb(out.wood, V(0, 0, 0), V(0, h * 0.1, 0), 0.05 * w + 0.004 * h, 0.05 * w + 0.004 * h, 5); body(out.leaf2, (t) => { const [r, y] = at(t); return [r * 0.66, y * 0.97]; }, 7, 8);
    for (let k = 0; k < 540; k++) {   // tufts that stand up along the column, some of them longer than the rest
      const t = (k + 0.5) / 540, a = k * GOLD, [r, y] = at(t), long = k % 9 === 0 ? 1.5 : 1, L = h * 0.052 * about(1, 0.25) * long, foot = ray(a, r * 0.62, y), tip = ray(a + about(0, 0.12), Math.min(R, r * about(0.93, 0.07)), Math.min(h, y + L)), side = ray(a + 1.571 + about(0, 0.6), L * 0.17, 0), m = foot.clone().lerp(tip, 0.55), to = during(month, 5, 6) && k % 6 === 0 ? out.young : k % 5 < 3 ? out.leaf : out.leaf2;
      tri(to, foot, m.clone().add(side), tip); tri(to, foot, tip, m.clone().sub(side));
      if (k % 41 === 7) blob(() => out.fruit, m.clone().lerp(tip, 0.4).add(ray(a, 0.02 * w, 0)), 0.026 * w, 0.026 * w, -1);
      if (k % 27 === 20 && t > 0.1) blob(() => out.snow, tip.clone().lerp(m, 0.3), L * 0.42, L * 0.2, -1, 0.3);
    }
    return { out, c: { ...GREEN, leaf2: "juniper_dark", fruit: "b", young: "sage_light" } };
  } },
  /* A fountain of long narrow leaves with bare stalks above it, each with a few buds and one or two open trumpets in July and August. Flat straw in winter. */
  daylily: { best: 7, draw(rnd, { w, h, month }) {
    const T = tools(rnd, ["leaf", "leaf2", "stalk", "bloom", "throat", "soil"]), { V, out, limb, ray, about, ribbon, arch, bed, petals, blob } = T, R = w / 2, dry = bare(month) && month !== 4, up = { 4: 0.3, 5: 0.7 }[month] || 1;
    if (bare(month)) bed(R * 0.62);
    for (let k = 0; k < (dry ? 14 : 46); k++) {
      const f = Math.sqrt((k + 0.5) / 46), a = k * GOLD + about(0, 0.3), foot = ray(a, R * 0.16 * f, 0), L = h * 0.62 * up * about(1, 0.1);
      if (dry) ribbon(out.leaf, [ray(a, R * 0.08, 0.012), ray(a, R * 0.45, 0.02), ray(a + 0.2, R * 0.8, 0.006)], 0.03 * h, 0.008 * h);
      else ribbon(k % 3 ? out.leaf : out.leaf2, arch(foot, a, R * (0.3 + 0.62 * f) * (0.4 + 0.6 * up), L, L * (month === 10 ? 0.15 : 0.82 - 0.5 * f), 4), 0.032 * h, 0.007 * h, k % 2 ? 0.5 : -0.4);
    }
    if (during(month, 6, 9)) for (let k = 0; k < 9; k++) {
      const f = Math.sqrt((k + 0.2) / 9), a = k * GOLD + 0.8, y = h * (month === 6 ? 0.82 : 0.93) * (k ? about(0.93, 0.05) : 1), tip = ray(a, R * 0.62 * f, y); limb(out.stalk, ray(a, R * 0.1 * f, 0), tip, 0.0065 * h, 0.005 * h, 3);
      for (let j = 0; j < 3; j++) {
        const b = a + j * 2.1, open = during(month, 7, 8) && j < (k % 2 ? 1 : 2), o = V(Math.cos(b) * 0.8, 0.62, Math.sin(b) * 0.8).normalize(), c = tip.clone().addScaledVector(o, 0.035 * h);
        if (month === 9 && j) continue; ribbon(out.stalk, [tip, c], 0.006 * h, 0.006 * h);
        if (open) { petals(out.bloom, c, o, 6, 0.085 * h, 0.042 * h, 0.55, j * 0.5); petals(out.throat, c.clone().addScaledVector(o, 0.006 * h), o, 3, 0.04 * h, 0.022 * h, 0.6, 0.25); } else blob(() => out.stalk, c.clone().addScaledVector(o, 0.012 * h), 0.01 * h, 0.024 * h, -1);
      }
    }
    return { out, c: { soil: "soil", stalk: month === 9 ? "leaf_autumn" : "leaf_light", bloom: "b", throat: "yellow", ...(dry ? { leaf: "straw" } : month === 10 ? { leaf: "leaf_autumn", leaf2: "straw" } : { leaf: "a", leaf2: "leaf_light" }) } };
  } },
  /* Pink petals that hang down round a high orange-brown cone, July to September. */
  coneflower: { best: 7, draw: (rnd, m) => daisies(rnd, m, { n: 11, bloom: [7, 9], petals: 11, long: 0.062, slim: 0.36, cup: -0.5, cone: [0.021, 0.021], dark: m.month >= 10 || m.month <= 4 ? "seed_dark" : "cone_orange", broad: 0.22 }) },
  /* Flat golden flowers with an almost black middle, close together, August to October. */
  blackEyedSusan: { best: 8, draw: (rnd, m) => daisies(rnd, m, { n: 15, bloom: [8, 10], petals: 12, long: 0.088, slim: 0.32, cup: -0.06, cone: [0.02, 0.016], dark: "seed_dark", broad: 0.3 }) },
});
for (const type of Object.keys(GROW)) OUTDOOR[type] = GROW[type];
export const OUTDOOR_TYPES = Object.keys(OUTDOOR);

function groupsOf(type, w, h, month, snow, b = w, d = w) {
  const o = OUTDOOR[type], rnd = random(7 + OUTDOOR_TYPES.indexOf(type)), plain = (list) => Object.fromEntries(Object.entries(list).map(([k, g]) => [k, points(g)]));
  if (GROW[type]) { const { out, c } = o.draw(rnd, { w, h, b, d, month }); if (!snow) delete out.snow; else if (out.soil) c.soil = "snow"; return { g: out, c }; }   // an empty bed is white too when it has snowed
  let g, c;
  if (o.draw === "thuja" || !o.s && o.tree) { g = o.tree ? tree(o, w, h, month, snow) : plain(thuja(rnd, w, h)); c = { wood: "trunk", leaf: "conifer", leaf2: "conifer_dark" }; }
  else if (o.draw === "crown") { g = tree(o, w, h, month, snow); c = { ...shades({ ...o.s, kind: "tree" }, month, snow), twig: "trunk", mark: "black" }; }
  else if (o.draw === "strawberry") { g = plain(strawberry(rnd, w, h, month)); c = { wood: "cane", leaf: "leaf", leaf2: "leaf_light", bloom: "white", fruit: "rod" }; }
  else if (o.draw === "hydrangea") {
    const { flower = null, flower2 = null, ...rest } = hydrangea(light(1), { rnd, h, w, month, head: o.head });
    g = { ...plain(rest), bloom: points(flower), bloom2: points(flower2) }; if (g.leaf) thin(g, ["leaf", "leaf2"], 4);
    c = { wood: "cane", leaf: month === 10 ? "leaf_autumn" : "leaf", leaf2: month === 10 ? "leaf_light" : "leaf_dark", bloom: "bloom", bloom2: "bloom" };
    if (o.fades && month === 6) c.bloom = "bloom_young"; else if (o.fades && month >= 9) Object.assign(c, { bloom: "bloom_late", bloom2: "bloom_young" });
  } else {
    g = plain(plantShape(THREE, { rnd, s: o.s, h, w, month })); c = { ...shades(o.s, month, snow) };
    for (const name of ["bloom", "fruit"]) if (g[name]) { const size = (name === "fruit" ? o.s.kind === "tree" && !o.s.rich : o.s.bloom[3] >= 0.03) ? 20 : 8; thin(g, [name], size); if (name === "bloom" && o.panicle) panicles(g[name], size, o.panicle); }
  }
  if (!snow) delete g.snow; else c.snow = "snow";
  return { g, c };
}
const plant = (g) => Object.entries(g).filter(([k]) => k !== "snow").flatMap(([, p]) => p);
function box(p) { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (let k = 0; k < p.length; k++) { const j = k % 3; if (p[k] < lo[j]) lo[j] = p[k]; if (p[k] > hi[j]) hi[j] = p[k]; } return { lo, hi }; }

const sizes = new Map();
function fullSize(type, w, h, g, b, d) {
  const key = `${type}|${w}|${h}${OUTDOOR[type].hedge ? `|${b}|${d}` : ""}`; let size = sizes.get(key);
  if (!size) { size = box(plant(g || groupsOf(type, w, h, OUTDOOR[type].best, false, b, d).g)); if (sizes.size > 300) sizes.clear(); sizes.set(key, size); }
  return size;
}

/** The parts of an outdoor plant, b × d × h metres. The measure is that of the plant in its best month: in other months it keeps the same scale. */
export function outdoorPlant(type, b, d, h, season) {
  const o = OUTDOOR[type], { month, snow } = seasonOf(type, season), w = Math.max(b, d), { g, c } = groupsOf(type, w, h, month, snow, b, d), first = o.draw ? null : o.s.leaf?.[0];
  const full = fullSize(type, w, h, month === o.best && g, b, d), scale = [b, h, d].map((m, k) => m / Math.max(0.001, full.hi[k] - (k === 1 ? 0 : full.lo[k])));
  const middle = [0, 2].map((k) => (full.lo[k] + full.hi[k]) / 2), leafy = first || o.s?.leaf?.[0] || { leaf_autumn: "leaf", grass_winter: "grass" }[c.leaf] || c.leaf;
  return Object.entries(g).filter(([, p]) => p.length).map(([name, p]) => {
    const own = !GROW[type] && (o.draw === "hydrangea" ? c[name] === "bloom" : name === o.b || (name === "twig" && type !== "birch")), autumn = name === "leaf2" && own && c.leaf2 !== o.s?.leaf[1];
    return { f: "mesh", p: p.map((v, k) => (k % 3 === 1 ? Math.max(0, v) * scale[1] : (v - middle[k % 3 ? 1 : 0]) * scale[k % 3])), i: Array.from({ length: p.length / 3 }, (_, k) => k),
      c: GROW[type] ? c[name] : own && !autumn && !(name === "wood" && c.wood === "cane") ? "b" : name === "leaf" && c.leaf === leafy ? "a" : c[name] };
  });
}
/* The plants of the plant list that are drawn like the ones in the catalogue, with the colours of their rows there: [leaves, the other colour]. First the trees with a trunk. */
const TRUNKS = { birch: ["#7aa84a", "#e8e4dc"], maple: ["#65963e", "#6a5a4c"], rowan: ["#66953f", "#6a5a4c"], spruce: ["#34523a", "#4f4238"], scotsPine: ["#5a7c48", "#a5633f"], oak: ["#4f7a35", "#6b6055"], linden: ["#5d9440", "#6e665a"], ash: ["#5a8c45", "#8b8678"], elm: ["#55853a", "#655a4e"], beech: ["#4f8138", "#8f8b83"], birdCherry: ["#5a8c3e", "#5f544b"], cherryTree: ["#4a7d38", "#b3202c"] };
export const LISTED = { ...TRUNKS, juniper: ["#6f8a6c", "#3d4a70"], yew: ["#36592f", "#6b4a35"], boxwood: ["#4b7436", "#75695a"], beechHedge: ["#4f8138", "#7d7467"], rhododendron: ["#3f6b38", "#c18ad0"], clematis: ["#4e7d3a", "#6a3f9c"], spirea: ["#5b8a42", "#f4f3ea"], rose: ["#4a7838", "#e0588f"], peony: ["#4e7d3a", "#e58fb4"],
  lavender: ["#83947a", "#7b62b5"], tulip: ["#5f8a4a", "#c8372d"], daffodil: ["#5a8a4a", "#f0d23c"], chives: ["#4f8038", "#a878bd"], daylily: ["#5f9440", "#e8862e"], coneflower: ["#4f7f3c", "#d0679a"], blackEyedSusan: ["#4f7a38", "#eeb422"], strawberry: ["#4e7d3a", "#c0392b"], tomato: ["#4e7d3a", "#cf3a28"], squash: ["#4f7f3c", "#2f5a2c"] };
/* The colours of those rows that the garden map has no name for. */
export const SHADES = { beech_brown: "#a8703c", beech_dark: "#7a4f2c", beech_gold: "#c9933e", bloom_pale: "#f0c3d4", cherry_bark: "#6b4038", cone_orange: "#b5562a", dead_leaf: "#7d6440", elm_flower: "#a0525c", juniper_dark: "#4a6352", leaf_yellow: "#d9bb3f", linden_flower: "#dfd98e", oak_gold: "#b98f3e", peony_red: "#8a3a34", rose_deep: "#b8326a", sage_dark: "#66785e", sage_light: "#9fae8c", seed_dark: "#3a2a22", soil: "#5a4636", straw: "#b8a47a", trumpet: "#e39a2c", tulip_deep: "#9c2a22" };
/* The rest of the trees that stand in a garden (trees.js), with the colours of their rows. The plant list has a drawing of its own for them, so they are not in LISTED. */
const GARDEN = { deciduous: ["#4f8a3c", "#6b4f36"], appleTree: ["#4e7d3a", "#c0392b"], pearTree: ["#4e7d3a", "#b9b45a"], plumTree: ["#3a5f2c", "#5a3566"], crabApple: ["#6b3b3b", "#cf4f86"] };
const BARK_IS = { cherryTree: "cherry_bark", appleTree: "trunk", pearTree: "trunk", plumTree: "trunk", crabApple: "trunk" };   // the others have it as their second colour
const GROWN = 8;   // drawn at least this high and then made smaller: a bark meant for a grown tree would make a sapling stout
/** One of them for plant3d.js and trees.js, w wide and h high in its best month: { parts: [{ p: corners in metres, c: colour }], foot: radius of the trunk }. The trunk stands in the middle,
 *  for that is where the tree is planted. Lower plants are drawn at their own size and may be mirrored too; a hedge is at most 60 cm deep. turn = 0 to 7, which way it stands, so that two birches do not look the same. */
export function listedTree(type, w, h, month, snow, turn = 0) {
  const tall = Object.hasOwn(TRUNKS, type) || type === "deciduous", trunk = tall || Object.hasOwn(GARDEN, type), two = LISTED[type] || GARDEN[type], big = tall ? Math.max(GROWN, h) : h, k = h / big, side = turn & 4 ? -1 : 1, back = turn & 3, parts = outdoorPlant(type, w / k, (type === "beechHedge" ? Math.min(w, 0.6) : w) / k, big, { month, snow });
  const low = [Infinity, -Infinity, Infinity, -Infinity], wood = trunk ? parts.filter((q) => q.c === (BARK_IS[type] || "b")).flatMap(({ p }) => p) : [0, 0, 0]; for (let n = 0; n < wood.length; n += 3) if (wood[n + 1] < 0.01 * big) { low[0] = Math.min(low[0], wood[n]); low[1] = Math.max(low[1], wood[n]); low[2] = Math.min(low[2], wood[n + 2]); low[3] = Math.max(low[3], wood[n + 2]); }
  const x0 = (low[0] + low[1]) / 2, z0 = (low[2] + low[3]) / 2;
  return { foot: (low[1] - low[0]) / 2 * k, parts: parts.map(({ p, c, i }) => {
    const to = new Float32Array(p.length);
    for (let t = 0; t < i.length; t += 3) for (let j = 0; j < 3; j++) {   // a mirrored triangle is walked the other way round
      const f = i[t + (side < 0 ? 2 - j : j)] * 3, x = (p[f] - x0) * side * k, z = (p[f + 2] - z0) * k, n = (t + j) * 3;
      to[n] = back === 1 ? z : back === 2 ? -x : back === 3 ? -z : x; to[n + 1] = p[f + 1] * k; to[n + 2] = back === 1 ? -x : back === 2 ? -z : back === 3 ? x : z;
    }
    return { p: to, c: c === "a" ? two[0] : c === "b" ? two[1] : SHADES[c] || c };
  }) };
}
/** The same thuja for the card's own trees (trees.js): geometries with a shade per corner, like treeGeo gives them. */
export function thujaGeo(w, h) {
  const { g } = groupsOf("thujaSmaragd", w, h, 1, true), { lo, hi } = box(plant(g)), scale = [w / (hi[0] - lo[0]), h / hi[1], w / (hi[2] - lo[2])];
  const make = (list) => {
    const p = list.flatMap(([q]) => q.map((v, k) => (k % 3 === 1 ? Math.max(0, v) : v - (lo[k % 3] + hi[k % 3]) / 2) * scale[k % 3])), geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(list.flatMap(([q, c]) => Array.from({ length: q.length }, (_, k) => c[k % 3])), 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere(); geo.computeBoundingBox(); return geo;
  };
  return { trunk: make([[g.wood, [0.42, 0.31, 0.21]]]), lov: make([[g.leaf, [1, 1, 1]], [g.leaf2, [0.68, 0.7, 0.74]]]), snow: make([[g.snow, [1, 1, 1]]]), twig: null };
}
/* For the parts with more garden plants, home-templates-flowers.js and home-templates-vegetables.js: the tools, and a way in. A plant that comes in gets the measure, the months
 * and the snow of the others. It is not in OUTDOOR_TYPES, so a garden without such plants does not fetch them. */
export { bare, clad, crown, daisies, dome, during, GOLD, GREEN, LEAVES, tools };
export function growMore(kinds) { Object.assign(GROW, kinds); Object.assign(OUTDOOR, kinds); return () => Object.fromEntries(Object.keys(kinds).map((type) => [type, (b, d, h, roof, lift, open, season) => outdoorPlant(type, b, d, h, season)])); }
export const outdoorTemplates = () => Object.fromEntries(OUTDOOR_TYPES.map((type) => [type, (b, d, h, roof, lift, open, season) => outdoorPlant(type, b, d, h, season)]));
