

import { insetPools } from "./deck-pools.js";
import { say } from "./lang.js";
import { normBeds, bedPlacement } from "./rabattdata.js";
import { normYard, buildYard } from "./planbygge-yard.js";
import { planMode, triangles, inside, drawerY, buildHouse, normPlan } from "./planbuild.js";
import { along as edge, drawnHeights, groundRise, refine } from "./ground-height.js";
import { kerb } from "./kerb.js";
import { kerbFields } from "./edge-fields.js";
import { groundMarks, normHeights } from "./ground-levels.js";

const SORTER = ["grass", "gravel", "tiles", "asphalt", "flowerbed", "sand", "pool", "water"];
const LINES = ["fence", "hedge", "masonry", "privacyScreen", "lightString", "kerb"];
const SPECIES_LIST = { pine: "Pine", spruce: "Spruce", birch: "Birch", rowan: "Rowan", maple: "Maple", young: "Young tree", thuja: "Thuja", shrub: "Shrub" };

const LAYER = { grass: 0, asphalt: 1, gravel: 2, sand: 3, tiles: 4, flowerbed: 5, pool: 6, water: 6 };
export const MATERIAL = {
  grass: { c: "#6f9a4a" }, gravel: { c: "#b8ad98" }, tiles: { c: "#a9a39a" }, asphalt: { c: "#55585c" }, flowerbed: { c: "#5b4334" },
  sand: { c: "#d9c9a0" }, water: { c: "#4f8fb8" }, wood: { c: "#9a7350" }, deck: { c: "#9a7350" }, deck_z: { c: "#9a7350" }, hedge: { c: "#3f6a3a" }, masonry: { c: "#9c9690" },
};
const SNOW = "#e6eefa";
/** How high a surface lies when nobody has said anything else, in metres above the ground: each kind a centimetre above the one before, so that they can lie on each other. */
export const surfaceHeight = (sort) => 0.01 * ((LAYER[sort] || 0) + 1);
export const SURFACE_H = [0, 0.5], isWet = (sort) => sort === "pool" || sort === "water";
const HEX = /^#[0-9a-f]{6}$/i;

const number = (v, min, max, std) => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? std : Math.min(max, Math.max(min, n)); };
const point = (q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0]) <= 200 && Math.abs(q[1]) <= 200;
const line = (p, min) => { const u = Array.isArray(p) ? p.filter(point).slice(0, 64).map((q) => [q[0], q[1]]) : []; return u.length >= min ? u : null; };
const itemList = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const nameId = (x, i, p) => (typeof x.id === "string" && /^[A-Za-z0-9-]{1,30}$/.test(x.id) ? x.id : p + (i + 1));
/** A plant in the home's own list, which has an id of its own and no entity. */
const plantId = (v) => (typeof v === "string" && /^[\w-]{1,60}$/.test(v) ? v : undefined);
const LAMP = "(?:light|switch)";   // a string or a spotlight is often in a smart plug
const ent = (v, domain) => (typeof v === "string" && new RegExp(`^${domain}\\.[a-z0-9_]{1,80}$`).test(v) ? v : undefined);

export function normOutdoor(plan) {
  const u = { plot: null, mark: [], deck: [], lines: [], tree: [], height: [], beds: [], yard: normYard(plan.yard) };
  const t = plan.plot && line(plan.plot.p, 3);
  if (t) u.plot = t;
  itemList(plan.mark).forEach((m, i) => {
    const p = line(m.p, 3);
    if (p && SORTER.includes(m.sort)) u.mark.push({ id: nameId(m, i, "m"), sort: m.sort, p, depth: number(m.depth, 0.3, 3, 1.4), ...(isWet(m.sort) ? {} : { ...(ent(m.ent, "valve") ? { ent: m.ent } : {}), ...(/^(cleared|stays)$/.test(m.snow) ? { snow: m.snow } : {}), ...(HEX.test(m.colour) ? { colour: m.colour.toLowerCase() } : {}), ...(m.h == null || m.h === "" || !Number.isFinite(Number(m.h)) ? {} : { h: number(m.h, ...SURFACE_H) }) }) });
  });
  itemList(plan.deck).forEach((m, i) => {
    const p = line(m.p, 3); if (!p) return;
    const tr = m.stairs && typeof m.stairs === "object" ? { edge: Math.round(number(m.stairs.edge, 0, p.length - 1, 0)), pos: number(m.stairs.pos, 0, 200, 0.5), width: number(m.stairs.width, 0.5, 6, 1.2) } : null;
    u.deck.push({ id: nameId(m, i, "d"), p, h: number(m.h, 0, 3, 0.3), railing: m.railing === "none" || m.railing === "alla" ? m.railing : "auto", stairs: tr, ...(/^#[0-9a-f]{6}$/i.test(m.colour) ? { colour: m.colour.toLowerCase() } : {}) });
  });
  itemList(plan.lines).forEach((m, i) => {
    const p = line(m.p, 2);
    if (p && LINES.includes(m.sort)) u.lines.push({ id: nameId(m, i, "l"), sort: m.sort, p, h: number(m.h, 0.2, 3, m.sort === "privacyScreen" ? 1.8 : 1.1), ent: ent(m.ent, LAMP), ...(m.sort === "kerb" ? kerbFields(m) : {}) });
  });
  itemList(plan.tree).forEach((m) => {
    if (!point([m.x, m.z]) || !SPECIES_LIST[m.species]) return;
    const nameLabel = String(m.nameLabel || "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 60);
    u.tree.push({ species: m.species, x: m.x, z: m.z, h: number(m.h, 0.5, 30, m.species === "shrub" ? 1.2 : 5), r: Number(m.r) > 0 ? number(m.r, 0.2, 10, 0) : 0, nameLabel, ent: ent(m.ent, "sensor") || plantId(m.ent),
      lamps: list2(m.lamps) });
  });
  u.height = normHeights(plan.height);
  u.beds = normBeds(plan.beds);
  for (const b of u.beds) u.mark.push({ id: `bed_${b.id}`, sort: "flowerbed", p: b.p, depth: 1.4 });
  return u;
}
const list2 = (v) => (Array.isArray(v) ? v.map((x) => ent(x, LAMP)).filter(Boolean).slice(0, 8) : []);

export const heightAt = (points, x, z, house) => groundRise({ mark: { heights: drawnHeights(points, house) } }, x, z);

export function buildGround(d, plan, yard) {
  const u = normOutdoor(plan), { bx, m } = planMode(plan);
  const house = [...m([bx[0], bx[1]]), ...m([bx[2], bx[3]])], mark = d.mark.level;
  const sloping = u.height.length > 0;
  const [x0, z0, x1, z1] = d.mark.plot;
  // a drawn plot ends at its boundary: a rectangle around it would cover the street outside
  let ring = u.plot && u.plot.length > 2 ? u.plot.map(m) : [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
  if (sloping) Object.assign(d.mark, { heights: groundMarks(u.height, plan, m, house), outline: ring });
  const H = (x, z) => groundRise(d, x, z);
  const cm = (v) => Math.round(v * 100), high = sloping || u.mark.some((q) => q.h != null) ? (v) => Math.round(v * 1000) / 10 : cm;   // a slope is not cut into steps of a centimetre
  const thin = mark > -0.035 ? (0.035 - mark) / 0.07 : 1;   // the floor is as low as the ground: what is laid under a wall must not come up through it
  const newItem = (n, mat, part, snow) => { d.object.push({ n, d: part.map((q) => ({ m: mat, ...q })) }); if (snow) d.snow[n] = SNOW; };

  const surface = (pp, over, under) => {
    const { p, i } = sloping ? refine(pp, triangles(pp), H) : { p: pp, i: triangles(pp) }, rim = edge(d, pp, { closed: true }), n = p.length, pos = [], idx = i.slice();
    for (const [x, z] of p) pos.push(cm(x), high(mark + over + H(x, z)), cm(z));
    for (const [x, z, h] of rim) pos.push(cm(x), high(mark + over + h), cm(z));
    for (const [x, z, h] of rim) pos.push(cm(x), high(mark + under + h), cm(z));
    const k0 = n, b0 = n + rim.length;
    for (let k = 0; k < rim.length; k++) { const k2 = (k + 1) % rim.length; idx.push(k0 + k, k0 + k2, b0 + k2, k0 + k, b0 + k2, b0 + k); }
    return { p: pos, i: idx };
  };

  const bit = (a, b, w, y0, y1) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, ex = -dz / L * w / 2, ez = dx / L * w / 2, g = mark + H((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    return drawerY([[a[0] + ex, a[1] + ez], [a[0] - ex, a[1] - ez], [b[0] - ex, b[1] - ez], [b[0] + ex, b[1] + ez]].map((q) => q.map(cm)), cm(g + y0), cm(g + y1));
  };
  const along = (a, b, s) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L]; };
  const parts = (a, b, step) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / step)); return Array.from({ length: n }, (_, i) => [along(a, b, i * L / n), along(a, b, (i + 1) * L / n)]); };
  const post = (q, y0, y1, w = 0.1) => bit([q[0] - w / 2, q[1]], [q[0] + w / 2, q[1]], w, y0, y1);

  const theRow = (a, b, y0, peak, slats, thick) => {
    const out = [];
    for (const [p, q] of parts(a, b, 2)) { out.push(post(p, y0, y0 + peak)); for (const y of slats) out.push(bit(p, q, thick, y0 + y - 0.05, y0 + y + 0.05)); }
    out.push(post(b, y0, y0 + peak));
    return out;
  };

  if (u.plot) d.plotBoundary = u.plot.map((q) => m(q).map((v) => Math.round(v * 100) / 100));
  if (u.plot && (plan.measure || {})["plot:drawn"]) d.plotBoundary_measured = true;   // ticked in the measuring guide: its measures no longer say about (dimensions.js)
  if (u.plot || sloping) {
    const old = d.object.findIndex((o) => o.n === "ground_plot");
    if (old >= 0) d.object.splice(old, 1);
    if (ring.reduce((s, [x, z], i) => { const [a, b] = ring[(i + 1) % ring.length]; return s + x * b - a * z; }, 0) > 0) ring = ring.slice().reverse();
    newItem("ground_plot", "mark", [surface(ring, -0, -0.02)], true);
  }
  for (const y of u.mark) {
    const pp = y.p.map(m), over = y.h ?? surfaceHeight(y.sort) * thin, pool = y.sort === "pool", n = `mark_${y.sort}_${y.id}`, water = isWet(y.sort);
    const mat = water ? "water" : y.colour ? `fm_${y.colour.slice(1)}__${y.sort}` : y.sort; if (y.colour) d.material[mat] = { c: y.colour };   // the texture is read after the two underscores
    newItem(n, mat, [surface(pp, over, y.h == null ? over - 0.02 : Math.min(over - 0.02, -0.01))], !water); if (y.snow) d.object[d.object.length - 1].cleared = y.snow === "cleared";   // one that lies high has an edge all the way down
    if (pool) newItem(`mark_kant_${y.id}`, "tiles", pp.map((q, k) => bit(q, pp[(k + 1) % pp.length], 0.3, 0, over + 0.08)), true);
  }

  const againstWall = (q, reach = 0.15) => plan.wallList.some((w) => {
    const a = m(w.a), b = m(w.b), dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dz) <= w.t / 2 + reach;
  });
  for (const y of u.deck) {
    const pp = y.p.map(m), h = Math.max(0.05, y.h), mx = pp.reduce((s, q) => s + q[0], 0) / pp.length, mz = pp.reduce((s, q) => s + q[1], 0) / pp.length;
    const g = mark + H(mx, mz), planks = { p: pp, i: triangles(pp) }, n = pp.length, pos = [];
    for (const y1 of [g + h, g + Math.max(0, h - 0.15)]) for (const [x, z] of planks.p) pos.push(cm(x), cm(y1), cm(z));
    const idx = planks.i.map((k) => k + n);
    for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; idx.push(k, k2, n + k2, k, n + k2, n + k); }
    // a colour of its own: boards in that colour, named as a model from the catalogue names them (material-names.js)
    const wood = y.colour ? `fm_${y.colour.slice(1)}__wood` : "wood"; if (y.colour) d.material[wood] = { c: y.colour };
    // The boards are a part of their own, along the longest side: only they have gaps between them, and only they are white when it has snowed.
    const [a, b] = pp.map((q, k) => [q, pp[(k + 1) % n]]).sort((q, r) => Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]) - Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]))[0];
    const way = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? "deck" : "deck_z", boards = y.colour ? `fm_${y.colour.slice(1)}__${way}` : way; if (y.colour) d.material[boards] = { c: y.colour };
    newItem(`dack_${y.id}`, wood, [{ m: boards, p: pos.slice(0, 3 * n), i: planks.i, snow: true }, { p: pos, i: idx }]);
    // a deck that lies high stands on posts, just inside its edge and at most 2.4 m apart. None where the wall of the house carries it
    if (h > 0.5) {
      const legs = [];
      pp.forEach((a, k) => {
        const b = pp[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
        const nx = -(b[1] - a[1]) / L * 0.1, nz = (b[0] - a[0]) / L * 0.1, side = inside([(a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + nz], pp) ? 1 : -1, count = Math.max(1, Math.ceil((L - 0.2) / 2.4));
        for (let i = 0; i <= count; i++) {
          const [x, z] = along(a, b, 0.1 + (L - 0.2) * i / count), q = [x + nx * side, z + nz * side], top = g + h - 0.15 - mark - H(...q);
          if (top > 0.2 && inside(q, pp) && !againstWall(q, 0.4) && !legs.some((l) => Math.hypot(l.q[0] - q[0], l.q[1] - q[1]) < 0.5)) legs.push({ q, top });
        }
      });
      if (legs.length) newItem(`dackben_${y.id}`, wood, legs.map((l) => post(l.q, 0, l.top)));
    }
    const tr = y.stairs && h > 0.2 ? y.stairs : null, railings = [];
    pp.forEach((a, k) => {
      const b = pp[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (y.railing === "none" || (y.railing === "auto" && (h <= 0.5 || againstWall([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])))) return;

      const pieces = tr && tr.edge === k ? [[0, Math.min(tr.pos, L)], [Math.min(tr.pos + tr.width, L), L]] : [[0, L]];
      for (const [s0, s1] of pieces) if (s1 - s0 > 0.1) railings.push(...theRow(along(a, b, s0), along(a, b, s1), h, 0.95, [0.5, 0.95], 0.05));
    });
    if (railings.length) newItem(`racke_${y.id}`, wood, railings);
    if (tr) {
      const a = pp[tr.edge], b = pp[(tr.edge + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const s0 = Math.min(tr.pos, Math.max(0, L - tr.width)), width = Math.min(tr.width, L), p0 = along(a, b, s0), p1 = along(a, b, s0 + width);
      let nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      if (inside([(p0[0] + p1[0]) / 2 + nx * 0.1, (p0[1] + p1[1]) / 2 + nz * 0.1], pp)) { nx = -nx; nz = -nz; }
      const step = Math.max(1, Math.ceil(h / 0.18) - 1), up = h / (step + 1), out = (q, s) => [q[0] + nx * s, q[1] + nz * s];
      newItem(`trappa_${y.id}`, wood, Array.from({ length: step }, (_, i) => bit(out(p0, 0.14 + i * 0.28), out(p1, 0.14 + i * 0.28), 0.28, 0, h - (i + 1) * up)), true);
    }
  }

  for (const l of u.lines) {
    const pp = l.p.map(m), seg = pp.slice(1).map((b, k) => [pp[k], b]);
    if (l.sort === "lightString") {
      if (!l.ent) continue;
      const p = [];
      for (const [a, b] of seg) for (const [q] of parts(a, b, 0.3)) p.push([q[0], mark + H(q[0], q[1]) + l.h, q[1]]);
      const b = pp[pp.length - 1]; p.push([b[0], mark + H(b[0], b[1]) + l.h, b[1]]);
      d.outdoorLamps.push({ ent: [l.ent], style: "lightString", p: p.map((q) => q.map((v) => Math.round(v * 100) / 100)) });
    } else if (l.sort === "kerb") {
      const mat = l.colour ? `fm_${l.colour.slice(1)}__concrete` : "concrete", part = kerb(d, pp, l); if (l.colour) d.material[mat] = { c: l.colour };
      if (part) newItem(`mark_kerb_${l.id}`, mat, [part]);
    } else if (l.sort === "fence") newItem(`staket_${l.id}`, "wood", seg.flatMap(([a, b]) => theRow(a, b, 0, l.h, [l.h * 0.25, l.h * 0.6, l.h - 0.07], 0.04)));
    else {
      const [nameLabel, mat, w] = l.sort === "hedge" ? ["hedge", "hedge", 0.6] : l.sort === "masonry" ? ["masonry", "masonry", 0.25] : ["protection", "wood", 0.08];
      newItem(`${nameLabel}_${l.id}`, mat, seg.flatMap(([a, b]) => parts(a, b, sloping ? 2 : 1000).map(([p, q]) => bit(p, q, w, 0, l.h))), l.sort !== "privacyScreen");
    }
  }

  u.tree.forEach((t, i) => {
    const [x, z] = m([t.x, t.z]).map((v) => Math.round(v * 100) / 100), shrub = t.species === "shrub";
    if (t.species === "thuja" && !t.ent && !t.lamps.length) {
      [0.82, 0.62, 0.43].forEach((w, k) => newItem(`tuja_${i + 1}_${k}`, "hedge", [bit([x - w / 2, z], [x + w / 2, z], w, 0.17 + 0.7 * k, k < 2 ? 1.32 + 0.7 * k : Math.max(t.h, 1.8))], true));
      return;
    }
    d.tree.push({ n: i + 1, nameLabel: t.nameLabel || say(SPECIES_LIST[t.species]), type: t.species === "spruce" || t.species === "pine" ? t.species : "lov", species: shrub ? "young" : t.species, height: t.h, x, z,
      y: Math.round(H(x, z) * 100) / 100, ...(t.r ? { r: t.r } : {}), ...(t.ent ? { plantItem: t.ent } : {}), lamps: t.lamps });
  });
  d.beds = u.beds.map((b) => ({ id: b.id, nameLabel: b.nameLabel, plants: bedPlacement(b).map((q) => { const [x, z] = m([q.x, q.z]).map((v) => Math.round(v * 100) / 100); return { id: q.id, v: q.v, x, z, y: Math.round((mark + H(x, z)) * 100) / 100 }; }) }));
  if (yard && u.yard.length) { buildYard(yard, u.yard, { m, mark, H, newItem }); for (const [k, c] of Object.entries(yard.mat)) d.material[k] = c; }
  if (u.deck.length && u.mark.some(y => y.sort === "pool")) {
    const pools = new Map(u.mark.filter(y => y.sort === "pool").map(y =>
      ["mark_pool_" + y.id, y.p.map(q => m(q).map(cm))]));
    insetPools(d.object, pools, {}, cm(mark));
  }
  Object.assign(d.material, MATERIAL);
  return d;
}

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
