const {min,max,round,abs,hypot} = Math;

import { OPENING_STD, openingType, doorLik, minWidth, formScale, points, cell, muntinsOf } from "./opening-type.js";
import { areaOfEntity, isThermometer, roomThermometer } from "./room-facts.js";
import { DI } from "./former-delar.js";
import { say } from "./lang.js";
export const PLAN_KEY = "sg_planritning";
export const UL_MEDIA_RE = /^media-source:\/\/media_source\/local\/sgytor\/underlag_[A-Za-z0-9_-]{1,60}\.jpg$/;
export const LIMIT = { bodyList: 12, storeys: 4, wallList: 400, room: 100, corner: 64, coord: 200, nameLabel: 60, openings: 300 };
export { OPENING_STD };
const EDGE = 0.05;
// Part of the storage format, not a place: every drawn home is centred on this point, and saved positions are measured from it.
// Changing it would move everything people have already placed.
export const DRAWN_CENTRE = [10.4, -0.6];

const number = (v, min, max, std) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : std; };
const pkt = p => Array.isArray(p) && p.length === 2 && p.every(x => Number.isFinite(Number(x))) && p.every(x => abs(Number(x)) <= LIMIT.coord)
  ? [round(Number(p[0]) * 100) / 100, round(Number(p[1]) * 100) / 100] : null;
const ident = v => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : null);
const entId = v => (typeof v === "string" && /^[a-z_]+\.[\w]{1,80}$/.test(v) ? v : null);
const text = v => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, LIMIT.nameLabel);

export const ROOF_COVERS = ["tiles", "sheet", "felt"], ROOF_COLOUR = "#5b5f66";
export const ROOF_SHAPES = ["flat", "gableRoof", "hipRoof", "monoPitch", "none"];
const BODY_TYPES = ["house", "garage", "shed", "carport", "extension", "patioRoof"];
export const OUTDOOR = { plot: 0, mark: 200, deck: 20, lines: 100, tree: 300, height: 64, beds: 100, yard: 60 };

const PART_SIZE = { chimney: [0.6, 0.6], skylight: [0.8, 1.2], dormer: [1.5, 1.2] };
/** A chimney, a dormer or a roof window always has a width (b) and a depth (d) in metres. A file calls the width w, and a drawing can carry that name too. */
function roofPart(q) {
  const { w, ...x } = q, std = PART_SIZE[q.type] || PART_SIZE.chimney, size = (v, s) => (v == null || v === "" ? s : number(v, 0.3, 4, s));
  return { ...x, b: size(x.b ?? w, std[0]), d: size(x.d, std[1]) };
}
function normRoof(t) {
  const u = { form: ROOF_SHAPES.includes(t.form) ? t.form : "flat", slope: round(number(t.slope, 5, 50, 27)), ridge: t.ridge === "x" || t.ridge === "z" ? t.ridge : "auto",
    slopeDir: [90, 180, 270].includes(t.slopeDir) ? t.slopeDir : 0, eaves: number(t.eaves, 0, 1, 0.3) };
  if (/^#[0-9a-f]{6}$/i.test(t.colour)) u.colour = t.colour;
  if (ROOF_COVERS.includes(t.cover)) u.cover = t.cover;
  const point = q => Array.isArray(q) && q.length === 3 && q.every(v => Number.isFinite(v) && abs(v) <= 1000);
  if (Array.isArray(t.panels) && t.panels.length && t.panels.length <= 64 &&
      t.panels.every(r => Array.isArray(r?.corners) && [3,4].includes(r.corners.length) &&
        r.corners.every(point) && point(r.offset) && hypot(...r.offset) <= 1)) {
    u.panels = t.panels.map(r => ({corners:r.corners, offset:r.offset, wall:r.wall === true}));
  }
  if (Array.isArray(t.parts) && t.parts.length) u.parts = t.parts.slice(0, 12).filter(d => d && typeof d === "object").map(roofPart);
  return u;
}
export function normBody(k, id) {
  const type = BODY_TYPES.includes(k.type) ? k.type : "house";
  const u = { id, nameLabel: text(k.nameLabel), type, storeys: round(number(k.storeys, 1, LIMIT.storeys, 1)), ceilHeight: number(k.ceilHeight, 2, 5, 2.4), floor: number(k.floor, -3, 3, 0),
    roof: normRoof(k.roof && typeof k.roof === "object" ? k.roof : {}) };
  if (k.open === true) u.open = true;
  return u;
}
export const bodyOf = (p, x) => (x && x.body && (p.bodyList || []).find(k => k.id === x.body)) || (p.bodyList || [])[0];

export function emptyPlan() {
  return { v: 1, nameLabel: "", use: false, north: 0, roof: "flat", roofPitch: 27, ridge: "auto", ceilHeight: 2.4, storeys: 1, wallList: [], room: [], openings: [], underlay: [], regions: null, building: { type: "villa", tr: 0 } };
}
export const SIDES = ["auto", "outdoor", "neighbour", "indoor"];
export const isApartment = p => !!(p && p.building && p.building.type === "apartment");

/** The finished 3D model that stands in for the drawn walls (glb-house.js): its file and how the storeys lie in it. */
function normShell(s) {
  if (!s || typeof s !== "object" || !/^glb_[a-z0-9]{6,24}\.glb$/.test(s.file)) return null;
  const levels = (Array.isArray(s.levels) ? s.levels : []).slice(0, LIMIT.storeys).map((l) => ({ y: number(l && l.y, -20, 40, 0), h: number(l && l.h, 1.8, 8, 2.4) }));
  return levels.length ? { file: s.file, x: number(s.x, -LIMIT.coord, LIMIT.coord, 0), y: number(s.y, -LIMIT.coord, LIMIT.coord, 0), z: number(s.z, -LIMIT.coord, LIMIT.coord, 0), top: number(s.top, 1, 100, 10), levels } : null;
}

export function normPlan(v) {
  const p = emptyPlan();
  if (!v || typeof v !== "object") { p.bodyList = [normBody({}, "k1")]; return p; }

  const kr = (Array.isArray(v.bodyList) ? v.bodyList : []).filter(k => k && typeof k === "object").slice(0, LIMIT.bodyList);
  const r1 = kr[0] || {}, t1 = r1.roof || {}, f = { roof: v.roof ?? t1.form, roofPitch: v.roofPitch ?? t1.slope, ridge: v.ridge ?? t1.ridge, ceilHeight: v.ceilHeight ?? r1.ceilHeight, storeys: v.storeys ?? r1.storeys };
  p.nameLabel = text(v.nameLabel);
  p.use = v.use === true;
  if (v.items && typeof v.items === "object" && !Array.isArray(v.items)) p.items = v.items;
  p.north = ((number(v.north, -720, 720, 0) % 360) + 360) % 360;
  p.roof = ROOF_SHAPES.includes(f.roof) ? f.roof : "flat";
  p.roofPitch = round(number(f.roofPitch, 5, 50, 27));
  p.ridge = f.ridge === "x" || f.ridge === "z" ? f.ridge : "auto";
  p.ceilHeight = number(f.ceilHeight, 2, 5, 2.4);
  p.storeys = round(number(f.storeys, 1, LIMIT.storeys, 1));
  const bg = v.building && typeof v.building === "object" ? v.building : {};
  p.building = { type: bg.type === "apartment" ? "apartment" : "villa", tr: round(number(bg.tr, 0, 60, 0)) };
  const ksett = new Set(["k1"]);
  p.bodyList = [normBody({ ...r1, storeys: p.storeys, ceilHeight: p.ceilHeight, roof: { ...t1, form: p.roof, slope: p.roofPitch, ridge: p.ridge } }, "k1")];
  for (const k of kr.slice(1)) { const id = ident(k.id); if (id && !ksett.has(id)) { ksett.add(id); p.bodyList.push(normBody(k, id)); } }
  const iBody = x => (x.body !== "k1" && p.bodyList.find(k => k.id === x.body)) || p.bodyList[0];
  const assign = (fresh, x) => { if (iBody(x).id !== "k1") fresh.body = x.body; };
  const maxStorey = max(...p.bodyList.map(k => k.storeys));
  const storey = (x, k) => round(number(x, 0, (k ? k.storeys : maxStorey) - 1, 0));
  const sett = new Set();
  const newItemId = (id, pre) => { let x = ident(id); if (!x || sett.has(x)) { let i = sett.size + 1; while (sett.has(pre + i)) i++; x = pre + i; } sett.add(x); return x; };
  for (const w of Array.isArray(v.wallList) ? v.wallList.slice(0, LIMIT.wallList) : []) {
    const a = w && pkt(w.a), b = w && pkt(w.b);
    if (!a || !b || hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    const nw = { id: newItemId(w.id, "v"), a, b, t: number(w.t, 0.05, 1, 0.15), storey: storey(w.storey, iBody(w)) };
    assign(nw, w);
    if (/^(panel|lap|brick|puts|stone)$/.test(w.facade)) { nw.facade = w.facade; if (/^#[0-9a-f]{6}$/i.test(w.colour)) nw.colour = w.colour.toLowerCase(); }
    if (SIDES.includes(w.side) && w.side !== "auto") nw.side = w.side;
    p.wallList.push(nw);
  }
  for (const r of Array.isArray(v.room) ? v.room.slice(0, LIMIT.room) : []) {
    const pp = (r && Array.isArray(r.p) ? r.p.slice(0, LIMIT.corner) : []).map(pkt).filter(Boolean);
    if (pp.length < 3 || abs(surface(pp)) < 0.25) continue;
    const nr = { id: newItemId(r.id, "r"), nameLabel: text(r.nameLabel), area_id: ident(r.area_id), p: pp, storey: storey(r.storey, iBody(r)) };
    assign(nr, r);
    if (r.noArea === true && !nr.area_id) nr.noArea = true;
    if (r.ceilHeight != null) nr.ceilHeight = number(r.ceilHeight, 2, 5, p.ceilHeight);
    if (r.floor != null && Number(r.floor)) nr.floor = number(r.floor, -1.5, 1.5, 0);
    if (r.type === "balcony") nr.type = "balcony";
    if (text(r.group)) nr.group = text(r.group);
    if (/^(tile|slate|slate_square|concrete|rug)$/.test(r.floor_mat)) nr.floor_mat = r.floor_mat;
    p.room.push(nr);
  }
  const vOf = Object.fromEntries(p.wallList.map(w => [w.id, w]));
  for (const o of Array.isArray(v.openings) ? v.openings.slice(0, LIMIT.openings) : []) {
    const w = o && vOf[o.wall]; if (!w) continue;
    const type = openingType(o.type), s = OPENING_STD[type], P = type === "free" ? points(o.form) : [], R = P.length > 2 ? cell(P) : null;
    if (R) o.width ??= R.u1 - R.u0, o.height ??= R.v1 - R.v0, o.sill ??= R.v0;
    const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), width = number(o.width, minWidth(type), max(minWidth(type), min(6, L - 2 * EDGE)), s.width);
    if (width > L - 2 * EDGE) continue;
    const th = iBody(w).ceilHeight, height = number(o.height, 0.3, th - 0.05, min(s.height, th - 0.05));
    const sill = doorLik(type) ? 0 : number(o.sill, 0, th - 0.05 - height, min(s.sill, th - 0.05 - height));
    const r2 = x => round(x * 100) / 100;
    p.openings.push({ id: newItemId(o.id, "o"), wall: w.id, type, pos: r2(number(o.pos, width / 2 + EDGE, L - width / 2 - EDGE, L / 2)), width: r2(width), height: r2(height), sill: r2(sill),
      hingeSide: o.hingeSide === "peak" || o.hingeSide === "side" ? o.hingeSide : s.hingeSide, out: Number(o.out) === -1 ? -1 : 1, ent: entId(o.ent) });
    const fresh = p.openings[p.openings.length - 1], sp = type === "windowPane" || type === "glazing" ? muntinsOf(o.muntins, s.muntins) : null;
    if (sp) fresh.muntins = sp;
    if (type === "free") fresh.form = formScale(o.form, fresh.width, fresh.height, fresh.sill);
  }

  for (const u of Array.isArray(v.underlay) ? v.underlay.slice(0, LIMIT.storeys + 1) : []) {
    if (!u || typeof u.media !== "string" || !UL_MEDIA_RE.test(u.media)) continue;
    const vn = u.storey === -1 ? -1 : storey(u.storey), b = round(number(u.b, 0, 4096, 0)), h = round(number(u.h, 0, 4096, 0));
    if (b < 1 || h < 1 || p.underlay.some(x => x.storey === vn)) continue;
    const rotation = ((number(u.rotation, -720, 720, 0) + 180) % 360 + 360) % 360 - 180;
    p.underlay.push({ storey: vn, media: u.media, b, h, x: number(u.x, -LIMIT.coord, LIMIT.coord, 0), z: number(u.z, -LIMIT.coord, LIMIT.coord, 0),
      mpp: number(u.mpp, 1e-4, 1, 0.01), rotation: round(rotation * 10) / 10, op: round(number(u.op, 0.1, 1, 0.5) * 100) / 100, isVisible: u.isVisible !== false });
  }
  if (v.regions && typeof v.regions === "object" && !Array.isArray(v.regions)) {
    p.regions = {};
    for (const [k, x] of Object.entries(v.regions)) if (ident(k) && ident(x)) p.regions[k] = x;
  }

  if (p.building.type !== "apartment") for (const [k, n] of Object.entries(OUTDOOR)) { const x = v[k]; if (x && x.length) p[k] = x.slice(0, n); else if (k === "plot" && x && x.p) p[k] = x; }
  const shell = normShell(v.shell); if (shell) p.shell = shell;
  if (v.measure && typeof v.measure === "object") for (const [k, x] of Object.entries(v.measure).slice(0, 500)) if (x === true && /^[\w:-]{1,80}$/.test(k)) (p.measure ||= {})[k] = true;
  return p;
}

export async function readPlan(v) { return v && (v.walls || v.bodies) ? (await import("./planbuild-format.js")).planForm(v) : normPlan(v); }

export const planIsUsed = p => !!(p && p.use && p.wallList && p.wallList.length);

export function surface(pp) { let s = 0; for (let i = 0; i < pp.length; i++) { const [x1, z1] = pp[i], [x2, z2] = pp[(i + 1) % pp.length]; s += x1 * z2 - x2 * z1; } return s / 2; }

export function inside(p, pp) {
  let in_ = false;
  for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) {
    const [xi, zi] = pp[i], [xj, zj] = pp[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) in_ = !in_;
  }
  return in_;
}

function middle(pp) { return [pp.reduce((s, q) => s + q[0], 0) / pp.length, pp.reduce((s, q) => s + q[1], 0) / pp.length]; }

export function triangles(pp) {
  const n = pp.length; if (n < 3) return [];
  const ccw = surface(pp) > 0, idx = [...Array(n).keys()], out = [];
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const indoor = (p, a, b, c) => { const d1 = cross(a, b, p), d2 = cross(b, c, p), d3 = cross(c, a, p); return ccw ? d1 > 1e-9 && d2 > 1e-9 && d3 > 1e-9 : d1 < -1e-9 && d2 < -1e-9 && d3 < -1e-9; };
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let mowedArea = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length], a = pp[ia], b = pp[ib], c = pp[ic];
      const k = cross(a, b, c); if (ccw ? k <= 1e-9 : k >= -1e-9) continue;
      if (idx.some(j => j !== ia && j !== ib && j !== ic && indoor(pp[j], a, b, c))) continue;
      out.push(ia, ib, ic); idx.splice(i, 1); mowedArea = true; break;
    }
    if (!mowedArea) break;
  }
  for (let i = 1; i + 1 < idx.length; i++) out.push(idx[0], idx[i], idx[i + 1]);
  return out;
}

const drawer = (q, y0, y1) => drawerY(q, y0, y1);
export function drawerY(q, y0, y1) {
  const o = [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]];
  return { p: o.flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: DI.slice() };
}

function tile(pp, y0, y1) {
  const n = pp.length, t = triangles(pp), p = [], i = [];
  for (const [x, z] of pp) p.push(x, y1, z);
  for (const [x, z] of pp) p.push(x, y0, z);
  i.push(...t, ...t.map(k => k + n));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const MATERIAL = {
  floor: { c: "#dcbd90" }, wall: { c: "#f6f1e8" }, roof: { c: "#5b5f66" }, glass: { c: "#9ccbea", o: 0.55 }, door: { c: "#999999" }, mark: { c: "#cfe5b0" }, concrete: { c: "#c8c5bc" },
};

/** Light comes through this part: its material decides it, never its name. M = the materials of the model. */
export const isGlass = (M, part) => { const m = (M || {})[part.m]; return !!m && m.o != null && m.o < 1; };
/** The names of the glass that daylight comes in through. The drawing has put it in windowPane; a ready-made model may have a window that no room has taken up. */
export function daylightGlass(d) {
  const out = new Set((d.room || []).flatMap(r => r.windowPane || [])), ways = d.openingRooms || {};
  for (const o of d.object || []) if (/^(fonster_|altandorr_)/.test(o.n) && !(ways[o.n] && ways[o.n].inner)) out.add(o.n);
  return out;
}
/** What an opening in a drawn home is called: by its rooms, in the language of the home. Nothing for all other things. */
export function nameOfOpening(d, n) {
  const o = d && d.openingRooms && Object.hasOwn(d.openingRooms, n) ? d.openingRooms[n] : null; if (!o) return "";
  const [a, b] = o.room.map(id => (d.room.find(r => r.id === id) || {}).nameLabel).filter(Boolean);
  if (o.type === "garageDoor") return a ? say("Garage door in {a}", { a }) : say("Garage door");
  if (!doorLik(o.type)) return a ? say("Window in {a}", { a }) : say("Window");
  return b ? say("Door between {a} and {b}", { a, b }) : a ? say("Door in {a}", { a }) : say("Door");
}

export function planMode(plan) {
  const alla = [...plan.wallList.flatMap(w => [w.a, w.b]), ...plan.room.flatMap(r => r.p)];
  const xs = alla.map(q => q[0]), zs = alla.map(q => q[1]);
  const bx = alla.length ? [min(...xs), min(...zs), max(...xs), max(...zs)] : [0, 0, 0, 0];
  const dx = DRAWN_CENTRE[0] - (bx[0] + bx[2]) / 2, dz = DRAWN_CENTRE[1] - (bx[1] + bx[3]) / 2;
  return { alla, bx, dx, dz, m: q => [q[0] + dx, q[1] + dz] };
}

const TILTED = ["gableRoof", "hipRoof", "monoPitch"];
export const planParts = p => ({ roof: !!p && !isApartment(p) && ((p.bodyList || []).length > 1 || p.roof === "gableRoof" || p.roof === "hipRoof" || p.roof === "monoPitch" || (p.bodyList || []).some(k => k.roof.panels || k.roof.form === "flat" && (k.roof.parts || []).some(q => q.type === "chimney"))), joist: !!p && p.room.some(r => r.type === "balcony"), mark: !!p && !isApartment(p) && Object.keys(OUTDOOR).some(k => p[k]), neighbour: false });

/** The material of a building's roof: its own colour and covering when they are chosen, whatever shape the roof has. The covering stands last in the name, where
 *  textureName() reads it. along: which way the ridge goes, x or z; the seams of sheet metal go across it, down the slope. */
export function roofMaterial(k, material, along = k.roof.ridge) {
  const { colour, cover, form, slopeDir } = k.roof, own = cover && cover !== "tiles"; if (!colour && !own) return "roof";
  const over = form === "monoPitch" ? slopeDir === 90 || slopeDir === 270 : form !== "flat" && along === "z";
  const n = "tak_" + k.id + (own ? "__roof_" + cover + (cover === "sheet" && over ? "_x" : "") : ""); material[n] = { c: colour || (material.roof || {}).c || ROOF_COLOUR }; return n;
}
const newType = o => (o.type !== "door" && o.type !== "windowPane") || !!(o.muntins && (o.muntins[0] || o.muntins[1]));
/** The model gives the looks: the drawn walls and floors stay for rooms, taps and light but are not seen, and the drawn roof is left out. */
function dress(d, plan, { dx, dz }) {
  d.material.shell = { c: "#cccccc", hide: true }; d.object = d.object.filter((o) => !/^(tak|sockel)_/.test(o.n));
  for (const o of d.object) if (o.n !== "ground_plot") for (const part of o.d) part.m = "shell";
  d.shell = { ...plan.shell, x: plan.shell.x + dx, z: plan.shell.z + dz, walls: plan.wallList.map((w) => [w.a[0] + dx, w.a[1] + dz, w.b[0] + dx, w.b[1] + dz, w.t, w.storey]) };
}

export async function buildHouseEverything(planIn, opt = {}) {
  const plan = normPlan(planIn), opening = plan.openings.some(newType) ? await import("./opening-build.js") : null;
  const mat = plan.wallList.some(w => w.facade) || plan.room.some(r => r.group || r.floor_mat) ? await import("./planbuild-materials.js") : null, d = buildHouse(planIn, { ...opt, opening, mat });
  const part = planParts(plan), extra = part.roof || part.joist ? await import("./planbuild-roof.js") : null;
  if (part.roof && !plan.shell) extra.buildAllRoof(d, plan);
  if (part.joist) extra.buildRailings(d, plan);
  if (part.mark) (await import("./planbuild-ground.js")).buildGround(d, plan, plan.yard && plan.yard.length ? await (await import("./planbygge-yard.js")).loadYard() : null);
  if (plan.items) d.itemsBuilt = await (await import("./planbygge-items.js")).buildItems(d, plan);
  if (opt.neighbourhood && opt.lat != null) (await import("./planbuild-neighbors.js")).buildNeighbour(d, opt.neighbourhood, { lat: Number(opt.lat), lon: Number(opt.lon), north: d.surroundings.geo.north, places: plan.plot && plan.plot.roads });
  return d;
}

export function buildHouse(planIn, opt = {}) {
  const plan = normPlan(planIn);
  const lgh = isApartment(plan), several = plan.bodyList.length > 1;
  const joist = r => r.type === "balcony", extraMat = {};
  const { bx, dx, dz, m } = planMode(plan), cm = q => [round((q[0] + dx) * 100), round((q[1] + dz) * 100)];

  const measure = x => { const k = bodyOf(plan, x); return { k, VH: k.ceilHeight + 0.3, H: round(k.ceilHeight * 100) }; };
  const object = [], groups = { roof: [], wall: [] }, snow = {}, openings = [], ways = [], gates = {}, outline = new Map(plan.room.map(r => [r, r.p.map(m)]));

  const wallMeasure = (w, k) => {
    const [ax, az] = w.a, [bx_, bz] = w.b, L = hypot(bx_ - ax, bz - az), nx = -(bz - az) / L, nz = (bx_ - ax) / L, out = w.t / 2 + 0.15;
    const atPos = plan.room.filter(r => r.storey === w.storey && r.type !== "balcony" && bodyOf(plan, r) === k
      && [0.2, 0.5, 0.8].some(s => [out, -out].some(d => inside([ax + (bx_ - ax) * s + nx * d, az + (bz - az) * s + nz * d], r.p))));
    const low = atPos.length ? min(...atPos.map(r => r.floor || 0)) : 0;
    let peak = atPos.length ? max(...atPos.map(r => (r.floor || 0) + (r.ceilHeight || k.ceilHeight))) : k.ceilHeight;
    if (TILTED.includes(k.roof.form) && w.storey >= max(...plan.wallList.filter(q => bodyOf(plan, q) === k).map(q => q.storey))) peak = max(peak, k.ceilHeight);
    return { low, H: round((peak - low) * 100) };
  };
  const r3 = x => round(x * 1000) / 1000;
  // An outer wall upstairs reaches down over the edge of its floor, to the top of the wall below. In cm; under 50, or the wall counts as one of the storey below (floors.js).
  const skirt = (w, { k, VH }, low) => {
    const [ax, az] = w.a, [bx_, bz] = w.b, L = hypot(bx_ - ax, bz - az), out = w.t / 2 + 0.15, nx = -(bz - az) / L * out, nz = (bx_ - ax) / L * out;
    const near = (storey, d) => plan.room.filter(r => r.storey === storey && r.type !== "balcony" && bodyOf(plan, r) === k && [0.2, 0.5, 0.8].some(s => inside([ax + (bx_ - ax) * s + nx * d, az + (bz - az) * s + nz * d], r.p)));
    if (!w.storey || k.open || !near(w.storey, 1).length === !near(w.storey, -1).length) return 0;
    const under = [1, -1].flatMap(d => near(w.storey - 1, d)), top = under.length ? max(...under.map(r => (r.floor || 0) + (r.ceilHeight || k.ceilHeight))) : k.ceilHeight;
    return max(0, min(45, round((VH + low - top) * 100)));
  };

  const edge = lgh ? 2 : 8;
  const tp = ((plan.plot && plan.plot.p) || []).filter(q => q && abs(q[0]) <= LIMIT.coord && abs(q[1]) <= LIMIT.coord), frame = [...bx];
  for (const [x, z] of tp.length > 2 ? tp : []) { frame[0] = min(frame[0], x); frame[1] = min(frame[1], z); frame[2] = max(frame[2], x); frame[3] = max(frame[3], z); }
  const k2 = tp.length > 2 ? 2 : edge, plot = [frame[0] + dx - k2, frame[1] + dz - k2, frame[2] + dx + k2, frame[3] + dz + k2].map(v => round(v * 100) / 100);
  const T = plot.map(v => round(v * 100));
  if (!lgh) {
    object.push({ n: "ground_plot", d: [{ m: "mark", ...drawer([[T[0], T[1]], [T[0], T[3]], [T[2], T[3]], [T[2], T[1]]], -47, -45) }] });
    snow.ground_plot = "#e6eefa";
  }

  for (const w of plan.wallList) {
    const [ax, az] = m(w.a), [bx_, bz] = m(w.b), L = hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / L, uz = (bz - az) / L, h = w.t / 2;
    const { k, VH } = measure(w), { low, H } = wallMeasure(w, k), Y = round((k.floor + low + w.storey * VH) * 100), drawer = (q, y0, y1) => drawerY(q, y0 + Y, y1 + Y);

    const beacon = (s0, s1, k) => { const ex = -uz * k / 2, ez = ux * k / 2, A = [ax + ux * s0, az + uz * s0], B = [ax + ux * s1, az + uz * s1];
      return [[A[0] + ex, A[1] + ez], [A[0] - ex, A[1] - ez], [B[0] - ex, B[1] - ez], [B[0] + ex, B[1] + ez]].map(v => v.map(x => round(x * 100))); };

    const hole = plan.openings.filter(o => o.wall === w.id && !(w.side === "neighbour" && !doorLik(o.type))).sort((a, b) => a.pos - b.pos);
    const parts = []; let s = -h;
    for (const o of hole) {
      const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, y0 = min(H, round(o.sill * 100)), y1 = min(H, round((o.sill + o.height) * 100));
      if (s0 > s + 0.001) parts.push(drawer(beacon(s, s0, w.t), 0, H));
      if (y0 > 0) parts.push(drawer(beacon(s0, s1, w.t), 0, y0));
      if (y1 < H) parts.push(drawer(beacon(s0, s1, w.t), y1, H));
      s = max(s, s1);

      const door = doorLik(o.type), fresh = opt.opening && newType(o) && opt.opening.buildOpening(o, { s0, s1, y0, y1, Y, t: w.t, beacon, out: o.out });
      const bn = fresh ? fresh.nameLabel : (door ? "dorr_" : "fonster_") + o.id;
      const g = fresh || { wallPieces: [], slide: 0, object: [{ n: bn, d: [{ m: door ? "door" : "glass", ...drawer(beacon(s0 + 0.01, s1 - 0.01, door ? 0.04 : 0.02), y0 + (door ? 1 : 0), y1 - 1) }] }] };
      if (fresh) Object.assign(extraMat, opt.opening.OPENING_MAT);
      parts.push(...g.wallPieces);
      (w.storey ? groups.roof : groups.wall).push(...g.object.map(x => x.n));
      object.push(...g.object);
      const nU = [-uz * o.out, ux * o.out];
      const reach = max(0.3, h + 0.15), cx = ax + ux * o.pos, cz = az + uz * o.pos;
      ways.push({ id: o.id, type: o.type, names: g.object.map(x => x.n), glass: g.object.filter(x => x.d.some(p => isGlass(MATERIAL, p))).map(x => x.n),
        sides: [1, -1].map(s => plan.room.filter(r => r.storey === w.storey && inside([cx - uz * reach * s, cz + ux * reach * s], outline.get(r)))) });
      if (o.ent && o.type === "garageDoor") gates[o.ent] = bn;
      else if (o.ent) openings.push({ ent: o.ent, object: [bn], door, hingeSide: g.slide ? "slide" : door ? "side" : o.hingeSide, axisLine: abs(ux) >= abs(uz) ? "x" : "z", out: 1,
        led: { p: [r3(ax + ux * s0), r3(az + uz * s0)], u: [r3(ux), r3(uz)], n: [r3(nU[0]), r3(nU[1])], b: r3(g.slide || o.width) } });
    }
    if (L + h > s + 0.001) parts.push(drawer(beacon(s, L + h, w.t), 0, H));
    const down = skirt(w, measure(w), low); if (down) parts.push(drawer(beacon(-h, L + h, w.t), -down, 0));
    if (k.open) parts.splice(0, parts.length, drawer(beacon(-0.06, 0.06, 0.12), 0, H), drawer(beacon(L - 0.06, L + 0.06, 0.12), 0, H));
    const n = "vagg_" + w.id;
    const vm = w.side === "neighbour" ? "neighbour" : w.facade && opt.mat ? opt.mat.facade(w, extraMat) : "wall";
    if (vm === "neighbour") extraMat.neighbour = { c: "#c9c2b6" };
    const trim = w.facade === "panel" && w.side !== "neighbour" && opt.mat ? opt.mat.battens(w, parts, [ax, az], [ux, uz], h, p => plan.room.some(r => r.storey === w.storey && inside(p, r.p.map(m))), extraMat) : [];
    const pieces = w.facade && vm !== "neighbour" && opt.mat ? opt.mat.skin(w, parts, vm, opt.mat.outerSide(w, plan.room), [ax, az], [ux, uz], L) : parts.map(d => ({ m: vm, ...d }));
    object.push({ n, d: [...pieces, ...trim] });
    (w.storey ? groups.roof : groups.wall).push(n);
  }
  // Glass belongs to the room inside. With a room on both sides it is no window: no daylight comes in there. A balcony and a room on posts are outdoors.
  const outdoors = r => joist(r) || !!measure(r).k.open, openingRooms = {};
  for (const f of ways) {
    f.inner = f.sides.every(s => s.some(r => !outdoors(r)));
    const at = f.sides.map(s => s.find(r => !outdoors(r)) || s[0]).filter(Boolean).sort((a, b) => outdoors(a) - outdoors(b));
    for (const n of f.names) openingRooms[n] = { id: f.id, type: f.type, room: [...new Set(at.map(r => r.id))], ...(f.inner ? { inner: true } : {}) };
  }
  const room = [], roomGroups = [], regions = {};
  plan.room.forEach((r, i) => {
    const { k, VH, H } = measure(r), lift = k.floor + (r.floor || 0);
    const pp = r.p.map(cm), nameLabel = r.nameLabel || say("Room {n}", { n: i + 1 }), floor = "golv_" + r.id, Y = round((lift + r.storey * VH) * 100), mm = r.p.map(m);
    if (!r.storey && !lgh && !joist(r) && lift > -0.45) object.push({ n: "sockel_" + r.id, d: [{ m: "concrete", ...tile(pp, -45, Y) }] });
    if (joist(r)) object.push({ n: floor, d: [{ m: "concrete", ...tile(pp, Y - 18, Y + 2) }] });
    else object.push({ n: floor, d: [{ m: opt.mat ? opt.mat.floor(r, extraMat) : "floor", ...tile(pp, r.storey || lgh ? Y - 26 : Y, Y + 4) }] });
    if (r.storey) groups.roof.push(floor);

    const covered = plan.room.some(q => q.storey === r.storey + 1 && bodyOf(plan, q) === k && (inside(middle(q.p), r.p) || inside(middle(r.p), q.p)));
    const peakV = max(0, ...plan.wallList.filter(w => bodyOf(plan, w) === k).map(w => w.storey));
    if (!joist(r) && !lgh && (!k.roof.panels || r.storey < peakV) && (k.roof.form === "flat" || (TILTED.includes(k.roof.form) && r.storey < peakV)) && !covered) { const n = "tak_" + r.id, Ht = r.ceilHeight ? round(r.ceilHeight * 100) : H; object.push({ n, d: [{ m: roofMaterial(k, extraMat), ...tile(pp, Y + Ht, Y + Ht + 20) }] }); groups.roof.push(n); snow[n] = "#f4f8fd"; }
    const rx = mm.map(q => q[0]), rz = mm.map(q => q[1]);
    const box = [min(...rx), min(...rz), max(...rx), max(...rz)].map(v => round(v * 100) / 100);

    const windowPane = outdoors(r) ? [] : ways.filter(f => !f.inner && f.sides.some(s => s.includes(r))).flatMap(f => f.glass);
    room.push({ id: r.id, nameLabel, floor, box, poly: mm, storey: r.storey, y: r3(lift + r.storey * VH), ceilHeight: r.ceilHeight || k.ceilHeight, ...(several ? { body: k.id } : {}), light: [], windowPane, heat: null, ...(joist(r) ? { type: "balcony", outdoor: true } : {}) });
    roomGroups.push({ id: r.id, nameLabel, room: [r.id], light: [], temp: null });
    if (r.area_id) regions[r.area_id] = r.id;
  });
  if (opt.mat) opt.mat.groups(roomGroups, plan.room);

  const zW = (plot[2] - plot[0]) * 100, zH = (plot[3] - plot[1]) * 100, pct = (x, a, b) => round((x - a) / (b - a) * 1e4) / 100, zone = {}, poly = {};
  room.forEach((r, i) => {
    const a = plan.room[i].area_id; if (!a) return;
    const [x1, z1, x2, z2] = r.box, ix = min(0.4, (x2 - x1) * 0.12), iz = min(0.4, (z2 - z1) * 0.12);
    const zz1 = z1 + iz, zz2 = zz1 + (z2 - iz - zz1) / 0.85;
    zone[a] = [pct(x1 + ix, plot[0], plot[2]), pct(zz1, plot[1], plot[3]), pct(x2 - ix, plot[0], plot[2]), pct(zz2, plot[1], plot[3])];
    poly[a] = r.poly.map(q => [pct(q[0], plot[0], plot[2]), pct(q[1], plot[1], plot[3])]);
  });
  const outdoor = plan.room.filter(r => joist(r) && r.area_id).map(r => r.area_id);
  const zigbee = { X0: 0, Y0: 0, W: zW, H: zH, OX: -plot[0] * 100, OY: -plot[1] * 100, ppm: 100, ratio: round(zW / zH * 1e4) / 1e4, zone, poly, outdoor, drawn: true };
  const v = plan.north * Math.PI / 180;
  const out = {

    format: 1, drawn: true, nameLabel: plan.nameLabel || (lgh ? "My home" : "My house"), device: "cm", coordinates: "x east, y up, z south (north = -z)",
    ceilHeight: plan.ceilHeight, material: Object.assign({}, MATERIAL, extraMat), object, groups, room, roomGroups, regions,
    lamps: [], hooks: { sensors: {}, car: {}, garageDoor: {}, lampObject: {} }, snow, outdoorLamps: [], openings, openingRooms,
    entityList: { garageDoor: gates }, mark: lgh ? { level: 0, plot, visible: false } : { level: -0.45, plot }, tree: [], always: {}, lamps_not: [], clickable: {}, seasonal: {},
    tv: [], music: [], zigbee, network: { start: {} },
    surroundings: { neighbours: plan.surroundings?.neighbours || [], roads: plan.surroundings?.roads || [], geo: { lat: Number(opt.lat) || 59.33, lon: Number(opt.lon) || 18.07, north: [round(Math.sin(v) * 1e4) / 1e4, round(-Math.cos(v) * 1e4) / 1e4], source: "Drawn in the house designer" } },
  };
  if (plan.shell) dress(out, plan, { dx, dz });
  if (lgh) Object.assign(out, { type: "apartment", building: { type: "apartment", tr: plan.building.tr } });
  return out;
}

export function roomTempFromHA(d, h) {
  if (!d || !d.drawn || !h || !h.entities || !h.states) return;
  const own = {}, mates = {}, per = {};   // the same thermometer as in the room sheet, but only a sensor: the history is asked for it
  for (const id in h.entities) {
    const e = h.entities[id]; if (e.device_id) (mates[e.device_id] ||= []).push(id);
    const a = isThermometer(h, id) && !e.entity_category && !e.hidden && areaOfEntity(h, id); if (a) (own[a] ||= []).push(id);
  }
  for (const a in own) per[a] = roomThermometer(h, a, own[a], (d) => mates[d])?.entity;
  const toRoom = {}; for (const [a, r] of Object.entries(d.regions || {})) toRoom[r] = a;
  for (const g of d.roomGroups || []) g.temp = per[toRoom[g.id]] || null;
}

export function roomChanges(d, nameLabel, regions) {
  if (!d || d.drawn) return d;
  nameLabel = nameLabel || {};
  if (!d._stdRegions) d._stdRegions = Object.assign({}, d.regions || {});
  d.regions = regions ? Object.assign({}, regions) : Object.assign({}, d._stdRegions);
  const group = {};
  for (const g of d.roomGroups || []) {
    if (g._std == null) g._std = g.nameLabel;
    g.nameLabel = nameLabel["rum:" + g.id] || g._std;
    for (const id of g.room) group[id] = g;
  }
  for (const r of d.room || []) {
    if (r._std == null) r._std = r.nameLabel;
    const g = group[r.id];
    r.nameLabel = nameLabel["rumdel:" + r.id] || (g && g.nameLabel !== g._std && r._std === g._std ? g.nameLabel : r._std);
  }
  return d;
}

export function pointsIPoly(pp, n, ratio) {
  if (!Array.isArray(pp) || pp.length < 3 || !(n >= 1)) return null;
  const P = pp.map(q => [q[0] * ratio, q[1]]), xs = P.map(q => q[0]), ys = P.map(q => q[1]);
  const b = [min(...xs), min(...ys), max(...xs), max(...ys)];
  const indoor = (x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
  const edge = (x, y) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], vx = bx - ax, view = by - ay, l = vx * vx + view * view || 1, t = max(0, min(1, ((x - ax) * vx + (y - ay) * view) / l)); d = min(d, hypot(x - ax - t * vx, y - ay - t * view)); } return d; };
  let step = max(b[2] - b[0], b[3] - b[1]);
  for (let f = 0; f < 60 && step > 1e-3; f++, step *= 0.85) {
    const out = [];
    for (let y = b[1] + step / 2; y < b[3]; y += step) for (let x = b[0] + step / 2; x < b[2]; x += step) if (indoor(x, y) && edge(x, y) >= step * 0.3) out.push([x, y]);
    if (out.length >= n) {
      const choice = Array.from({ length: n }, (_, i) => out[Math.floor((i + 0.5) * out.length / n)]);
      return choice.map(q => [q[0] / ratio, q[1]]);
    }
  }
  return null;
}
