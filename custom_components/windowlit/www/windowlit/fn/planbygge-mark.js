// Tomten i ett ritat hus (DESIGN-HUSBYGGE-P1 2.4): tomtgräns, markytor, däck, staket/häck/mur, ljusslinga, träd och höjder
// → samma format som hus.json. Lat-laddad: bara planer med utomhusdelar hämtar filen. Plan i meter, objekt i cm.
import { normBeds, bedPlacement } from "./rabattdata.js";
import { planMode, triangles, inside, drawerY, buildHouse, normPlan } from "./planbygge.js";

const SORTER = ["grass", "gravel", "tiles", "asphalt", "flowerbed", "sand", "pool", "water"];
const LINES = ["fence", "hedge", "masonry", "privacyScreen", "lightString"];
const SPECIES_LIST = { pine: "Tall", spruce: "Gran", birch: "Björk", rowan: "Rönn", maple: "Lönn", young: "Ungt träd", thuja: "Tuja", shrub: "Buske" };
// ritordning: varje sort ett steg (1 cm) upp, så att överlapp inte flimrar
const LAYER = { asphalt: 0, gravel: 1, sand: 2, grass: 3, tiles: 4, flowerbed: 5, pool: 6, water: 6 };
export const MATERIAL = {
  grass: { c: "#6f9a4a" }, gravel: { c: "#b8ad98" }, tiles: { c: "#a9a39a" }, asphalt: { c: "#55585c" }, flowerbed: { c: "#5b4334" },
  sand: { c: "#d9c9a0" }, water: { c: "#4f8fb8" }, wood: { c: "#9a7350" }, hedge: { c: "#3f6a3a" }, masonry: { c: "#9c9690" },
};
const SNOW = "#e6eefa";

const number = (v, min, max, std) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? std : Math.min(max, Math.max(min, n)); };
const point = (q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 200 && Math.abs(q[1]) <= 200;
const line = (p, min) => { const u = Array.isArray(p) ? p.filter(point).slice(0, 64).map((q) => [q[0], q[1]]) : []; return u.length >= min ? u : null; };
const itemList = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const nameId = (x, i, p) => (typeof x.id === "string" && /^[A-Za-z0-9-]{1,30}$/.test(x.id) ? x.id : p + (i + 1));
const ent = (v, domain) => (typeof v === "string" && new RegExp(`^${domain}\\.[a-z0-9_]{1,80}$`).test(v) ? v : undefined);

// utomhusdelarna ur en sparad plan → bara giltiga värden
export function normOutdoor(plan) {
  const u = { plot: null, mark: [], deck: [], lines: [], tree: [], height: [], beds: [] };
  const t = plan.plot && line(plan.plot.p, 3);
  if (t) u.plot = t;
  itemList(plan.mark).forEach((m, i) => {
    const p = line(m.p, 3);
    if (p && SORTER.includes(m.sort)) u.mark.push({ id: nameId(m, i, "m"), sort: m.sort, p, depth: number(m.depth, 0.3, 3, 1.4) });
  });
  itemList(plan.deck).forEach((m, i) => {
    const p = line(m.p, 3); if (!p) return;
    const tr = m.stairs && typeof m.stairs === "object" ? { edge: Math.round(number(m.stairs.edge, 0, p.length - 1, 0)), pos: number(m.stairs.pos, 0, 200, 0.5), width: number(m.stairs.width, 0.5, 6, 1.2) } : null;
    u.deck.push({ id: nameId(m, i, "d"), p, h: number(m.h, 0, 3, 0.3), railing: m.railing === "none" || m.railing === "alla" ? m.railing : "auto", stairs: tr });
  });
  itemList(plan.lines).forEach((m, i) => {
    const p = line(m.p, 2);
    if (p && LINES.includes(m.sort)) u.lines.push({ id: nameId(m, i, "l"), sort: m.sort, p, h: number(m.h, 0.2, 3, m.sort === "privacyScreen" ? 1.8 : 1.1), ent: ent(m.ent, "light") });
  });
  itemList(plan.tree).forEach((m) => {
    if (!point([m.x, m.z]) || !SPECIES_LIST[m.species]) return;
    const nameLabel = String(m.nameLabel || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
    u.tree.push({ species: m.species, x: m.x, z: m.z, h: number(m.h, 0.5, 30, m.species === "shrub" ? 1.2 : 5), r: number(m.r, 0.2, 10, 0), nameLabel, ent: ent(m.ent, "sensor"),
      lamps: list2(m.lamps) });
  });
  u.height = itemList(plan.height).filter((h) => point([h.x, h.z])).map((h) => ({ x: h.x, z: h.z, h: number(h.h, -10, 10, 0) }));
  u.beds = normBeds(plan.beds);
  for (const b of u.beds) u.mark.push({ id: `bed_${b.id}`, sort: "flowerbed", p: b.p, depth: 1.4 });   // rabattens mark (bara i 3D, inte i planen)
  return u;
}
const list2 = (v) => (Array.isArray(v) ? v.map((x) => ent(x, "light")).filter(Boolean).slice(0, 8) : []);

// markens höjd (m, relativt huset) i en punkt: punkterna vägda med avstånd, huset (mitten) räknas som en punkt på 0
export function heightAt(points, x, z, house) {
  if (!points.length) return 0;
  if (house && x >= house[0] - 1 && x <= house[2] + 1 && z >= house[1] - 1 && z <= house[3] + 1) return 0;
  const alla = house ? [...points, ...[[house[0], house[1]], [house[2], house[1]], [house[2], house[3]], [house[0], house[3]]].map((q) => ({ x: q[0], z: q[1], h: 0 }))] : points;
  let s = 0, v = 0;
  for (const p of alla) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < 0.01) return p.h;
    s += p.h / d; v += 1 / d;
  }
  return s / v;
}

// polygonens trianglar, delade tills ingen kant är längre än `max` (så att ytan kan följa höjderna)
function network(pp, max) {
  const p = pp.map((q) => q.slice()), t = triangles(pp), out = [], middle = new Map();
  if (!max) return { p, i: t };
  const between = (a, b) => { const k = a < b ? a + "_" + b : b + "_" + a; if (!middle.has(k)) { middle.set(k, p.length); p.push([(p[a][0] + p[b][0]) / 2, (p[a][1] + p[b][1]) / 2]); } return middle.get(k); };
  const d2 = (a, b) => (p[a][0] - p[b][0]) ** 2 + (p[a][1] - p[b][1]) ** 2;
  const ko = []; for (let i = 0; i < t.length; i += 3) ko.push([t[i], t[i + 1], t[i + 2]]);
  while (ko.length) {
    const [a, b, c] = ko.pop(), k = [[d2(a, b), a, b, c], [d2(b, c), b, c, a], [d2(c, a), c, a, b]].sort((x, y) => y[0] - x[0])[0];
    if (k[0] <= max * max || p.length > 6000) { out.push(a, b, c); continue; }
    const m = between(k[1], k[2]); ko.push([k[1], m, k[3]], [m, k[2], k[3]]);
  }
  return { p, i: out };
}

// d = huset ur byggHus, plan = normPlan-planen. Lägger till i d och returnerar d.
export function buildGround(d, plan) {
  const u = normOutdoor(plan), { bx, m } = planMode(plan);
  const house = [...m([bx[0], bx[1]]), ...m([bx[2], bx[3]])], mark = d.mark.level;
  const points = u.height.map((h) => { const [x, z] = m([h.x, h.z]); return { x, z, h: h.h }; });
  const H = (x, z) => heightAt(points, x, z, house), max = points.length ? 2 : 0;
  const cm = (v) => Math.round(v * 100);
  const newItem = (n, mat, part, snow) => { d.object.push({ n, d: part.map((q) => ({ m: mat, ...q })) }); if (snow) d.snow[n] = SNOW; };
  // yta som följer marken: ovansidan `over` m över marken, kanterna ner till `under`
  const surface = (pp, over, under) => {
    const { p, i } = network(pp, max), n = p.length, pos = [], idx = i.slice();
    for (const [x, z] of p) pos.push(cm(x), cm(mark + over + H(x, z)), cm(z));
    for (const [x, z] of pp) pos.push(cm(x), cm(mark + over + H(x, z)), cm(z));
    for (const [x, z] of pp) pos.push(cm(x), cm(mark + under + H(x, z)), cm(z));
    const k0 = n, b0 = n + pp.length;
    for (let k = 0; k < pp.length; k++) { const k2 = (k + 1) % pp.length; idx.push(k0 + k, k0 + k2, b0 + k2, k0 + k, b0 + k2, b0 + k); }
    return { p: pos, i: idx };
  };
  // låda längs a→b (bredd w) mellan y0 och y1 över marken vid lådans mitt
  const bit = (a, b, w, y0, y1) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ex = -dz / L * w / 2, ez = dx / L * w / 2, g = mark + H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    return drawerY([[a[0] + ex, a[1] + ez], [a[0] - ex, a[1] - ez], [b[0] - ex, b[1] - ez], [b[0] + ex, b[1] + ez]].map((q) => q.map(cm)), cm(g + y0), cm(g + y1));
  };
  const along = (a, b, s) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]; };
  const parts = (a, b, step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)); return Array.from({ length: n }, (_, i) => [along(a, b, i * L / n), along(a, b, (i + 1) * L / n)]); };
  const post = (q, y0, y1, w = 0.1) => bit([q[0] - w / 2, q[1]], [q[0] + w / 2, q[1]], w, y0, y1);
  // stolpar var 2 m + ribbor på de angivna höjderna
  const theRow = (a, b, y0, peak, slats, thick) => {
    const out = [];
    for (const [p, q] of parts(a, b, 2)) { out.push(post(p, y0, y0 + peak)); for (const y of slats) out.push(bit(p, q, thick, y0 + y - 0.05, y0 + y + 0.05)); }
    out.push(post(b, y0, y0 + peak));
    return out;
  };

  if (u.plot) d.plotBoundary = u.plot.map((q) => m(q).map((v) => Math.round(v * 100) / 100));
  if (u.plot || points.length) {   // marken: tomtens ram (byggHus har redan räknat den), följer höjderna
    const [x0, z0, x1, z1] = d.mark.plot, old = d.object.findIndex((o) => o.n === "ground_plot");
    if (old >= 0) d.object.splice(old, 1);
    newItem("ground_plot", "mark", [surface([[x0, z0], [x0, z1], [x1, z1], [x1, z0]], -0, -0.02)], true);
  }
  for (const y of u.mark) {
    const pp = y.p.map(m), over = 0.01 * (LAYER[y.sort] + 1), pool = y.sort === "pool", n = `mark_${y.sort}_${y.id}`;
    const water = pool || y.sort === "water";
    newItem(n, water ? "water" : y.sort, [surface(pp, over, over - 0.02)], !water);
    if (pool) newItem(`mark_kant_${y.id}`, "tiles", pp.map((q, k) => bit(q, pp[(k + 1) % pp.length], 0.3, 0, over + 0.08)), true);
  }

  const againstWall = (q) => plan.wallList.some((w) => {
    const a = m(w.a), b = m(w.b), dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dz) <= w.t / 2 + 0.15;
  });
  for (const y of u.deck) {
    const pp = y.p.map(m), h = Math.max(0.05, y.h), mx = pp.reduce((s, q) => s + q[0], 0) / pp.length, mz = pp.reduce((s, q) => s + q[1], 0) / pp.length;
    const g = mark + H(mx, mz), planks = network(pp, 0), n = pp.length, pos = [];
    for (const y1 of [g + h, g + Math.max(0, h - 0.15)]) for (const [x, z] of planks.p) pos.push(cm(x), cm(y1), cm(z));
    const idx = [...planks.i, ...planks.i.map((k) => k + n)];
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; idx.push(k, k2, n + k2, k, n + k2, n + k); }
    newItem(`dack_${y.id}`, "wood", [{ p: pos, i: idx }], true);
    const tr = y.stairs && h > 0.2 ? y.stairs : null, railings = [];
    pp.forEach((a, k) => {
      const b = pp[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (y.railing === "none" || (y.railing === "auto" && (h <= 0.5 || againstWall([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])))) return;
      // öppning i räcket mitt för trappan
      const pieces = tr && tr.edge === k ? [[0, Math.min(tr.pos, L)], [Math.min(tr.pos + tr.width, L), L]] : [[0, L]];
      for (const [s0, s1] of pieces) if (s1 - s0 > 0.1) railings.push(...theRow(along(a, b, s0), along(a, b, s1), h, 0.95, [0.5, 0.95], 0.05));
    });
    if (railings.length) newItem(`racke_${y.id}`, "wood", railings);
    if (tr) {
      const a = pp[tr.edge], b = pp[(tr.edge + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s0 = Math.min(tr.pos, Math.max(0, L - tr.width)), width = Math.min(tr.width, L), p0 = along(a, b, s0), p1 = along(a, b, s0 + width);
      let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      if (inside([(p0[0] + p1[0]) / 2 + nx * 0.1, (p0[1] + p1[1]) / 2 + nz * 0.1], pp)) { nx = -nx; nz = -nz; }   // stegen går ut från däcket
      const step = Math.max(1, Math.ceil(h / 0.18) - 1), up = h / (step + 1), out = (q, s) => [q[0] + nx * s, q[1] + nz * s];
      newItem(`trappa_${y.id}`, "wood", Array.from({ length: step }, (_, i) => bit(out(p0, 0.14 + i * 0.28), out(p1, 0.14 + i * 0.28), 0.28, 0, h - (i + 1) * up)), true);
    }
  }

  for (const l of u.lines) {
    const pp = l.p.map(m), seg = pp.slice(1).map((b, k) => [pp[k], b]);
    if (l.sort === "lightString") {   // osynlig linje: bara ljuspunkterna (fn/slinga.js, slingform.js)
      if (!l.ent) continue;
      const p = [];
      for (const [a, b] of seg) for (const [q] of parts(a, b, 0.3)) p.push([q[0], mark + H(q[0], q[1]) + l.h, q[1]]);
      const b = pp[pp.length - 1]; p.push([b[0], mark + H(b[0], b[1]) + l.h, b[1]]);
      d.outdoorLamps.push({ ent: [l.ent], style: "lightString", p: p.map((q) => q.map((v) => Math.round(v * 100) / 100)) });
    } else if (l.sort === "fence") newItem(`staket_${l.id}`, "wood", seg.flatMap(([a, b]) => theRow(a, b, 0, l.h, [l.h * 0.25, l.h * 0.6, l.h - 0.07], 0.04)));
    else {
      const [nameLabel, mat, w] = l.sort === "hedge" ? ["hedge", "hedge", 0.6] : l.sort === "masonry" ? ["masonry", "masonry", 0.25] : ["protection", "wood", 0.08];
      newItem(`${nameLabel}_${l.id}`, mat, seg.flatMap(([a, b]) => parts(a, b, points.length ? 2 : 1000).map(([p, q]) => bit(p, q, w, 0, l.h))), l.sort !== "privacyScreen");
    }
  }

  u.tree.forEach((t, i) => {
    const [x, z] = m([t.x, t.z]).map((v) => Math.round(v * 100) / 100), shrub = t.species === "shrub";
    d.tree.push({ n: i + 1, nameLabel: t.nameLabel || SPECIES_LIST[t.species], type: t.species === "spruce" || t.species === "pine" ? t.species : "lov", species: shrub ? "young" : t.species, height: t.h, x, z,
      y: Math.round(H(x, z) * 100) / 100, ...(t.r ? { r: t.r } : {}), ...(t.ent ? { plantItem: t.ent } : {}), lamps: t.lamps });
  });
  d.beds = u.beds.map((b) => ({ id: b.id, nameLabel: b.nameLabel, plants: bedPlacement(b).map((q) => { const [x, z] = m([q.x, q.z]).map((v) => Math.round(v * 100) / 100); return { id: q.id, v: q.v, x, z, y: Math.round((mark + H(x, z)) * 100) / 100 }; }) }));   // HB-3: växterna ritas av fn/vaxtstatik.js (vaxt3d.js)
  Object.assign(d.material, MATERIAL);
  return d;
}

// HB-G1-F3: sg_zigbee_pos ligger i procent av tomtens ram. Ändras ramen räknas lägena om så att givarna står kvar i rummen.
// Ram = [x0, z0, x1, z1] i planens meter (oberoende av var huset hamnar i 3D).
export function frameIPlan(plan) {
  const { dx, dz } = planMode(normPlan(plan)), t = buildHouse(plan).mark.plot;
  return [t[0] - dx, t[1] - dz, t[2] - dx, t[3] - dz];
}
export function zbRecalc(pos, before, after) {
  if (before.every((v, i) => Math.abs(v - after[i]) < 0.01)) return 0;
  let n = 0;
  const fresh = (p, i) => Math.round(Math.min(99, Math.max(1, (before[i] + p / 100 * (before[i + 2] - before[i]) - after[i]) / (after[i + 2] - after[i]) * 100)) * 100) / 100;
  for (const p of Object.values(pos)) if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) { p[0] = fresh(p[0], 0); p[1] = fresh(p[1], 1); n++; }
  return n;
}
