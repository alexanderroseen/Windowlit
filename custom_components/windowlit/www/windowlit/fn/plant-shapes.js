/** Plants drawn after how they grow: bushes, young trees, canes, conifers, grasses, rosettes and climbers. A species says how it looks and when
 *  it has leaves, flowers and fruit; the drawing says how. Every part comes back as one geometry (position and normal) per colour group:
 *  { wood, snow, leaf, leaf2, bloom, fruit }, so the caller can merge them per material. */
const TAU = 2 * Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), within = (month, span) => !!span && month >= span[0] && month <= span[1];

// h = [newly planted, per year, full-grown] in metres, wide = width/height, leaf/fall = [colour, colour], bloom/fruit = [from month, to month, colour, radius]
const LIST = {
  blabar: { kind: "bush", h: [0.45, 0.15, 1.3], wide: 0.95, leaf: ["leaf_blue", "leaf"], fall: ["fall_red", "fall_orange"], bloom: [5, 6, "white", 0.016], fruit: [7, 9, "berry_blue", 0.018] },
  blabarstry: { kind: "bush", h: [0.6, 0.15, 1.6], wide: 0.95, stems: 8, leaf: ["leaf_light", "leaf"], fall: ["leaf_autumn", "leaf_light"], bloom: [5, 5, "cream", 0.014], fruit: [6, 7, "berry_blue", 0.02] },
  vinbar: { kind: "bush", h: [0.55, 0.12, 1.5], wide: 1.1, stems: 8, big: 1.25, ring: true, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], fruit: [7, 8, "rod", 0.02], cluster: 3 },
  krusbar: { kind: "bush", h: [0.55, 0.12, 1.3], wide: 1.15, stems: 8, ring: true, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "fall_orange"], fruit: [7, 8, "leaf_light", 0.022] },
  korsbarsbuske: { kind: "bush", h: [0.8, 0.2, 2], wide: 0.9, leaf: ["leaf_dark", "leaf"], fall: ["fall_orange", "leaf_autumn"], bloom: [5, 5, "white", 0.028], fruit: [7, 8, "rod", 0.022] },
  benved: { kind: "bush", h: [0.7, 0.2, 2.2], wide: 1.05, stems: 8, leaf: ["leaf", "leaf_dark"], fall: ["fall_red", "fall_pink"], early: true, fruit: [9, 10, "fall_pink", 0.02] },
  schersmin: { kind: "bush", h: [0.8, 0.25, 2.2], wide: 0.9, stems: 8, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [6, 7, "white", 0.032], rich: true },
  spirea: { kind: "bush", h: [0.6, 0.2, 1.6], wide: 1.2, stems: 9, leaf: ["leaf", "leaf_light"], fall: ["fall_orange", "leaf_autumn"], bloom: [5, 6, "white", 0.034], rich: true },
  snoboll: { kind: "bush", h: [0.9, 0.2, 2.8], wide: 0.95, big: 1.3, leaf: ["leaf", "leaf_dark"], fall: ["fall_red", "fall_orange"], bloom: [6, 6, "white", 0.06], rich: true },
  shrub: { kind: "bush", h: [0.7, 0.15, 2], wide: 1, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [6, 7, "white", 0.022] },
  frukttrad: { kind: "tree", h: [1.1, 0.3, 4], wide: 0.5, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [5, 6, "white", 0.028], fruit: [8, 10, "rod", 0.04] },
  prydnadsapel: { kind: "tree", h: [1.1, 0.3, 4], wide: 0.5, leaf: ["leaf_rod", "leaf_dark"], fall: ["fall_red", "leaf_rod"], bloom: [5, 6, "bloom_deep", 0.032], fruit: [9, 11, "fall_orange", 0.018], rich: true },
  lov: { kind: "tree", h: [1.4, 0.4, 7], wide: 0.55, leaf: ["leaf", "leaf_light"], fall: ["fall_orange", "leaf_autumn"] },
  barrtrad: { kind: "conifer", h: [0.6, 0.25, 9], wide: 0.45 },
  thuja: { kind: "column", h: [0.8, 0.2, 3], wide: 0.38 },
  hallon: { kind: "canes", h: [0.9, 0.2, 1.7], wide: 0.5, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], fruit: [7, 9, "rod", 0.022] },
  bjornbar: { kind: "canes", h: [0.9, 0.2, 1.8], wide: 0.9, arch: true, leaf: ["leaf_dark", "leaf"], fall: ["leaf_rod", "leaf_autumn"], fruit: [8, 9, "black", 0.024] },
  tuvror: { kind: "grass", h: [1.2, 0.15, 1.6], wide: 0.42, plume: true, blade: 0.5 },
  gras: { kind: "grass", h: [0.3, 0.05, 0.5], wide: 0.9, blade: 1 },
  funkia: { kind: "rosette", h: [0.3, 0.06, 0.6], wide: 1.5, n: 16, leaf: ["leaf", "cream"], fall: ["leaf_autumn", "cream"] },
  rabarber: { kind: "rosette", h: [0.45, 0.08, 0.8], wide: 1.5, n: 11, stalk: "rod", leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"] },
  perenn: { kind: "tuft", h: [0.35, 0.05, 0.7], wide: 0.9, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [6, 8, "white", 0.03] },
  // species the catalogue draws: here is how big they get, and a simple shape until that drawing is fetched
  juniper: { kind: "column", h: [0.6, 0.2, 2.5], wide: 0.2 },
  yew: { kind: "column", h: [0.6, 0.15, 2], wide: 0.6 },
  boxwood: { kind: "column", h: [0.3, 0.04, 0.5], wide: 1 },
  beechHedge: { kind: "bush", h: [0.7, 0.25, 1.8], wide: 1.1, leaf: ["leaf", "leaf_dark"], fall: ["fall_orange", "leaf_autumn"] },
  rhododendron: { kind: "bush", h: [0.5, 0.15, 1.4], wide: 1.07, big: 1.3, leaf: ["leaf_dark", "leaf"], bloom: [6, 6, "purple", 0.05] },
  rose: { kind: "bush", h: [0.5, 0.15, 1], wide: 0.9, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [6, 9, "bloom_deep", 0.04] },
  lavender: { kind: "bush", h: [0.3, 0.05, 0.45], wide: 1.1, leaf: ["leaf_blue", "leaf"], bloom: [7, 8, "purple", 0.02] },
  clematis: { kind: "climber", h: [1.2, 0.4, 2.5], wide: 0.36, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [7, 9, "purple", 0.05] },
  peony: { kind: "tuft", h: [0.5, 0.12, 0.85], wide: 0.94, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "fall_dark"], bloom: [6, 7, "pink", 0.06] },
  tulip: { kind: "tuft", h: [0.45, 0, 0.45], wide: 0.67, leaf: ["leaf_light", "leaf"], fall: ["leaf_autumn", "leaf_light"], bloom: [5, 5, "rod", 0.035] },
  daffodil: { kind: "tuft", h: [0.4, 0, 0.4], wide: 0.75, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [5, 5, "yellow", 0.035] },
  chives: { kind: "grass", h: [0.3, 0, 0.3], wide: 0.83, blade: 1, bloom: [6, 7, "purple", 0.022] },
  daylily: { kind: "tuft", h: [0.6, 0.08, 0.8], wide: 0.88, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [7, 8, "fall_orange", 0.045] },
  coneflower: { kind: "tuft", h: [0.6, 0.15, 1], wide: 0.5, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [7, 9, "pink", 0.04] },
  blackEyedSusan: { kind: "tuft", h: [0.5, 0.1, 0.75], wide: 0.67, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [8, 10, "yellow", 0.04] },
  strawberry: { kind: "tuft", h: [0.25, 0, 0.25], wide: 2.8, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], bloom: [5, 6, "white", 0.012] },
  tomato: { kind: "tuft", h: [1.7, 0, 1.7], wide: 0.35, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"], bloom: [7, 8, "yellow", 0.014] },
  squash: { kind: "rosette", h: [0.65, 0, 0.65], wide: 1.85, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"] },
  climber: { kind: "climber", h: [1, 0.35, 3], wide: 0.4, leaf: ["leaf", "leaf_dark"], fall: ["leaf_autumn", "leaf_light"] },
  humle: { kind: "climber", h: [1.8, 0.3, 4], wide: 0.25, leaf: ["leaf", "leaf_light"], fall: ["leaf_autumn", "leaf_light"], fruit: [8, 9, "cream", 0.024] },
};

/* Climbers that keep their leaves in winter: ivy, and what is called evergreen. The type goes before the name, for a honeysuckle can stand by the ivy, and Boston ivy is a vine that turns red and falls. */
const IVY = /murgrön|\bivy\b|\bhedera\b/, SHEDS = /kaprifol|honeysuckle|vildvin|rådhusvin|creeper|vindruv|vinrank|grape|blåregn|wisteria|hortensia|hydrangea|pipranka|trumpet|kiwi/;
/* Common names that the lists above do not tell apart: how big they get, and when they flower or bear fruit. The kind is still that of the type. */
const L1 = ["leaf", "leaf_dark"], L2 = ["leaf", "leaf_light"], GREEN = { fall: null, evergreen: true }, CALLED = {   // GREEN: it keeps its leaves in winter
  lov: [[/magnolia/, { h: [0.9, 0.3, 5], wide: 0.9, leaf: L1, bloom: [5, 5, "pink", 0.05] }],
    [/\boliv(?!e willow)/, { h: [1.2, 0.35, 6.1], wide: 0.75, leaf: ["leaf_blue", "leaf_light"], ...GREEN }], [/apelsin|orange|mandarin|clementin/, { h: [0.8, 0.25, 4], wide: 0.78, leaf: L1, bloom: [5, 6, "white", 0.025], fruit: [10, 12, "fall_orange", 0.04], ...GREEN }],
    [/citron|citrus|lemon|limeträd|grapefrukt|grapefruit/, { h: [0.8, 0.2, 3.2], wide: 0.97, leaf: L1, bloom: [5, 6, "white", 0.025], fruit: [10, 12, "yellow", 0.035], ...GREEN }], [/fikon|\bfig/, { h: [0.9, 0.3, 3.5], wide: 1, leaf: L1, fall: ["yellow", "leaf_autumn"] }],
    [/washingtonia|mexi(?:can fan palm|kansk solfjäderspalm)/, { kind: "palm", fan: true, h: [1, 0.8, 15], wide: 0.2, leaf: L2, ...GREEN }], [/kanari|canary|dadel|\bdate palm|kokos|coconut/, { kind: "palm", h: [1, 0.3, 12], wide: 0.62, leaf: L1, ...GREEN }], [/palm/, { kind: "palm", fan: true, h: [0.6, 0.15, 3], wide: 0.67, leaf: L1, ...GREEN }],
    [/mandel|almond/, { h: [1.2, 0.35, 6], wide: 1, bloom: [4, 4, "pink", 0.035] }], [/eukalyptus|eucalypt|dollar gum/, { h: [1.5, 0.7, 8], wide: 0.44, leaf: ["leaf_blue", "leaf_light"], ...GREEN }]],
  shrub: [[/magnolia/, { h: [0.9, 0.3, 5], wide: 0.9, leaf: L1, bloom: [5, 5, "pink", 0.05] }],
    [/oleander|nerium/, { h: [0.6, 0.25, 2.4], wide: 0.83, leaf: L1, bloom: [7, 9, "pink", 0.035], ...GREEN }], [/(?:kinesisk|chinese|tropical) hibis|rosa-sinensis|hawaiiros/, { h: [0.5, 0.2, 1.8], wide: 0.89, leaf: L1, bloom: [7, 9, "rod", 0.05], ...GREEN }],
    [/lampborst|bottle ?brush|callistemon/, { h: [0.6, 0.3, 3], wide: 1, bloom: [6, 7, "rod", 0.045], ...GREEN }], [/pomegranate|punica|granatäpp/, { h: [0.7, 0.3, 3.2], wide: 0.78, fall: ["yellow", "leaf_autumn"], bloom: [7, 8, "fall_orange", 0.03], fruit: [9, 10, "rod", 0.045] }],
    [/\blager(?:träd|buske|bär)?\b|\bbay\b|laurus nobilis/, { h: [0.6, 0.25, 3], wide: 0.83, leaf: ["leaf_dark", "leaf"], bloom: null, ...GREEN }]],
  thuja: [[/(?:äkta|italiensk|italian|mediterranean|tuscan) cypress|cupressus sempervirens/, { h: [1.2, 0.5, 9], wide: 0.13 }]],
  climber: [[/bougainvill/, { h: [0.8, 0.4, 3.2], wide: 0.62, bloom: [7, 9, "bloom_deep", 0.05], ...GREEN }], [/jasmin/, { h: [0.8, 0.4, 3], wide: 0.53, leaf: L2, bloom: [7, 9, "white", 0.022] }], [/vinrank|vindruv|vinstock|grape ?vine|^grapes?\b/, { h: [0.8, 0.5, 2], wide: 0.9, fall: ["yellow", "fall_red"], fruit: [9, 9, "berry_plum", 0.02] }], [/kaprifol|honeysuckle/, { h: [0.8, 0.5, 3], bloom: [6, 8, "cream", 0.03] }]],
  perenn: [
    [/\bagave|century plant/, { kind: "rosette", n: 20, h: [0.4, 0.15, 1.8], wide: 1.1, leaf: ["leaf_blue", "leaf"], bloom: null, ...GREEN }], [/agapanthus|afrikas blå lilj|african lil|lily of the nile/, { h: [0.6, 0.1, 1], wide: 0.6, bloom: [7, 8, "berry_blue", 0.06], ...GREEN }],
    [/lupin/, { h: [0.6, 0.2, 1.1], wide: 0.5, leaf: L2, bloom: [6, 7, "purple", 0.035] }], [/dahlia/, { h: [1, 0, 1], wide: 0.6, leaf: L1, bloom: [7, 9, "bloom_deep", 0.05] }], [/astilbe/, { h: [0.4, 0.1, 0.8], wide: 0.62, leaf: L1, bloom: [7, 8, "pink", 0.035] }],
    [/solros|sunflower/, { h: [2, 0, 2], wide: 0.25, leaf: L1, bloom: [8, 9, "yellow", 0.09] }], [/petunia/, { h: [0.3, 0, 0.3], wide: 1.33, bloom: [6, 9, "purple", 0.03] }], [/ringblom|calendula|pot marigold/, { h: [0.45, 0, 0.45], wide: 0.89, bloom: [7, 9, "fall_orange", 0.035] }],
    [/julros|christmas rose/, { h: [0.3, 0, 0.3], wide: 1.33, leaf: ["leaf_dark", "leaf"], bloom: [3, 4, "white", 0.03] }], [/(?<!höst)krokus|(?<!autumn )crocus/, { h: [0.12, 0, 0.12], wide: 2.5, bloom: [4, 4, "purple", 0.018] }], [/snödropp|snowdrop/, { h: [0.16, 0, 0.16], wide: 1.25, bloom: [3, 4, "white", 0.012] }],
    [/potatis|\bpotato/, { h: [0.55, 0, 0.55], wide: 0.82, leaf: L1, bloom: [7, 7, "white", 0.02] }], [/\bljung\b|heather|calluna/, { h: [0.2, 0.05, 0.35], wide: 1.29, leaf: ["leaf_dark", "leaf"], bloom: [8, 10, "purple", 0.016] }],
  ],
};
const keepsLeaves = (type, all) => /vintergrön|evergreen|\bhenryi\b/.test(all) || (IVY.test(all.replace(/boston ivy|grape ivy/g, "")) && !SHEDS.test(type));
/** How this plant looks: the species with what its name tells about colours and seasons. */
export function species(type, v = {}) {
  const base = LIST[type] || LIST.perenn, t = `${v.type || ""} ${v.nameLabel || ""}`.toLowerCase(), s = { ...base };
  const fruit = (c, r) => { s.fruit = [s.fruit[0], s.fruit[1], c || s.fruit[2], r || s.fruit[3]]; };
  if (type === "vinbar") { if (/svart|black/.test(t)) fruit("black"); else if (/vit|white/.test(t)) fruit("cream"); else if (/rosa|pink/.test(t)) fruit("pink"); }
  if (type === "krusbar" && /röd|red/.test(t)) fruit("rod");
  if (type === "hallon") { if (/yellow|gul/.test(t)) fruit("yellow"); if (/twotimer|autumn|höst/.test(t)) s.fruit = [7, 10, s.fruit[2], s.fruit[3]]; }
  if (type === "korsbarsbuske" && /choklad|choc|carmine|caramine/.test(t)) fruit("fall_dark");
  if (type === "frukttrad") {
    if (/päron|pear/.test(t)) fruit("leaf_light", 0.036);
    else if (/plommon|plum/.test(t)) { fruit("berry_plum", 0.026); s.leaf = ["leaf_dark", "leaf"]; }
    else if (/körsbär|cherry/.test(t)) s.fruit = [7, 8, "rod", 0.02];
    else if (/persik|aprikos|nektarin|peach|apricot|nectarine/.test(t)) fruit("fall_orange"); else if (/kvitten|quince/.test(t)) fruit("yellow");
  }
  if (type === "lov" && /rönn|rowan|mountain[ -]ash/.test(t)) { s.bloom = [6, 6, "cream", 0.05]; s.fruit = [8, 10, "fall_orange", 0.04]; s.fall = ["fall_red", "fall_orange"]; }
  if (type === "barrtrad" && /tall(?:en)?\b(?! (?:\w+ )?(?:spruce|fir)\b)|pine/.test(t)) s.bare = 0.4;
  const own = (CALLED[type] || []).find(([name]) => name.test((v.type || v.nameLabel || "").toLowerCase())); if (own && !(type === "climber" && IVY.test((v.type || "").toLowerCase()))) Object.assign(s, own[1]);
  if (type === "climber" && keepsLeaves((v.type || "").toLowerCase(), t)) { s.evergreen = true; s.fall = null; }
  return s;
}
/** True when nothing of the plant, or only its dry stalks, stands above the ground in winter. */
export const dies = (type, v) => /rosette|tuft/.test((LIST[type] || LIST.perenn).kind) && !/hortensia|syren/.test(type) && !(v && species(type, v).evergreen);
export const heightOf = (s, age) => Math.min(s.h[2], s.h[0] + s.h[1] * age);
/** Which colour every part has this month. */
export function shades(s, month, snow) {
  const f = s.fall && (month === 10 || (s.early && month === 9)) ? s.fall : s.leaf || ["conifer", "conifer_dark"], dry = month >= 11 || month <= 4;
  return { wood: s.stalk && !dry ? s.stalk : s.kind === "tree" ? "trunk" : /canes|climber|rosette|tuft|palm/.test(s.kind) ? "cane" : s.kind === "grass" ? "plume" : "bark",
    snow: snow ? "snow" : "", leaf: s.kind === "grass" ? (dry ? "grass_winter" : "grass") : f[0], leaf2: s.kind === "grass" ? (dry ? "plume" : "leaf_light") : f[1],
    bloom: s.bloom?.[2], fruit: s.fruit?.[2] };
}

/** Small tools for building parts from triangles. */
export function shaper(THREE, rnd, names) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), out = Object.fromEntries(names.map((n) => [n, []]));
  const tri = (to, a, b, c) => to.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const limb = (to, a, b, ra, rb, n = 4) => {   // a tapered piece, open at both ends
    const d = b.clone().sub(a).normalize(), u = V(d.y, -d.x, 0.01).normalize(), q = d.clone().cross(u);
    const at = (p, r, i) => p.clone().addScaledVector(u, Math.cos(i / n * TAU) * r).addScaledVector(q, Math.sin(i / n * TAU) * r);
    for (let i = 0; i < n; i++) { const a0 = at(a, ra, i), a1 = at(a, ra, i + 1), b0 = at(b, rb, i), b1 = at(b, rb, i + 1); tri(to, a0, a1, b0); tri(to, a1, b1, b0); }
  };
  const blob = (pick, c, rx, ry, detail = 0, bump = 0, taper = 0) => {   // a sphere of small uneven faces
    const p = (detail < 0 ? new THREE.OctahedronGeometry(1, 0) : new THREE.IcosahedronGeometry(1, detail)).attributes.position, seen = new Map(), v = [];
    for (let i = 0; i < p.count; i++) {
      const k = [p.getX(i), p.getY(i), p.getZ(i)].map((x) => x.toFixed(3)).join();
      if (!seen.has(k)) { const f = bump ? 1 + bump * (rnd() - 0.5) : 1, y = p.getY(i), t = 1 - taper * (y + 1) / 2; seen.set(k, V(c.x + p.getX(i) * rx * f * t, c.y + y * ry * f, c.z + p.getZ(i) * rx * f * t)); }
      v.push(seen.get(k));
    }
    for (let i = 0; i < v.length; i += 3) tri(pick(), v[i], v[i + 1], v[i + 2]);
  };
  const leaf = (to, p, a, L, dy = -0.15, broad = 0.34, fold = 0.16) => {   // folded along the middle
    const o = V(Math.cos(a), 0, Math.sin(a)), at = (x, z, y) => p.clone().addScaledVector(o, L * x).add(V(-o.z * L * z, L * y, o.x * L * z));
    const tip = at(1, 0, dy), l = at(0.45, broad, fold), r = at(0.45, -broad, fold); tri(to, p, l, tip); tri(to, p, tip, r);
  };
  const strip = (to, a, b, w, lift) => {   // snow lying on a branch
    const d = b.clone().sub(a), flat = Math.hypot(d.x, d.z) / (d.length() || 1); if (flat < 0.35) return;
    const s = V(-d.z, 0, d.x).normalize().multiplyScalar(w * flat), up = V(0, lift, 0), a0 = a.clone().add(up), b0 = b.clone().add(up);
    const [a1, a2, b1, b2] = [a0.clone().add(s), a0.clone().sub(s), b0.clone().add(s), b0.clone().sub(s)]; tri(to, a1, b1, a2); tri(to, b1, b2, a2);
  };
  const done = () => Object.fromEntries(Object.entries(out).filter(([, p]) => p.length).map(([k, p]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return [k, g];
  }));
  return { V, out, tri, limb, blob, leaf, strip, done };
}

/** Draws the plant: s = species(), h and w in metres (w = 0: from the species). */
export function plantShape(THREE, { rnd, s, h, w = 0, month }) {
  const { V, out, tri, limb, blob, leaf, strip, done } = shaper(THREE, rnd, ["wood", "snow", "leaf", "leaf2", "bloom", "fruit"]);
  const cold = month >= 11 || month <= 4, green = !cold || !!s.evergreen, R = (w || h * s.wide) / 2, pick = () => (rnd() < 0.58 ? out.leaf : out.leaf2), ray = (a, d, y) => V(Math.cos(a) * d, y, Math.sin(a) * d);
  const bloom = within(month, s.bloom) && s.bloom, fruit = within(month, s.fruit) && s.fruit;
  const spots = [];   // where leaves, flowers and fruit sit
  const dress = (L) => {
    if (green) for (const p of spots) for (let i = 0; i < 5; i++) leaf(pick(), p, i * 2.4 + rnd(), L * (0.8 + 0.4 * rnd()), -0.35 + 0.5 * rnd());
    const every = (list, share) => list.filter(() => rnd() < share), g = clamp(h, 0.7, 2.5) ** 0.5;
    if (bloom) for (const p of every(spots, s.rich ? 0.75 : 0.45)) blob(() => out.bloom, p.clone().add(V(0, bloom[3] * g * 0.7, 0)), bloom[3] * g, bloom[3] * g * 0.8, bloom[3] < 0.03 ? -1 : 0, 0.3);
    if (fruit) for (const p of every(spots, s.rich ? 0.6 : 0.4)) for (let i = 0; i < (s.cluster || 1); i++) blob(() => out.fruit, p.clone().add(V((rnd() - 0.5) * L, -fruit[3] * g * (1.3 + 1.5 * i), (rnd() - 0.5) * L)), fruit[3] * g * (1 - 0.15 * i), fruit[3] * g * (1 - 0.15 * i), s.kind === "tree" && !s.rich ? 0 : -1);
  };
  const twig = (a, b, t) => { limb(out.wood, a, b, t, t * 0.55, 3); if (cold) strip(out.snow, a, b, t * 1.2 + 0.003 * h, t); };

  if (s.kind === "bush") {
    const n = s.stems || 7, L = clamp(h * 0.12 * (s.big || 1), 0.045, 0.16), r = Math.max(0.04, R - (green ? L * 0.8 : 0)), top = h - (green ? L * 0.15 : 0), t = 0.004 + 0.0045 * h;
    const inside = (p) => { const d = Math.hypot(p.x, p.z); if (d > r) { p.x *= r / d; p.z *= r / d; } p.y = Math.min(p.y, top); return p; };
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + 0.5 * rnd(), f = Math.sqrt((i + 0.4) / n), y = top * (i ? 1 - 0.3 * f * f - 0.1 * rnd() : 1), foot = ray(a, r * 0.18 * f, 0), mid = ray(a + 0.15, r * 0.6 * f, y * 0.5), tip = ray(a, r * 0.92 * f, y);
      limb(out.wood, foot, mid, t, t * 0.75); limb(out.wood, mid, tip, t * 0.75, t * 0.35, 3); spots.push(tip);
      for (const [k, side] of [[0.3, 1], [0.5, -1], [0.68, 1], [0.84, -1]]) {
        const p = k < 0.5 ? foot.clone().lerp(mid, k * 2) : mid.clone().lerp(tip, k * 2 - 1), b = a + side * (0.6 + 0.9 * rnd()), l = (0.5 - 0.25 * k) * Math.max(r, h * 0.35);
        const e = inside(p.clone().add(V(Math.cos(b) * l, h * (0.09 + 0.1 * rnd()), Math.sin(b) * l))); twig(p, e, t * 0.45); spots.push(e); if (green) spots.push(p.clone().lerp(e, 0.5));
      }
    }
    dress(L);
  } else if (s.kind === "tree") {
    const t = 0.01 + 0.0095 * h, n = Math.round(clamp(5 + 1.6 * h, 6, 16)), low = h * (h < 2.2 ? 0.52 : 0.35), L = clamp(h * 0.075, 0.07, 0.24), top = h - (green ? L * 0.15 : 0), r = Math.max(0.05, R - (green ? L * 0.7 : 0));
    limb(out.wood, V(0, 0, 0), V(0, low, 0), t, t * 0.75, 6); limb(out.wood, V(0, low, 0), V(0.01, top, 0), t * 0.75, t * 0.2, 5); spots.push(V(0.01, top, 0));
    for (let i = 0; i < n; i++) {
      const u = i / n, a = i * 2.4 + rnd(), y = low + (top - low) * u * 0.8, d = r * (1 - 0.6 * u), p = V(0, y, 0), bend = ray(a, d * 0.7, y + h * 0.05), tip = ray(a, d, Math.min(top * 0.98, y + h * (0.15 + 0.06 * rnd())));
      twig(p, bend, t * 0.42); twig(bend, tip, t * 0.28); spots.push(tip, bend); if (green) spots.push(p.clone().lerp(bend, 0.55), bend.clone().lerp(tip, 0.5));
      if (h > 1.6) { const b = a + (i % 2 ? 0.8 : -0.8), e = bend.clone().add(V(Math.cos(b) * d * 0.28, h * 0.06, Math.sin(b) * d * 0.28)); twig(bend, e, t * 0.2); spots.push(e); }
    }
    dress(L);
  } else if (s.kind === "conifer" || s.kind === "column") {
    const column = s.kind === "column", from = column ? 0.02 : (s.bare || 0.08), n = column ? 1 : Math.round(clamp(3 + h * 0.8, 4, 9)), t = 0.012 + 0.012 * h;
    if (!column) limb(out.wood, V(0, 0, 0), V(0, h * 0.8, 0), t, t * 0.4, 6);
    if (column) { blob(() => out.leaf, V(0, h * 0.5, 0), R * 1.25, h * 0.5, 2, 0.16, 0.6); for (let i = 0; i < 14; i++) { const u = 0.35 + 0.6 * rnd(), a = rnd() * TAU, d = R * 0.95 * (1 - u * 0.75); leaf(out.snow, ray(a, d * 0.8, h * u), a, R * 0.45, -0.2, 0.5, 0); } }
    else for (let i = 0; i < n; i++) {
      const u = i / n, y0 = h * (from + (1 - from) * u), y1 = Math.min(h, y0 + h * (1 - from) * 1.75 / n), r = R * (1 - u) * (s.bare ? 0.75 + 0.4 * rnd() : 1), k = 9, peak = V(0, i === n - 1 ? h : y1, 0), rim = [];
      for (let j = 0; j < k * 2; j++) rim.push(ray(j / (k * 2) * TAU + i, r * (j % 2 ? 0.72 : 0.92 + 0.08 * rnd()), y0 + (j % 2 ? h * 0.02 : 0)));
      for (let j = 0; j < rim.length; j++) { const a = rim[j], b = rim[(j + 1) % rim.length]; tri(j % 4 < 2 ? out.leaf : out.leaf2, a, peak, b); tri(out.leaf2, a, b, V(0, y0 + h * 0.03, 0)); if (j % 2 === 0) { const lift = V(0, 0.012 + 0.002 * h, 0); tri(out.snow, a.clone().add(lift), a.clone().lerp(peak, 0.6).add(lift), b.clone().lerp(peak, 0.25).add(lift)); } }
    }
  } else if (s.kind === "canes") {
    const n = 8, L = clamp(h * 0.1, 0.06, 0.14), r = Math.max(0.05, R - (green ? L * 0.7 : 0)), t = 0.0055;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rnd(), y = h * (i ? 0.72 + 0.26 * rnd() : 1), p = [ray(a, r * 0.35 * Math.sqrt(i / n), 0), ray(a, r * 0.5, y * (s.arch ? 0.7 : 0.6)), ray(a, r * (0.75 + 0.25 * rnd()), s.arch && i ? y * 0.8 : y)];
      if (s.arch) p[1].y = Math.min(h, y); limb(out.wood, p[0], p[1], t, t * 0.85, 4); twig(p[1], p[2], t * 0.85);
      for (const u of [0.35, 0.5, 0.65, 0.8, 0.93]) spots.push(u < 0.6 ? p[0].clone().lerp(p[1], u / 0.6) : p[1].clone().lerp(p[2], (u - 0.6) / 0.4));
    }
    dress(L);
  } else if (s.kind === "grass") {
    const dry = !green, B = h * s.blade;
    for (let i = 0; i < 34; i++) {
      const a = i * 2.4, f = Math.sqrt((i + 0.5) / 34), b = B * (0.75 + 0.25 * rnd()), foot = ray(a, R * 0.25 * f, 0), mid = ray(a, R * (0.25 + 0.4 * f), b * 0.7), tip = ray(a, R * (0.35 + 0.65 * f), b * (dry ? 0.75 : 0.95 - 0.25 * f)), s2 = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.005 + 0.004 * h), to = pick();
      tri(to, foot.clone().add(s2), mid.clone().add(s2), foot.clone().sub(s2)); tri(to, mid.clone().add(s2), mid.clone().sub(s2), foot.clone().sub(s2)); tri(to, mid.clone().add(s2), tip, mid.clone().sub(s2));
      if (bloom && i % 3 === 0) blob(() => out.bloom, tip, bloom[3], bloom[3]);
    }
    if (s.plume && (month >= 7 || month <= 4)) for (let i = 0; i < 13; i++) {
      const a = i * 2.4 + rnd(), f = Math.sqrt(i / 13), y = h * (i ? 0.86 + 0.12 * rnd() : 1), foot = ray(a, R * 0.2 * f, 0), e = ray(a, R * 0.6 * f, y - 0.1 * h); limb(out.wood, foot, e, 0.004, 0.003, 3); blob(() => out.wood, ray(a, R * 0.62 * f, y - 0.09 * h), 0.02, 0.09 * h, 0, 0.2);
    }
  } else if (s.kind === "rosette" || s.kind === "tuft") {
    const tuft = s.kind === "tuft", n = s.n || 12;
    if (!green) for (let i = 0; i < 6; i++) { const a = i * 2.4 + rnd(); if (tuft || s.stalk) limb(out.wood, ray(a, R * 0.1, 0), ray(a, R * 0.3, h * (0.25 + 0.2 * rnd())), 0.004, 0.002, 3); else leaf(out.wood, ray(a, R * 0.1, 0.015), a, R * 0.55, 0.01, 0.2, 0.04); }
    else for (let i = 0; i < n; i++) {
      const a = i * 2.4 + 0.3 * rnd(), f = Math.sqrt((i + 0.5) / n), y = h * (tuft ? 0.95 - 0.35 * f * rnd() : 0.95 - 0.5 * f), p = ray(a, R * (tuft ? 0.75 : 0.42) * f, y); limb(out.wood, ray(a, R * 0.08, 0), p, tuft ? 0.004 : 0.007, 0.003, 3);
      if (tuft) { for (const u of [0.35, 0.6, 0.85]) for (const b of [0, 3]) leaf(pick(), p.clone().multiplyScalar(u), a + b + rnd(), R * 0.4, 0.1, 0.24); if (bloom && i % 3 !== 2) blob(() => out.bloom, p, bloom[3], bloom[3] * 0.8, 1, 0.25); }
      else { const L = R * 0.6; leaf(out.leaf2, p.clone().add(V(0, -0.004, 0)), a, L * 1.04, -0.3, 0.42, 0.1); leaf(out.leaf, p.clone().add(V(0, 0.004, 0)), a, L * 0.9, -0.24, 0.3, 0.1); }
    }
  } else if (s.kind === "palm") {   // a bare trunk and a round crown: feathers, or fans on stalks
    const top = Math.max(0.3 * h, h - 0.85 * R), t = Math.min(0.1 * R, 0.05 * h), n = 22; limb(out.wood, V(0, 0, 0), V(0, top, 0), t * 1.2, t, 8);
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, up = 1.4 - 1.75 * i / (n - 1), at = (d, y) => ray(a, Math.cos(up) * d * R, top + Math.sin(up) * d * R - y * R), to = i % 3 ? out.leaf : out.leaf2, mid = at(0.52, 0);
      if (s.fan) { limb(out.wood, ray(a, 0, top), mid, 0.018 * R, 0.012 * R, 3); for (let j = -3; j <= 3; j++) leaf(to, mid, a + j * 0.42, R * 0.46, Math.sin(up) * 0.7 - 0.25, 0.22, 0.06); }
      else { const line = [ray(a, 0, top), mid, at(0.98, 0.3)], s2 = V(-Math.sin(a), 0, Math.cos(a)); for (let j = 0; j < 14; j++) { const u = 0.12 + 0.86 * j / 13, p = u < 0.52 ? line[0].clone().lerp(line[1], u / 0.52) : line[1].clone().lerp(line[2], (u - 0.52) / 0.48), L = 0.24 * R * Math.sin(Math.PI * (0.15 + 0.75 * u)); for (const d of [1, -1]) tri(to, p, p.clone().add(ray(a, 0.07 * R, 0)), p.clone().addScaledVector(s2, d * L).add(ray(a, 0.6 * L, 0.05 * L))); } }
      if (cold && i % 4 === 1 && up > 0.2) blob(() => out.snow, mid.clone().add(V(0, 0.04 * R, 0)), 0.13 * R, 0.03 * R, -1, 0.3);
    }
  } else if (s.kind === "climber") {
    const L = clamp(h * 0.06, 0.08, 0.16), r = Math.max(0.03, R - (green ? L : 0));
    for (let i = 0; i < 4; i++) { let p = ray(i * 1.57, r * 0.8, 0); for (let j = 1; j <= 9; j++) { const q = ray(i * 1.57 + j * 0.9, r * (0.5 + 0.3 * rnd()), h * j / 9 * (1 - 0.06 * i)); twig(p, q, 0.005); p = q; spots.push(q); } }
    dress(L);
    if (cold && s.evergreen) for (const p of spots) if (rnd() < 0.5) blob(() => out.snow, p.clone().add(V(0, L * 0.3, 0)), L * 0.6, L * 0.17, -1, 0.3);   // on the leaves, which hide the twigs
  }
  return done();
}
