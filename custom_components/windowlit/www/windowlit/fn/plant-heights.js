/** How high and how wide the hedges, trees and plants of a home are, read from what the home already knows: the drawn plan, the trees, the plant list,
 *  the flower beds, things placed from the catalogue, such as a hedge or a shed, and the neighbours' hedges. Works for every home; what a home does not have is simply not there.
 *  Also says how much wind each one stops, so that snow can settle behind it. Nothing here draws anything. */
import { diesDown, inEnglish, plantType } from "../plant3d.js";
import { heightOf, species } from "./plant-shapes.js";
import { crownRadius, speciesOf } from "./tree-shapes.js";
import { groundRise, slopes } from "./ground-height.js";

const NEIGHBOUR_HEDGE = { h: 1.8, w: 1 };   // the size surroundings.js draws them with
const UNDER = { tree: 0.25, pine: 0.5 };   // how much of the height is a bare trunk
const dormant = (month) => month >= 11 || month <= 4, finite = (...v) => v.every(Number.isFinite), cm = (n) => (n >= 1 && n <= 4000 ? n / 100 : 0);

/* How much of the wind is stopped, 0 to 1: [with leaves, bare]. A pine is bare at the bottom, so the wind goes under its crown. */
const STOPS = { dense: [1, 1], tree: [0.6, 0.3], pine: [0.3, 0.3], bush: [0.8, 0.5], low: [0.6, 0], stalks: [0.6, 0.1], evergreen: [0.6, 0.6] };
/* Things from the catalogue. low = nothing of it stands up in winter. */
const PLACED = {
  dense: "hedge conifer thujaSmaragd spruce boxwood yew beechHedge rhododendron lavender juniper heather ivy rosemary bayLaurel italianCypress",
  pine: "scotsPine",
  evergreen: "olive lemon orange silverDollarGum canaryDatePalm mexicanFanPalm windmillPalm oleander chineseHibiscus bottlebrush bougainvillea centuryPlant agapanthus",
  tree: "deciduous rowan maple birch appleTree pearTree plumTree crabApple oak linden ash elm beech birdCherry cherryTree magnolia fig almond",
  bush: "shrub blueberry honeyberry currant gooseberry raspberry blackberry bushCherry wingedSpindle europeanSpindle mockOrange snowballBush lilacBush smoothHydrangea bigleafHydrangea panicleHydrangea hopVine featherReedGrass spirea rose clematis grapevine honeysuckle kale pomegranate commonJasmine",
  low: "hosta rhubarb strawberry peony tulip chives daffodil tomato squash daylily lupin dahlia sunflower petunia potMarigold christmasRose crocus snowdrop potato cucumber carrot lettuce pepper pea onion basil parsley thyme mint dill",
  stalks: "coneflower blackEyedSusan astilbe",
};
const KIND = Object.fromEntries(Object.entries(PLACED).flatMap(([kind, names]) => names.split(" ").map((type) => [type, kind])));
/* High things with whole walls that are not plants. A party tent has cloth on three sides. What the wind goes through or under, such as a flagpole, a swing, a carport or a boat on a trailer, is not here. */
const SOLID = new Set("woodshed yardWoodStore slopedWoodStore yardNeighbourShed pitchedShed eavesShedLeft eavesShedRight playhouse yardPlayhouse porchPlayhouse greenhouse growTunnel partyTent barrelSauna caravan motorhome dogKennel".split(" "));
/** Does a thing from the catalogue stop the wind like a wall? */
export const placedSolid = (type) => SOLID.has(type);
export const placedKind = (type) => (Object.hasOwn(KIND, type) ? KIND[type] : null);

/** The outline around some points, for a hedge that stands at an angle. */
function hull(points) {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && turn(out[out.length - 2], out[out.length - 1], q) <= 1e-9) out.pop(); out.push(q); } out.pop(); return out; };
  return [...half(p), ...half(p.reverse())];
}
const shape = (p) => { const x = p.reduce((s, q) => s + q[0], 0) / p.length, z = p.reduce((s, q) => s + q[1], 0) / p.length; return { x, z, r: Math.max(...p.map((q) => Math.hypot(q[0] - x, q[1] - z))), p }; };
const strip = ([ax, az], [bx, bz], w) => { const l = Math.hypot(bx - ax, bz - az) || 1, x = -(bz - az) / l * w / 2, z = (bx - ax) / l * w / 2; return [[ax + x, az + z], [ax - x, az - z], [bx - x, bz - z], [bx + x, bz + z]]; };

/** The size of a plant in the plant list, in metres: what the owner has measured, otherwise what the species is at its age. The same rule as plant3d.js. */
export function plantSize(v, year = new Date().getFullYear()) {
  v = inEnglish(v);
  const type = plantType(v), planted = parseInt(v.planted, 10), age = Math.max(0, Math.min(4, Number.isFinite(planted) ? year - planted : 2)), s = species(type, v);
  const h = cm(Number(v.heightCm)) || (/hortensia/.test(type) ? 0.6 + 0.2 * age : type === "syren" ? (Number.isFinite(planted) ? 1.2 + 0.25 * age : 2.4) : heightOf(s, age));
  const w = cm(Number(v.widthCm)) || h * (/hortensia/.test(type) ? 1.1 : type === "syren" ? 1.25 : s.wide);
  return { h, w, kind: /^(thuja|juniper|yew|boxwood|beechHedge|rhododendron)$/.test(type) || (type === "barrtrad" && !s.bare) ? "dense" : type === "barrtrad" ? "pine" : s.evergreen && type !== "climber" ? "evergreen" : /^(lov|frukttrad|prydnadsapel)$/.test(type) ? "tree" : diesDown(v) ? "low" : "bush" };
}

/** Every hedge and plant of the home: { kind, id, x, z, r, h, y, stop } in metres. x, z = the middle, r = half the width, h = height above the ground at y,
 *  stop = how much wind it stops (0 to 1). under = how high the crown of a tree begins. A hedge also has p, its outline. In winter plants that die down are left out.
 *  data = the house data. plants and positions = the plant list and where its plants have been moved to (null = taken away). items = things placed
 *  from the catalogue. at(id, x, z) = where a tree that belongs to a plant stands now. */
export function plantHeights(data, { plants = [], positions = {}, items = {}, month = new Date().getMonth() + 1, year = new Date().getFullYear(), at = null } = {}) {
  const out = [], d = data || {}, ground = d.mark?.level || 0, bare = dormant(month) ? 1 : 0, about = d.surroundings || {}, taken = new Set(), thujas = new Map();
  const rise = (x, z) => groundRise(d, x, z), add = (kind, group, id, place, h, y = ground + rise(place.x, place.z)) => { const stop = STOPS[kind][bare]; if (stop && finite(place.x, place.z, place.r, h, y) && place.r > 0 && h > 0) out.push({ kind: group, id, ...place, h, y, stop, ...(UNDER[kind] && { under: UNDER[kind] * h }) }); };

  for (const o of d.object || []) {   // hedges of the plan, and the boxes that stand for thujas
    const m = /^(hedge|tuja)_(\w+?)(?:_\d+)?$/.exec(o.n || ""); if (!m) continue;
    (o.d || []).forEach(({ p = [] }, k) => {
      const q = [], y = []; for (let i = 0; i + 2 < p.length; i += 3) { q.push([p[i] / 100, p[i + 2] / 100]); y.push(p[i + 1] / 100); }
      if (!q.length) return;
      const low = Math.min(...y), top = Math.max(...y);
      if (m[1] === "hedge") add("dense", "hedge", `${o.n}/${k}`, shape(hull(q)), top - low, low);
      else { const t = thujas.get(m[2]) || thujas.set(m[2], { q: [], top: -Infinity }).get(m[2]); t.q.push(...q); t.top = Math.max(t.top, top); }
    });
  }
  for (const [n, t] of thujas) { const { x, z } = shape(hull(t.q)), h = Math.max(1.2, t.top - ground - rise(x, z)); add("dense", "tree", `tuja_${n}`, { x, z, r: Math.min(0.72, h * 0.3) / 2 }, h); }   // as trees.js draws them

  for (const t of d.tree || []) {
    const [x, z] = t.plantItem && at ? at(t.plantItem, t.x, t.z) : [t.x, t.z], type = speciesOf(t), h = t.height || 6;
    if (t.plantItem) taken.add(t.plantItem);
    add(type === "pine" ? "pine" : placedKind(type) === "dense" ? "dense" : "tree", "tree", `tree_${t.n}`, { x, z, r: t.r || crownRadius(type, h) }, h, ground + (slopes(d) ? rise(x, z) : t.y || 0));
  }
  const list = (Array.isArray(plants) ? plants : []).filter((v) => v?.id), listed = new Map(list.map((v) => [v.id, v]));
  const grow = (v, x, z, y) => { const s = plantSize(v, year); add(s.kind, s.kind === "dense" || /tree|pine/.test(s.kind) ? "tree" : "plant", v.id, { x, z, r: s.w / 2 }, s.h, y); };
  for (const [id, a] of Object.entries(d.always || {})) {
    taken.add(id); const [x, z] = at ? at(id, a.x0, a.z0) : positions[id] || listed.get(id)?.guess || [a.x0, a.z0];
    grow(listed.get(id) || { id, type: a.type, category: a.type === "shrub" ? "Shrub" : "Tree", nameLabel: a.nameLabel, heightCm: a.height ? a.height * 100 : "" }, x, z);
  }
  for (const v of list) { const p = Object.hasOwn(positions || {}, v.id) ? positions[v.id] : v.guess; if (p && !taken.has(v.id)) grow(v, p[0], p[1]); }
  for (const b of d.beds || []) for (const q of b.plants || []) if (q.v) grow({ ...q.v, id: `${b.id}/${q.id}` }, q.x, q.z, q.y);

  for (const [id, f] of Object.entries(items || {})) {
    const solid = placedSolid(f?.type) && !f.ent, kind = solid ? "dense" : placedKind(f?.type), [w, deep, h] = (Array.isArray(f?.m) ? f.m : []).map((v) => v / 100); if (!kind || !finite(w, deep, h, f.x, f.z)) continue;
    const a = (f.aimDir || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), corner = (x, z) => [f.x + x * c + z * s, f.z - x * s + z * c], hedge = solid || /hedge$/i.test(f.type);   // a motorhome that follows a tracker may be away
    add(kind, solid ? "thing" : hedge ? "hedge" : kind === "dense" || /tree|pine/.test(kind) ? "tree" : "plant", id, hedge ? shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => corner(x * w / 2, z * deep / 2))) : { x: f.x, z: f.z, r: (w + deep) / 4 }, h, f.y ?? ground);
  }

  (about.neighbours || []).forEach((n, i) => {
    const h = n.hedge || [], lines = Array.isArray(h[0]?.[0]) ? h : [h];
    lines.forEach((l, j) => { for (let k = 1; k < l.length; k++) add("dense", "hedge", `neighbour_${n.id ?? i}/${j}/${k}`, shape(strip(l[k - 1], l[k], NEIGHBOUR_HEDGE.w)), NEIGHBOUR_HEDGE.h); });
  });
  (about.tree || []).forEach(([type, x, z, h, r], i) => add(type === "spruce" ? "dense" : type === "pine" ? "pine" : "tree", "tree", `forest_${i}`, { x, z, r }, h));
  return out;
}

/** A short text that changes when a plant is moved, grows or is taken away. */
export const heightsKey = (list) => { let n = 7; for (const { x, z, r, h, stop } of list) for (const v of [x, z, r, h, stop]) n = (Math.imul(n, 31) + Math.round(v * 20)) | 0; return `${list.length}:${n}`; };

const LEAST = 0.4;   // metres: lower plants disappear in the snow instead of collecting it
/** The plants on a grid over box = { x0, x1, z0, z1 }, for lee(). A bare or high crown lets the wind through, so only its middle counts. */
export function windMap(list, box, step = 0.25) {
  const w = Math.ceil((box.x1 - box.x0) / step), n = Math.ceil((box.z1 - box.z0) / step), h = new Float32Array(w * n), stop = new Float32Array(w * n);
  for (const s of list) {
    if (s.h < LEAST) continue;
    const r = s.p ? s.r : Math.max(step * 0.75, s.r * (s.stop < 0.5 ? 0.4 : 1)), a = Math.max(0, Math.floor((s.x - r - box.x0) / step)), b = Math.min(w - 1, Math.floor((s.x + r - box.x0) / step)), c = Math.max(0, Math.floor((s.z - r - box.z0) / step)), e = Math.min(n - 1, Math.floor((s.z + r - box.z0) / step));
    for (let j = c; j <= e; j++) for (let i = a; i <= b; i++) {
      const x = box.x0 + (i + 0.5) * step, z = box.z0 + (j + 0.5) * step, k = j * w + i;
      if (s.p ? !inside(s.p, x, z) : Math.hypot(x - s.x, z - s.z) > r) continue;
      if (s.stop * s.h > stop[k] * h[k]) { h[k] = s.h; stop[k] = s.stop; }
    }
  }
  return { ...box, step, w, n, h, stop };
}
function inside(p, x, z) { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; }

/** How much snow settles at x, z behind a plant, 0 to 1. vx, vz points towards the wind (length 1). The same shape as behind a roof: deepest a little way
 *  behind and gone two and a half heights away, at most far metres, but less behind plants that are low or let the wind through. 0 inside a plant. */
export function lee(map, x, z, vx, vz, far = 8) {
  const cell = (px, pz) => { const i = Math.floor((px - map.x0) / map.step), j = Math.floor((pz - map.z0) / map.step); return i < 0 || j < 0 || i >= map.w || j >= map.n ? -1 : j * map.w + i; };
  const here = cell(x, z); if (here >= 0 && map.h[here] > 0) return 0;
  let best = 0, last = 0;
  for (let d = map.step; d <= far; d += map.step) {
    const k = cell(x + vx * d, z + vz * d), h = k < 0 ? 0 : map.h[k];
    if (h > last) { const L = Math.min(far, 2.5 * h); if (d < L) best = Math.max(best, map.stop[k] * Math.min(1, h / 1.2) * Math.pow(1 - d / L, 1.5) * Math.min(1, 0.45 + d * 0.6)); }
    last = h;
  }
  return best;
}
