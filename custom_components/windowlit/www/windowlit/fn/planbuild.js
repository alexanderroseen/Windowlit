import { told } from "./home-units.js";
const {min,max,round,abs,hypot} = Math;

import { OPENING_STD, GATE_MAX, openingType, doorLik, minWidth, formScale, points, cell, muntinsOf } from "./opening-type.js";
import { areaOfEntity, isThermometer, roomThermometer } from "./room-facts.js";
import { DI } from "./former-delar.js";
import { say } from "./lang.js";
import { glassFields, hasLooks, lookFields } from "./opening-look.js";
import { floorFields, insideFields, insideRooms, hasSurfaces } from "./surface-fields.js";
import { FLAT_UP, hasEdges, roofEdge, roofUp, wallJoints } from "./edge-fields.js";
import { keepOn, keptOf } from "./plan-kept.js";
import { sourceFields } from "./opening-source.js";
import { SLOPING, brokenFields, isBroken, usualSlope, wallUnder } from "./roof-form.js";
import { convex, lofts, lowerPart, openAbove } from "./over-rooms.js";
import { SLAB, ceilingOf, normCeilings, riseOf } from "./storey-heights.js";
import { footOf, tallSize, wantsUp } from "./tall-windows.js";
import { frame as extent } from "./house-frame.js";
import { flatStreet } from "./street-level.js";
import { wallMeets } from "./wall-meet.js";
import { hasTops, leanIn, topsFrom } from "./wall-top.js";
import { holeFields, holesOf, ringOf, trianglesRound } from "./floor-holes.js";
import { arcOf, lengthOf, reach as within } from "./wall-arc.js";
/** How much further a wall goes at s, out metres to the side of its normal, where its end is cut askew: w.cut, only in a house with round walls (round-build.js). L: its length. */
export const askew = (w, L, s, out) => { const c = w.cut && (s <= 1e-6 ? w.cut[0] : s >= L - 1e-6 ? w.cut[1] : null); return c ? c[0] + c[1] * out : 0; };
/** How far past the point p a wall along u goes to the far face of v, when v ends there too and stands square to it. Null when it does not. way: 1 at the end b of the wall, -1 at a. h: half its thickness. */
function toFace(v, p, u, way, h) {
  if (v.arc || v.cut) return null;
  const M = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, q = [(v.b[0] - v.a[0]) / M, (v.b[1] - v.a[1]) / M], across = way * (u[1] * q[0] - u[0] * q[1]); if (Math.abs(across) < 0.98) return null;
  const dx = p[0] - v.a[0], dz = p[1] - v.a[1], along = dx * q[0] + dz * q[1], left = -Math.sign(across) * (dz * q[0] - dx * q[1]), near = h + 0.02;
  if (Math.min(Math.abs(along), Math.abs(along - M)) > near || Math.abs(left) > v.t / 2 + 0.02) return null;   // it goes on past the corner, or stands somewhere else
  return left + v.t / 2;
}
/** Where a wall begins and ends along itself, in metres from a. It goes half its thickness past its corners, so that they are filled. In a square corner
 *  it goes to the far face of the other wall instead, which may be thicker, thinner or drawn a little beside it: otherwise the end stands out as a plank, or leaves a notch. And where it meets another wall
 *  at a window or a door it stops at the face of that wall: inside the opening its end would stand in the light, and in the same plane as the glass, which flickers. */
export function wallEnds(w, plan, holes) {
  const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], h = w.t / 2;
  const past = (p, way) => {   // how far past its corner the wall goes; way: 1 at b, -1 at a
    let far = h, corner = -Infinity;
    for (const v of plan.wallList) {   // the corners first, then the openings
      const t = v === w || (v.storey || 0) !== (w.storey || 0) ? null : toFace(v, p, u, way, h); if (t != null) corner = Math.max(corner, t);
    }
    if (corner > -Infinity) far = corner;
    for (const v of plan.wallList) {
      if (v === w || (v.storey || 0) !== (w.storey || 0)) continue;
      const M = Math.hypot(v.b[0] - v.a[0], v.b[1] - v.a[1]) || 1, q = [(v.b[0] - v.a[0]) / M, (v.b[1] - v.a[1]) / M], dx = p[0] - v.a[0], dz = p[1] - v.a[1];
      const across = way * (u[1] * q[0] - u[0] * q[1]), rate = Math.abs(across); if (rate < 0.7) continue;   // side by side, or nearly
      const left = -Math.sign(across) * (dz * q[0] - dx * q[1]), along = dx * q[0] + dz * q[1];   // left: how much there is to the middle of the other wall, less than 0 beyond it
      if (left < -v.t / 2 - 0.02 || left - h * rate >= v.t / 2 || left > v.t / 2 + h) continue;
      if ((holes ? holes.get(v.id) || [] : plan.openings).some((o) => o.wall === v.id && Math.min(o.pos + o.width / 2, along + h) - Math.max(o.pos - o.width / 2, along - h) > 0.005)) far = Math.min(far, (left - v.t / 2) / rate);
    }
    return Math.max(far, -L / 2 + 0.01);
  };
  return w.cut ? [w.cut[0] ? 0 : -past(w.a, -1), w.cut[1] ? L : L + past(w.b, 1)] : [-past(w.a, -1), L + past(w.b, 1)];
}

import { homePoint } from "./house-place.js";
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
  ? [round(Number(p[0]) * 1000) / 1000, round(Number(p[1]) * 1000) / 1000] : null;   // half a wall of 15 cm is 7.5 cm: to the millimetre in the file, and the house is built in whole centimetres
const ident = v => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : null);
const entId = v => (typeof v === "string" && /^[a-z_]+\.[\w]{1,80}$/.test(v) ? v : null);
const text = v => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, LIMIT.nameLabel);

export const ROOF_COVERS = ["tiles", "sheet", "felt"], ROOF_COLOUR = "#5b5f66";
export const ROOF_SHAPES = ["flat", ...SLOPING, "none"];
const BODY_TYPES = ["house", "garage", "shed", "carport", "extension", "patioRoof"];
export const OUTDOOR = { plot: 0, mark: 200, deck: 20, lines: 100, tree: 300, height: 64, beds: 100, yard: 60 };

const PART_SIZE = { chimney: [0.6, 0.6], skylight: [0.8, 1.2], dormer: [1.5, 1.2] };
/** A chimney, a dormer or a roof window always has a width (b) and a depth (d) in metres. A file calls the width w, and a drawing can carry that name too. */
function roofPart(q) {
  const { w, ...x } = q, std = PART_SIZE[q.type] || PART_SIZE.chimney, size = (v, s) => (v == null || v === "" ? s : number(v, 0.3, 4, s));
  return { ...x, b: size(x.b ?? w, std[0]), d: size(x.d, std[1]) };
}
function normRoof(t) {
  const form = ROOF_SHAPES.includes(t.form) ? t.form : "flat", u = { form, slope: round(number(t.slope ?? usualSlope(form), 5, 50, usualSlope(form))), ridge: t.ridge === "x" || t.ridge === "z" ? t.ridge : "auto",
    slopeDir: [90, 180, 270].includes(t.slopeDir) ? t.slopeDir : 0, eaves: number(t.eaves, 0, 1, 0.3), ...(isBroken(form) ? brokenFields(t) : {}) };
  if (/^#[0-9a-f]{6}$/i.test(t.colour)) u.colour = t.colour;
  if (ROOF_COVERS.includes(t.cover)) u.cover = t.cover;
  const edge = roofEdge(t.edge); if (edge) u.edge = edge;
  const up = roofUp(t.up); if (up) u.up = up;
  const knee = wallUnder(t.knee); if (knee != null && SLOPING.includes(form)) u.knee = knee;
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
  if (k.ceiling_from === "guess") u.ceiling_from = "guess";   // nobody has measured it: opening-source.js
  keepOn(k, u, "body"); const ceilings = normCeilings(k.ceilings, u.storeys); if (ceilings) u.ceilings = ceilings; else delete u.ceilings;
  return u;
}
export const bodyOf = (p, x) => (x && x.body && (p.bodyList || []).find(k => k.id === x.body)) || (p.bodyList || [])[0];

export function emptyPlan() {
  return { v: 1, nameLabel: "", use: false, north: 0, roof: "flat", roofPitch: 27, ridge: "auto", ceilHeight: 2.4, storeys: 1, wallList: [], room: [], openings: [], underlay: [], regions: null, building: { type: "villa", tr: 0 } };
}
export const SIDES = ["auto", "outdoor", "neighbour", "indoor"];
export const isApartment = p => !!(p && p.building && p.building.type === "apartment");
/** Where the ground meets the house, in metres: the floor of the ground floor is 0. A drawing that says nothing has it 45 cm down. */
export const GROUND = { usual: -0.45, low: -1.5 };
export const groundLevel = p => isApartment(p) ? 0 : p?.groundLevel ?? GROUND.usual;

/** The finished 3D model that stands in for the drawn walls (glb-house.js): its file and how the storeys lie in it. */
function normShell(s) {
  if (!s || typeof s !== "object" || !/^glb_[a-z0-9]{6,24}\.glb$/.test(s.file)) return null;
  const levels = (Array.isArray(s.levels) ? s.levels : []).slice(0, LIMIT.storeys).map((l) => ({ y: number(l && l.y, -20, 40, 0), h: number(l && l.h, 1.8, 8, 2.4) }));
  return levels.length ? { file: s.file, x: number(s.x, -LIMIT.coord, LIMIT.coord, 0), y: number(s.y, -LIMIT.coord, LIMIT.coord, 0), z: number(s.z, -LIMIT.coord, LIMIT.coord, 0), top: number(s.top, 1, 100, 10), levels } : null;
}

const COLOUR = /^#[0-9a-f]{6}$/i;
/** What is round the openings: for the whole house, or for one opening only what differs from the house. Nothing at all when nothing is chosen. In metres. */
export function normTrim(v, whole) {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const t = {}, mm = (x, top) => round(number(x, 0, top, 0) * 1000) / 1000;
  if (v.casing != null) t.casing = mm(v.casing, 0.3);
  if (COLOUR.test(v.color)) t.color = v.color.toLowerCase();
  if (v.sides === "outside" || v.sides === "both") t.sides = v.sides;
  if (typeof v.ledge === "boolean") t.ledge = v.ledge;
  if (v.board != null) t.board = mm(v.board, 0.6);
  if (/^(white|wood|stone)$/.test(v.boardMaterial)) t.boardMaterial = v.boardMaterial;
  return whole && !(t.casing || t.ledge || t.board) || !Object.keys(t).length ? null : t;
}

export function normPlan(v) {
  const p = emptyPlan();
  if (!v || typeof v !== "object") { p.bodyList = [normBody({}, "k1")]; return p; }

  const kr = (Array.isArray(v.bodyList) ? v.bodyList : []).filter(k => k && typeof k === "object").slice(0, LIMIT.bodyList);
  const r1 = kr[0] || {}, t1 = r1.roof || {}, f = { roof: v.roof ?? t1.form, roofPitch: v.roofPitch ?? t1.slope, ridge: v.ridge ?? t1.ridge, ceilHeight: v.ceilHeight ?? r1.ceilHeight, storeys: v.storeys ?? r1.storeys };
  p.nameLabel = text(v.nameLabel);
  p.use = v.use === true;
  if (v.items && typeof v.items === "object" && !Array.isArray(v.items)) p.items = v.items;
  const kept = keptOf(v); if (kept) p.kept = kept; if (v._firstView === "rooms") p._firstView = "rooms";   // the home was new when it was drawn: plot-fit.js
  if (v.groundLevel != null && v.groundLevel !== "" && Number.isFinite(Number(v.groundLevel))) p.groundLevel = round(number(v.groundLevel, GROUND.low, 0, GROUND.usual) * 100) / 100;
  if (Array.isArray(v.origin) && v.origin.length === 2 && v.origin.every((q) => Number.isFinite(q) && Math.abs(q) <= LIMIT.coord * 2)) p.origin = [...v.origin];   // a drawing out of a house file keeps the place it has there
  p.north = ((number(v.north, -720, 720, 0) % 360) + 360) % 360;
  p.roof = ROOF_SHAPES.includes(f.roof) ? f.roof : "flat";
  p.roofPitch = round(number(f.roofPitch ?? usualSlope(p.roof), 5, 50, usualSlope(p.roof)));
  p.ridge = f.ridge === "x" || f.ridge === "z" ? f.ridge : "auto";
  p.ceilHeight = number(f.ceilHeight, 2, 5, 2.4);
  p.storeys = round(number(f.storeys, 1, LIMIT.storeys, 1));
  const bg = v.building && typeof v.building === "object" ? v.building : {};
  const whole = normTrim(v.trim, true); if (whole) p.trim = whole;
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
    if (w.inside) insideFields(w, nw);
    const glass = glassFields(w.glass); if (glass) nw.glass = glass;
    const joints = wallJoints(w.joints); if (joints) nw.joints = joints;
    if (w.locked === true) nw.locked = true;   // its length is not changed by another change (wall-many.js)
    const arc = arcOf(w); if (arc) nw.arc = arc;   // it is round (round-wall.js)
    const tops = topsFrom(w.tops); if (tops) nw.tops = tops;   // its top leans (wall-top.js)
    p.wallList.push(keepOn(w, nw, "wall"));
  }
  for (const r of Array.isArray(v.room) ? v.room.slice(0, LIMIT.room) : []) {
    const pp = (r && Array.isArray(r.p) ? r.p.slice(0, LIMIT.corner) : []).map(pkt).filter(Boolean);
    if (pp.length < 3 || abs(surface(pp)) < 0.25) continue;
    const nr = { id: newItemId(r.id, "r"), nameLabel: text(r.nameLabel), area_id: ident(r.area_id), p: pp, storey: storey(r.storey, iBody(r)) };
    assign(nr, r);
    if (r.noArea === true && !nr.area_id) nr.noArea = true;
    if (nr.area_id && r.areaByName === nr.area_id) nr.areaByName = nr.area_id;   // found by the name and not chosen: room-areas.js
    if (r.ceilHeight != null) nr.ceilHeight = number(r.ceilHeight, 2, 5, p.ceilHeight);
    if (r.floor != null && Number(r.floor)) nr.floor = number(r.floor, -1.5, 1.5, 0);
    if (r.type === "balcony") nr.type = "balcony";
    if (text(r.group)) nr.group = text(r.group);
    if (/^(tile|slate|slate_square|concrete|paint|rug)$/.test(r.floor_mat)) nr.floor_mat = r.floor_mat;
    if (r.floor_colour || r.floors) floorFields(r, nr, pkt);
    if (r.holes) holeFields(r, nr, pkt, LIMIT.corner);
    if (Array.isArray(r.measured) && r.measured.length) nr.measured = r.measured.slice(0, 40);   // read by measure-check.js
    for (const k of ["written", "accepted"]) if (Array.isArray(r[k]) && r[k].length) nr[k] = r[k].slice(0, 40);   // read by measure-source.js
    if (typeof r.size_from === "string" && /^[a-z_]{1,20}$/.test(r.size_from)) nr.size_from = r.size_from;
    p.room.push(keepOn(r, nr, "room"));
  }
  insideRooms(p);
  const vOf = Object.fromEntries(p.wallList.map(w => [w.id, w])), high = [], lean = leanIn(p);
  for (const o of Array.isArray(v.openings) ? v.openings.slice(0, LIMIT.openings) : []) {
    const w = o && vOf[o.wall]; if (!w) continue;
    const type = openingType(o.type), s = OPENING_STD[type], P = type === "free" ? points(o.form) : [], R = P.length > 2 ? cell(P) : null;
    if (R) o.width ??= R.u1 - R.u0, o.height ??= R.v1 - R.v0, o.sill ??= R.v0;
    const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), width = number(o.width, minWidth(type), max(minWidth(type), min(6, L - 2 * EDGE)), s.width);
    if (width > L - 2 * EDGE) continue; const [from, to] = w.arc ? within(w, width) || [L / 2, L / 2] : [width / 2 + EDGE, L - width / 2 - EDGE];   // in a round wall pos is metres along the wall
    const pos = round(number(o.pos, from, to, w.arc ? lengthOf(w) / 2 : L / 2) * 1000) / 1000, leaning = lean?.room(w, pos - width / 2, pos + width / 2), th = leaning == null ? ceilingOf(iBody(w), w.storey) : max(0.35, leaning + 0.05 - footOf(p, w)), height = number(o.height, 0.3, th - 0.05, min(s.height, th - 0.05));
    const sill = doorLik(type) ? 0 : number(o.sill, 0, th - 0.05 - height, min(s.sill, th - 0.05 - height));
    const r2 = x => round(x * 100) / 100, r3 = x => round(x * 1000) / 1000,   // the middle of an opening to the millimetre, so that its edge can be at a whole centimetre
      said = (x, asked) => (type !== "free" && x === Number(asked) ? r3(x) : r2(x));   // what was written is kept to the millimetre. What was made to fit, and a shape with corners, is in whole centimetres
    p.openings.push({ id: newItemId(o.id, "o"), wall: w.id, type, pos, width: said(width, o.width), height: said(height, o.height), sill: said(sill, o.sill),
      hingeSide: o.hingeSide === "peak" || o.hingeSide === "side" ? o.hingeSide : s.hingeSide, out: Number(o.out) === -1 ? -1 : 1, ent: entId(o.ent) });
    const fresh = p.openings[p.openings.length - 1], sp = type === "windowPane" || type === "glazing" ? muntinsOf(o.muntins, s.muntins) : null;
    if (sp) fresh.muntins = sp;
    if (type === "door" && /^(wall|ceiling)$/.test(o.passage)) fresh.passage = o.passage;   // no door in it: open up to the wall above, or all the way up
    const trim = normTrim(o.trim); if (trim) fresh.trim = trim;
    lookFields(o, fresh);
    if (type === "free") fresh.form = formScale(o.form, fresh.width, fresh.height, fresh.sill);
    if (type === "garageDoor") {
      if (o.panels != null) fresh.panels = round(number(o.panels, 1, GATE_MAX.panels, 4));
      if (o.flush === true) fresh.flush = true;
      if (/^(start|end)$/.test(o.lock)) fresh.lock = o.lock;
      const down = r2(number(o.down, 0, GATE_MAX.down, 0)); if (down) fresh.down = down;
    }
    if (o.height != null && !w.arc && leaning == null && wantsUp(p, { type, sill: doorLik(type) ? 0 : o.sill ?? s.sill, height: o.height }, w)) high.push([fresh, w, { height: Number(o.height), sill: Number(o.sill ?? s.sill) || 0 }, o.form]);
    keepOn(o, Object.assign(fresh, sourceFields(o)), "opening");
  }
  for (const [o, w, want, form] of high) {   // when all are there: one that goes up through the floor above must not meet another one there
    const size = tallSize(p, o, w, want); if (!size) continue;
    o.height = round(size.height * 100) / 100; o.sill = round(size.sill * 100) / 100; if (o.type === "free") o.form = formScale(form, o.width, o.height, o.sill);
  }

  for (const u of Array.isArray(v.underlay) ? v.underlay.slice(0, LIMIT.storeys + 1) : []) {
    if (!u || typeof u.media !== "string" || !UL_MEDIA_RE.test(u.media)) continue;
    const vn = u.storey === -1 ? -1 : storey(u.storey), b = round(number(u.b, 0, 4096, 0)), h = round(number(u.h, 0, 4096, 0));
    if (b < 1 || h < 1 || p.underlay.some(x => x.storey === vn)) continue;
    const rotation = ((number(u.rotation, -720, 720, 0) + 180) % 360 + 360) % 360 - 180;
    p.underlay.push({ storey: vn, media: u.media, b, h, x: number(u.x, -LIMIT.coord, LIMIT.coord, 0), z: number(u.z, -LIMIT.coord, LIMIT.coord, 0),
      mpp: number(u.mpp, 1e-4, 1, 0.01), rotation: round(rotation * 10) / 10, op: round(number(u.op, 0.1, 1, 0.5) * 100) / 100, isVisible: u.isVisible !== false, ...(Array.isArray(u.measures) && u.measures.length ? { measures: u.measures.slice(0, 8) } : {}) });   // read by picture-scale.js
  }
  for (const u of p.underlay) { const t = Number(v.underlay.find((x) => x && x.media === u.media && (x.storey === -1 ? -1 : storey(x.storey)) === u.storey)?.thick); if (t >= 0.05 && t <= 1) { u.thick = t; if (v.underlay.some((x) => x && x.media === u.media && x.asPicture === true)) u.asPicture = true; } }   // how thick the walls in the picture are: drawer-exact.js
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
    const xi = pp[i][0], zi = pp[i][1], xj = pp[j][0], zj = pp[j][1];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < (xj - xi) * (p[1] - zi) / (zj - zi) + xi) in_ = !in_;
  }
  return in_;
}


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
  // round a hole in a floor the ring goes the same way in and back, or only just touches itself, and an ear can then lie over the hole
  const all = abs(surface(pp)), wrong = (T) => abs(T.reduce((s, v, i) => s + (i % 3 ? 0 : abs(cross(pp[v], pp[T[i + 1]], pp[T[i + 2]])) / 2), 0) - all), much = 1e-6 * max(1, all);
  if (n > 5 && wrong(out) > much) { const T = trianglesRound(pp); if (T.length && (wrong(T) <= much || (wrong(T) < wrong(out) && new Set(pp.map(String)).size < n))) return T; }
  return out;
}

const drawer = (q, y0, y1) => drawerY(q, y0, y1);
export function drawerY(q, y0, y1) {
  const o = [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]];
  return { p: o.flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: DI.slice() };
}

export function tile(pp, y0, y1) {
  const n = pp.length, t = triangles(pp), p = [], i = [];
  for (const [x, z] of pp) p.push(x, y1, z);
  for (const [x, z] of pp) p.push(x, y0, z);
  i.push(...t, ...t.map(k => k + n));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

// Remove the strip beneath a garage opening from a room's foundation.
// Cutting convex pieces also works for a recessed or diagonal entrance.
function foundation(pp, cuts, bottom, top) {
  let rings = cuts?.length ? convex(pp) : [pp];
  for (const cut of cuts || []) rings = rings.flatMap(ring => {
    const left = [];
    for (const f of cut) {
      const outside = lowerPart(ring, p => -f(p));
      if (outside) left.push(outside);
      ring = lowerPart(ring, f);
      if (!ring) break;
    }
    return left;
  });
  return rings.map(q => ({ m: "concrete", ...tile(q, bottom, top) }));
}

const DRIVE_GAP = 10;   // cm: a garage door that ends this close to the ground reaches the drive
// The floor finish tapers to the structural level at the outer face.
// The sloping foundation starts outside the door. Both are driveable.
// back: a door that itself goes down to the drive has nothing outside it. The floor then ends behind the door, this far from the middle of the wall.
function approach(id, edge, h, foot, floor, back = null) {
  function wedge(name, from, to, bottom, top) {
    const xyz = (i, v, y) => { const [x, z] = edge(i, v); return [x, y, z]; };
    const p = [xyz(0, from, bottom), xyz(1, from, bottom), xyz(1, to, bottom), xyz(0, to, bottom),
      xyz(0, from, top), xyz(1, from, top)].flat();
    const i = [0, 1, 2, 0, 2, 3, 4, 3, 2, 4, 2, 5, 0, 4, 5, 0, 5, 1, 0, 3, 4, 1, 5, 2];
    return { n: name + id, d: [{ m: "concrete", p, i }] };
  }
  if (back != null) return [...(back > 0 ? [wedge("golv_threshold_", 0, back, floor, floor + 4)] : []),
    { n: "sockel_sill_" + id, d: [{ m: "concrete", ...drawerY([edge(0, -h), edge(1, -h), edge(1, back), edge(0, back)], foot, floor) }] }];
  const parts = [wedge("golv_threshold_", 0, h, floor, floor + 4)];
  if (floor > foot) {
    const ramp = wedge("sockel_ramp_", h, h + max(20, (floor - foot) * 3), foot, floor);
    ramp.d.push({ m: "concrete", ...drawerY([edge(0, 0), edge(1, 0), edge(1, h), edge(0, h)], foot, floor) });
    parts.push(ramp);
  }
  return parts;
}

const LAWN_ROUND = { c: "#7ba45a" };   // a drawn lawn goes on outside the plot, a shade lighter: the pale ground made the horizon yellow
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
  if (/^fonsterbrada_/.test(n) && d && d.openingRooms) { const w = Object.keys(d.openingRooms).find(x => d.openingRooms[x].id === n.slice(13)), r = w && d.room.find(q => q.id === d.openingRooms[w].room[0]); return r && r.nameLabel ? say("Window sill in {a}", { a: r.nameLabel }) : say("Window sill"); }
  const o = d && d.openingRooms && Object.hasOwn(d.openingRooms, n) ? d.openingRooms[n] : null; if (!o) return "";
  const [a, b] = o.room.map(id => (d.room.find(r => r.id === id) || {}).nameLabel).filter(Boolean);
  if (o.type === "garageDoor") return a ? say("Garage door in {a}", { a }) : say("Garage door");
  if (!doorLik(o.type)) return a ? say("Window in {a}", { a }) : say("Window");
  return b ? say("Door between {a} and {b}", { a, b }) : a ? say("Door in {a}", { a }) : say("Door");
}

export function planMode(plan) {
  if (plan.round) return plan.round.place;   // a house with round walls stands where its drawing says, and not where the pieces of them would put it
  const alla = [...plan.wallList.flatMap(w => [w.a, w.b]), ...plan.room.flatMap(r => r.p)];
  const xs = alla.map(q => q[0]), zs = alla.map(q => q[1]);
  const bx = alla.length ? [min(...xs), min(...zs), max(...xs), max(...zs)] : [0, 0, 0, 0];
  const [dx, dz] = plan.origin || [DRAWN_CENTRE[0] - (bx[0] + bx[2]) / 2, DRAWN_CENTRE[1] - (bx[1] + bx[3]) / 2];
  return { alla, bx, dx, dz, m: q => [q[0] + dx, q[1] + dz] };
}

export const planParts = p => ({ roof: !!p && !isApartment(p) && ((p.bodyList || []).length > 1 || SLOPING.includes(p.roof) || (p.bodyList || []).some(k => k.roof.panels || k.roof.form === "flat" && (k.roof.parts || []).some(q => q.type === "chimney"))), joist: !!p && p.room.some(r => r.type === "balcony"), mark: !!p && !isApartment(p) && Object.keys(OUTDOOR).some(k => p[k]), neighbour: false });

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

/** The id of the house a source shows, empty for the main house. An example home has the whole house under the same name. */
export const houseId = (source) => (source && typeof source.house === "string" ? source.house : "");
export async function buildHouseEverything(planIn, opt = {}) {
  if (hasSurfaces(planIn)) opt = { ...opt, surf: await import("./surface-build.js") };
  const drawn = normPlan(planIn), bent = drawn.wallList.some(w => w.arc) ? await import("./round-build.js") : null, plan = bent ? bent.roundView(drawn) : drawn;
  const lean = hasTops(plan) ? (await import("./top-build.js")).leaning(plan) : null, looks = hasLooks(plan) ? await import("./door-build.js") : null, tall = plan.openings.some(o => wantsUp(plan, o, plan.wallList.find(w => w.id === o.wall))) ? await import("./tall-build.js") : null, opening = plan.openings.some(newType) ? await import("./opening-build.js") : null;
  const mat = plan.wallList.some(w => w.facade) || plan.room.some(r => r.group || r.floor_mat) ? await import("./planbuild-materials.js") : null, styles = plan.trim || plan.openings.some(o => o.trim) ? await import("./opening-styles.js") : null, d = buildNormalized(plan, { ...opt, opening, mat, styles, looks, tall, lean });
  const part = planParts(plan), rails = part.joist || lofts(plan).length > 0, extra = part.roof || rails ? await import("./planbuild-roof.js") : null;
  if (part.roof && !plan.shell) extra.buildAllRoof(d, plan);
  if (tall) tall.pierce(d, plan, opening);
  if (rails) extra.buildRailings(d, plan);
  if (extra) extra.buildVaults(d, plan);
  if (lean) { lean.vaults(d); lean.cutWalls(d); }
  if (hasEdges(plan) && !plan.shell && !isApartment(plan)) (await import("./edge-build.js")).buildEdges(d, plan, lean);
  if (lean && hasEdges(plan)) lean.cutWalls(d, ["yta_fog_", "tak_fasad_fog_"]);
  if (bent) bent.joinRound(d, plan);
  if (part.mark) (await import("./planbuild-ground.js")).buildGround(d, plan, plan.yard && plan.yard.length ? await (await import("./planbygge-yard.js")).loadYard() : null);
  if (plan.items) d.itemsBuilt = await (await import("./planbygge-items.js")).buildItems(d, plan);
  if (opt.neighbourhood && opt.lat != null) (await import("./planbuild-neighbors.js")).buildNeighbour(d, opt.neighbourhood, { at: d.surroundings.geo.at, lat: Number(opt.lat), lon: Number(opt.lon), north: d.surroundings.geo.north, places: plan.plot && plan.plot.roads, placed: !!drawn.origin });
  return d;
}

/** Without the parts that are fetched. A drawing with round walls is given as roundView() makes it. */
export function buildHouse(planIn, opt = {}) {
  return buildNormalized(planIn?.round ? planIn : normPlan(planIn), opt);
}
function buildNormalized(plan, opt) {
  const holes = new Map();
  for (const o of plan.openings) {
    if (!holes.has(o.wall)) holes.set(o.wall, []);
    holes.get(o.wall).push(o);
  }
  const lgh = isApartment(plan), several = plan.bodyList.length > 1;
  const joist = r => r.type === "balcony", extraMat = {}, level = groundLevel(plan), low = round(level * 100);
  const { bx, dx, dz, m } = planMode(plan), hundred = plan.round ? x => round(x * 1e4) / 100 : x => round(x * 100 + 1e-6), cm = q => [hundred(q[0] + dx), hundred(q[1] + dz)];   // the pieces of a round wall are not in whole centimetres: each would turn a little too much or too little

  const measure = x => { const k = bodyOf(plan, x); return { k, up: riseOf(k, x.storey), H: round(ceilingOf(k, x.storey) * 100) }; };   // up: its floor above the lowest one of the building
  const object = [], groups = { roof: [], wall: [] }, snow = {}, openings = [], ways = [], doorSwings = [], footings = [], gates = {}, outline = new Map(plan.room.map(r => [r, r.p.map(m)]));

  const wallMeasure = (w, k) => {
    const [ax, az] = w.a, [bx_, bz] = w.b, L = hypot(bx_ - ax, bz - az), nx = -(bz - az) / L, nz = (bx_ - ax) / L, out = w.t / 2 + 0.15;
    const atPos = plan.room.filter(r => r.storey === w.storey && r.type !== "balcony" && bodyOf(plan, r) === k
      && [0.2, 0.5, 0.8].some(s => [out, -out].some(d => inside([ax + (bx_ - ax) * s + nx * d, az + (bz - az) * s + nz * d], r.p))));
    const low = atPos.length ? min(...atPos.map(r => r.floor || 0)) : 0, C = ceilingOf(k, w.storey);
    let peak = atPos.length ? max(...atPos.map(r => (r.floor || 0) + (r.ceilHeight || C))) : C;
    if (SLOPING.includes(k.roof.form) && w.storey >= max(...plan.wallList.filter(q => bodyOf(plan, q) === k).map(q => q.storey))) peak = max(peak, C);
    // under a wall upstairs it ends at that floor, also in a room that is open up to the roof: the windows up there are in the other wall
    const at = s => [ax + (bx_ - ax) * s, az + (bz - az) * s], on = (p, q) => { const v = [q.b[0] - q.a[0], q.b[1] - q.a[1]], t = ((p[0] - q.a[0]) * v[0] + (p[1] - q.a[1]) * v[1]) / (v[0] ** 2 + v[1] ** 2); return t > -0.01 && t < 1.01 && hypot(p[0] - q.a[0] - v[0] * t, p[1] - q.a[1] - v[1] * t) < 0.06; };
    const leaning = opt.lean?.most(w); if (leaning != null) return { low, H: round((leaning - low) * 100) };
    if (peak > C + SLAB && [0.1, 0.5, 0.9].every(s => plan.wallList.some(q => q.storey === w.storey + 1 && bodyOf(plan, q) === k && on(at(s), q)))) peak = C + SLAB;
    return { low, H: round((peak - low) * 100) };
  };
  const r3 = x => round(x * 1000) / 1000;
  // An outer wall upstairs reaches down over the edge of its floor, to the top of the wall below. In cm; under 50, or the wall counts as one of the storey below (floors.js).
  const skirt = (w, k, low) => {
    const [ax, az] = w.a, [bx_, bz] = w.b, L = hypot(bx_ - ax, bz - az), out = w.t / 2 + 0.15, nx = -(bz - az) / L * out, nz = (bx_ - ax) / L * out;
    if (!w.storey || k.open) return 0;
    const near = (storey, d) => plan.room.filter(r => r.storey === storey && r.type !== "balcony" && bodyOf(plan, r) === k && [0.2, 0.5, 0.8].some(s => inside([ax + (bx_ - ax) * s + nx * d, az + (bz - az) * s + nz * d], r.p)));
    // beside a loft there is no room on either side up here: then the room below says which walls are outer walls
    const s = near(w.storey, 1).length || near(w.storey, -1).length ? w.storey : w.storey - 1;
    if (!near(s, 1).length === !near(s, -1).length) return 0;
    const C = ceilingOf(k, w.storey - 1), under = [1, -1].flatMap(d => near(w.storey - 1, d)), top = under.length ? max(...under.map(r => (r.floor || 0) + (r.ceilHeight || C))) : C;
    return max(0, min(45, round((C + SLAB + low - top) * 100)));
  };

  const edge = lgh ? 2 : 8;
  const tp = ((plan.plot && plan.plot.p) || []).filter(q => q && abs(q[0]) <= LIMIT.coord && abs(q[1]) <= LIMIT.coord), frame = [...bx];
  for (const [x, z] of tp.length > 2 ? tp : []) { frame[0] = min(frame[0], x); frame[1] = min(frame[1], z); frame[2] = max(frame[2], x); frame[3] = max(frame[3], z); }
  const k2 = tp.length > 2 ? 2 : edge, plot = [frame[0] + dx - k2, frame[1] + dz - k2, frame[2] + dx + k2, frame[3] + dz + k2].map(v => round(v * 100) / 100);
  const T = plot.map(v => round(v * 100));
  if (!lgh) {
    object.push({ n: "ground_plot", d: [{ m: "mark", ...drawer([[T[0], T[1]], [T[0], T[3]], [T[2], T[3]], [T[2], T[1]]], low - 2, low) }] });
    snow.ground_plot = "#e6eefa";
  }

  const beaconOf = w => { const [ax, az] = m(w.a), [bx_, bz] = m(w.b), L = hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / L, uz = (bz - az) / L;
    const at = (s, k) => { const t = w.cut ? s + askew(w, L, s, k) : s; return [ax + ux * t, az + uz * t]; };
    return (s0, s1, k) => { const ex = -uz * k / 2, ez = ux * k / 2, A = at(s0, k / 2), A2 = at(s0, -k / 2), B2 = at(s1, -k / 2), B = at(s1, k / 2);
      return [[A[0] + ex, A[1] + ez], [A2[0] - ex, A2[1] - ez], [B2[0] - ex, B2[1] - ez], [B[0] + ex, B[1] + ez]].map(v => v.map(hundred)); }; };
  const gateCuts = new Map(), grade = low || 0;
  const passing = opt.tall ? opt.tall.through(plan) : new Map();   // the windows of the floors below, in the walls they go up through
  const meets = wallMeets(plan, holes, { sideOf: w => opt.mat ? opt.mat.outerSide(w, plan.room) : 0, skip: w => !!(w.glass && opt.looks && w.side !== "neighbour") || !!measure(w).k.open,
    span: w => { const { k, up } = measure(w), { low, H } = wallMeasure(w, k), y = round((k.floor + low + up) * 100); return [y - skirt(w, k, low), y + H]; } });
  const lightWalls = [];
  for (const w of plan.wallList) {
    const [ax, az] = m(w.a), [bx_, bz] = m(w.b), L = hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / L, uz = (bz - az) / L, h = w.t / 2;
    const { k, up } = measure(w), { low, H } = wallMeasure(w, k), Y = round((k.floor + low + up) * 100), drawer = (q, y0, y1) => drawerY(q, y0 + Y, y1 + Y);

    const beacon = beaconOf(w), below = passing.get(w.id) || [], down = skirt(w, k, low), up_ = opt.tall ? opt.tall.cuts(k, w.storey) : [], tall = new Set(opt.tall && !opt.lean?.cells(w) ? (holes.get(w.id) || []).filter(o => opt.tall.wantsUp(plan, o, w)) : []);

    const hole = (holes.get(w.id) || []).filter(o => !(w.side === "neighbour" && !doorLik(o.type))).sort((a, b) => a.pos - b.pos);
    if (!k.open && !w.glass && H >= 120) {
      let from = 0;
      const solid = to => {
        if (to > from) for (const [a, b, y] of opt.lean?.steps(w, from, to) || [[from, to]]) lightWalls.push([ax + ux * a, az + uz * a, ax + ux * b, az + uz * b, Y / 100, y == null ? (Y + H) / 100 : k.floor + up + y]);
      };
      for (const o of hole) if (doorLik(o.type) || o.sill === 0) {
        solid(o.pos - o.width / 2);
        from = max(from, o.pos + o.width / 2);
      }
      solid(L);
    }
    const meet = meets(w), { ends: [start, end], core } = meet, parts = [], stands = { a: [ax, az], u: [ux, uz], Y, material: extraMat }; let s = start;
    const entrances = [];
    const gw = w.glass && opt.looks && !k.open ? opt.looks.glassWall(plan, w, hole, H, stands) : null;
    for (const o of below.length ? [...hole, ...below.map(x => ({ pos: (x.s0 + x.s1) / 2, x }))].sort((a, b) => a.pos - b.pos) : hole) {
      if (o.x) {   // a hole from below: nothing of the wall there, but what is over the window
        const { s0, s1, y1: top, o: from, w: q } = o.x, y1 = round(top * 100);
        if (y1 > 0) { if (s0 > s + 0.001) parts.push(drawer(beacon(s, s0, w.t), 0, H)); if (y1 < H) parts.push(drawer(beacon(s0, s1, w.t), y1, H)); s = max(s, s1); }
        else if (down && y1 > -down) parts.push(drawer(beacon(s0, s1, w.t), y1, 0));
        if (from.type === "free" && opt.opening) { const K = measure(q), foot = wallMeasure(q, K.k).low, a = from.pos - from.width / 2; parts.push(...opt.tall.between(opt.opening.buildOpening(from, { s0: a, s1: a + from.width, y0: round(from.sill * 100), y1: round((from.sill + from.height) * 100), Y: round((K.k.floor + foot + K.up) * 100), t: w.t, beacon: beaconOf(q), out: from.out }).wallPieces, Y - down, Y + H)); }
        continue;
      }
      const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, y0 = min(H, round(o.sill * 100)), y1 = o.passage === "ceiling" ? H : min(H, round((o.sill + o.height) * 100)), high = tall.has(o) ? max(y1, round((o.sill + o.height) * 100)) : y1, foot = tall.has(o) ? round(o.sill * 100) : y0;   // high: the top of the window, where it goes on in the wall above. foot: its bottom, which can be over the ceiling in a gable
      if (s0 > s + 0.001) parts.push(drawer(beacon(s, s0, w.t), 0, H));
      if (y0 > 0) parts.push(drawer(beacon(s0, s1, w.t), 0, y0));
      if (y1 < H) parts.push(drawer(beacon(s0, s1, w.t), y1, H));
      s = max(s, s1);

      const past = max(0.3, h + 0.15), roomAt = s => plan.room.some(r => r.storey === w.storey && inside([ax + ux * o.pos - uz * past * s, az + uz * o.pos + ux * past * s], outline.get(r)));
      const outside = roomAt(1) === roomAt(-1) ? o.out : roomAt(1) ? -1 : 1;   // the side of the wall without a room
      if (o.type === "garageDoor" && !w.storey && !lgh && !k.open && roomAt(1) !== roomAt(-1) && Y >= grade) {
        const nx = -uz * outside, nz = ux * outside, depth = round(h * 100);
        const point = (s, v) => [round((ax + ux * s) * 100 + nx * v), round((az + uz * s) * 100 + nz * v)];
        const along = ([x, z]) => (x - ax * 100) * ux + (z - az * 100) * uz;
        const across = ([x, z]) => (x - ax * 100) * nx + (z - az * 100) * nz;
        const cut = [p => s0 * 100 - along(p), p => along(p) - s1 * 100, p => -depth - across(p), p => across(p) - depth];
        const centre = point(o.pos, -depth - 15).map(v => v / 100);
        for (const [r, ring] of outline) if (!r.storey && inside(centre, ring))
          gateCuts.set(r, [...(gateCuts.get(r) || []), cut]);
        entrances.push([s0, s1]);
        object.push(...approach(o.id, (end, v) => point(end ? s1 : s0, v), depth, grade, Y,
          Y > grade && o.down && o.down * 100 >= Y - grade - DRIVE_GAP ? (o.flush ? depth - 7 : -3) : null));
      }
      const door = doorLik(o.type), fresh = opt.opening && newType(o) && opt.opening.buildOpening(o, { s0, s1, y0: foot, y1: high, Y, t: w.t, beacon, out: o.out, outside });
      const bn = fresh ? fresh.nameLabel : (door ? "dorr_" : "fonster_") + o.id;
      const g = fresh || { wallPieces: [], slide: 0, object: o.passage ? [] : [{ n: bn, d: [{ m: door ? "door" : "glass", ...drawer(beacon(s0 + 0.01, s1 - 0.01, door ? 0.04 : 0.02), foot + (door ? 1 : 0), high - 1) }] }] };
      if (fresh) Object.assign(extraMat, opt.opening.OPENING_MAT);
      if (opt.looks && (o.look || o.frame_colour)) for (const x of opt.looks.dress(g, o, { s0, s1, y0: foot, y1: high, t: w.t, out: o.out, outer: roomAt(1) !== roomAt(-1) }, stands)) { if (high > y1) x.d = opt.tall.split(x.d, up_); object.push(x); (w.storey ? groups.roof : groups.wall).push(x.n); }
      parts.push(...(high > y1 ? opt.tall.between(g.wallPieces, -Infinity, Y + H) : g.wallPieces));
      if (high > y1) for (const x of g.object) x.d = opt.tall.split(x.d, up_);
      (w.storey ? groups.roof : groups.wall).push(...g.object.map(x => x.n));
      object.push(...g.object);
      const nU = [-uz * o.out, ux * o.out];
      const reach = max(0.3, h + 0.15), cx = ax + ux * o.pos, cz = az + uz * o.pos;
      ways.push({ id: o.id, type: o.type, names: g.object.map(x => x.n), glass: g.object.filter(x => x.d.some(p => isGlass(extraMat[p.m] ? extraMat : MATERIAL, p))).map(x => x.n),
        sides: [1, -1].map(s => plan.room.filter(r => r.storey === w.storey && inside([cx - uz * reach * s, cz + ux * reach * s], outline.get(r)))) });
      if (o.passage) continue;
      const turned = o.handle === "start";   // the hinges are on the other side
      // How every door opens, also one without a sensor: a its hinge (a sliding door goes towards a), b its other end, n the side it opens to. For the drawing on paper.
      if (door) { const [a, b] = [s0, s1].map(v => [r3(ax + ux * v), r3(az + uz * v)]); doorSwings.push({ id: o.id, name: bn, type: o.type, storey: w.storey, t: w.t, a: turned ? b : a, b: turned ? a : b, n: nU.map(r3) }); }
      if (o.ent && o.type === "garageDoor") gates[o.ent] = bn;
      else if (o.ent) openings.push({ ent: o.ent, object: [bn], door, hingeSide: g.slide ? "slide" : door ? "side" : o.hingeSide, axisLine: abs(ux) >= abs(uz) ? "x" : "z", out: 1,
        led: { p: [r3(ax + ux * (turned ? s1 : s0)), r3(az + uz * (turned ? s1 : s0))], u: [r3(ux), r3(uz)].map(v => turned ? -v : v), n: [r3(nU[0]), r3(nU[1])], b: r3(g.slide || o.width) },
        ...(o.type === "windowPane" || o.type === "free" ? { sash: { ...(o.frame_colour ? { c: o.frame_colour } : {}), ...(o.type === "free" ? { form: o.form.map(([u, v]) => [r3(u), r3((Y + min(high, v * 100)) / 100)]) } : {}) } } : {}) });   // it has no frame of its own: open-surface.js draws one while it is open
    }
    // The room's own foundation ends at the inside of the wall, so an outer wall stands on one of its own out to the facade. Not under a garage door: the drive goes in there.
    // Between two rooms with a step in the floor, as at a garage that lies lower, the higher floor shows its side: the wall stands on a foundation there too.
    const footAt = (s, d) => { const r = plan.room.find(r => !r.storey && !joist(r) && inside([ax + ux * L * s - uz * (h + 0.15) * d, az + uz * L * s + ux * (h + 0.15) * d], outline.get(r))); return r ? bodyOf(plan, r).floor + (r.floor || 0) : null; };
    const outer = !w.storey && !lgh && !k.open && [0.1, 0.5, 0.9].some(s => { const a = footAt(s, 1), b = footAt(s, -1); return (a === null) !== (b === null) || a !== null && abs(a - b) > 0.05; });
    if ((entrances.length || outer) && Y > grade) {
      const supports = [], first = (p, edge) => footings.find(v => v.grade === grade && v.Y === Y && abs(v.ux * ux + v.uz * uz) < 0.01 && [[v.a, v.from], [v.b, v.to]].some(([q, there]) => there && hypot(q[0] - p[0], q[1] - p[1]) < 0.01) && abs(edge) < v.t + 0.3);
      // In a corner the foundation that came first has it all. Two in the same place would flicker.
      const s0 = first(w.a, start), s1 = first(w.b, end - L), low = s0 ? max(start, s0.t / 2) : start, high = s1 ? min(end, L - s1.t / 2) : end;
      let at = low;
      for (const [from, to] of [...entrances, [high, high]]) {
        if (min(from, high) > at + .001) supports.push({ m: "concrete", ...drawerY(beacon(at, min(from, high), w.t), grade, Y) });
        at = max(at, to);
      }
      footings.push({ a: w.a, b: w.b, t: w.t, ux, uz, grade, Y, from: !entrances.some(([x]) => x <= start + 0.01), to: !entrances.some(([, x]) => x >= end - 0.01) });
      if (supports.length) object.push({ n: "sockel_wall_" + w.id, d: supports });
    }
    if (end > s + 0.001) parts.push(drawer(beacon(s, end, w.t), 0, H));
    if (gw) {
      parts.length = 0; const n = gw.glass && gw.glass.n, past = max(0.3, h + 0.15);
      if (n) { object.push(gw.glass); (w.storey ? groups.roof : groups.wall).push(n); ways.push({ id: w.id, type: "glazing", names: [n], glass: [n], sides: [1, -1].map(s => plan.room.filter(r => r.storey === w.storey && inside([ax + ux * L / 2 - uz * past * s, az + uz * L / 2 + ux * past * s], outline.get(r)))) }); }
    }
    if (down) { let s = start; for (const x of below) { if (x.s0 > s + 0.001) parts.push(drawer(beacon(s, x.s0, w.t), -down, 0)); s = max(s, x.s1); } if (end > s + 0.001) parts.push(drawer(beacon(s, end, w.t), -down, 0)); }
    if (k.open) parts.splice(0, parts.length, drawer(beacon(-0.06, 0.06, 0.12), 0, H), drawer(beacon(L - 0.06, L + 0.06, 0.12), 0, H));
    const sides = w.inside && opt.surf && !gw && !k.open && opt.surf.insideOf(w, parts, plan, { ends: w.cut ? [min(...[h, -h].map(o => start + askew(w, L, start, o))), max(...[h, -h].map(o => end + askew(w, L, end, o)))] : [start, end], m, a: [ax, az], u: [ux, uz], base: r => (bodyOf(plan, r).floor + (r.floor || 0) + measure(r).up) * 100, extraMat });
    if (sides) { object.push(sides); (w.storey ? groups.roof : groups.wall).push(sides.n); }
    const n = "vagg_" + w.id;
    const vm = w.side === "neighbour" ? "neighbour" : w.facade && opt.mat ? opt.mat.facade(w, extraMat) : "wall";
    if (vm === "neighbour") extraMat.neighbour = { c: "#c9c2b6" };
    const trim = w.facade === "panel" && w.side !== "neighbour" && opt.mat ? opt.mat.battens(w, parts, [ax, az], [ux, uz], h, p => plan.room.some(r => r.storey === w.storey && inside(p, outline.get(r))), extraMat) : [];
    const pieces = w.facade && vm !== "neighbour" && opt.mat ? opt.mat.skin(w, parts, vm, opt.mat.outerSide(w, plan.room), [ax, az], [ux, uz], L, core) : parts.map(d => ({ m: vm, ...d }));
    // core: the wall without its facade. The skin stops short in the corners, and what looks for something in the way (rays.js) must meet the same wall whatever it is dressed in, and whichever fills the corner.
    object.push({ n, d: [...pieces, ...trim, ...(gw ? gw.d : [])], ...((w.facade && vm !== "neighbour" && opt.mat || meet.short) && !gw ? { core: meet.whole(parts, [ax, az], [ux, uz]).map(d => ({ m: "wall", ...d })) } : {}) });
    (w.storey ? groups.roof : groups.wall).push(n);
    if (opt.styles && !gw && !k.open) {   // the window sills are in no group on the ground floor: things can stand on them
      const up = tall.size ? max(H / 100, ...[...tall].map(o => o.sill + o.height + 0.3)) : H / 100, holes = up > H / 100 ? hole.map(o => o.passage === "ceiling" ? { ...o, passage: "wall", height: H / 100 } : o) : hole;
      const s = opt.styles.wallTrim(plan, w, holes, { a: [ax, az], u: [ux, uz], y: Y / 100, H: up }), around = [...(s.casing ? [s.casing] : []), ...s.boards];
      if (up > H / 100) for (const x of around) x.d = opt.tall.split(x.d, up_);
      object.push(...around); Object.assign(extraMat, s.material);
      for (const x of around) if (w.storey) groups.roof.push(x.n); else if (x === s.casing) groups.wall.push(x.n);
    }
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
    const { k, up: rise, H } = measure(r), lift = k.floor + (r.floor || 0);
    const pp = ringOf(r).map(cm), nameLabel = r.nameLabel || say("Room {n}", { n: i + 1 }), floor = "golv_" + r.id, Y = round((lift + rise) * 100), mm = ringOf(r).map(m);
    if (!r.storey && !lgh && !joist(r) && round(lift * 100) > low) object.push({ n: "sockel_" + r.id, d: foundation(pp, gateCuts.get(r), low, Y) });
    if (joist(r)) object.push({ n: floor, d: [{ m: "concrete", ...tile(pp, Y - 18, Y + 2) }] });
    else {
      const y0 = r.storey || lgh ? Y - 26 : Y, whole = { m: opt.mat ? opt.mat.floor(r, extraMat) : "floor", ...tile(pp, y0, Y + 4) };
      object.push({ n: floor, d: opt.surf ? opt.surf.floorOf(r.holes ? { ...r, p: ringOf(r) } : r, whole, { cm: q => [(q[0] + dx) * 100, (q[1] + dz) * 100], y0, y1: Y + 4, extraMat }) : [whole] });
    }
    if (r.storey) groups.roof.push(floor);

    const peakV = max(0, ...plan.wallList.filter(w => bodyOf(plan, w) === k).map(w => w.storey));
    // a flat roof lies where nothing is built over the room: over all of it, over a part, or higher up where it is open to the floor above
    if (!joist(r) && !lgh && (k.roof.form === "flat" || SLOPING.includes(k.roof.form))) for (const { storey, rings } of openAbove(plan, r)) {
      if (storey >= peakV && (k.roof.form !== "flat" || k.roof.panels)) continue;
      const leaning = opt.lean?.rooms.has(r.id) && storey === r.storey, own = opt.lean && !leaning ? rings.filter(R => !opt.lean.roomOver(k, storey, [0, 1].map(e => R.reduce((s, q) => s + q[e], 0) / R.length))) : rings; if (!own.length) continue;   // under a room upstairs whose ceiling leans the roof is that one
      const n = "tak_" + r.id + (storey > r.storey ? "_up" + storey : ""), Ht = storey > r.storey ? round(riseOf(k, storey, r.storey) * 100 - (r.floor || 0) * 100) + round(ceilingOf(k, storey) * 100) : r.ceilHeight ? round(r.ceilHeight * 100) : H, up = round(100 * (k.roof.form === "flat" && k.roof.up || FLAT_UP)), mt = roofMaterial(k, extraMat);
      object.push({ n, d: leaning ? [{ m: mt, ...opt.lean.lid(r, round((k.floor + rise) * 100), up / 100) }] : own.map(R => ({ m: mt, ...tile(R.map(cm), Y + Ht, Y + Ht + up) })) }); groups.roof.push(n); snow[n] = "#f4f8fd";
    }
    const rx = mm.map(q => q[0]), rz = mm.map(q => q[1]);
    const box = [min(...rx), min(...rz), max(...rx), max(...rz)].map(v => round(v * 100) / 100);

    const windowPane = outdoors(r) ? [] : ways.filter(f => !f.inner && f.sides.some(s => s.includes(r))).flatMap(f => f.glass);
    room.push({ id: r.id, nameLabel, floor, box, poly: mm, ...(holesOf(r).length ? { whole: r.p.map(m), holes: r.holes.map(h => h.p.map(m)) } : {}), storey: r.storey, y: r3(lift + rise), ceilHeight: r.ceilHeight || ceilingOf(k, r.storey), ...(several ? { body: k.id } : {}), light: [], windowPane, heat: null, ...(joist(r) ? { type: "balcony", outdoor: true } : {}) });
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
    ceilHeight: plan.ceilHeight, material: Object.assign({}, MATERIAL, (lgh || (plan.mark || []).some(m => m.sort === "grass")) && { mark: LAWN_ROUND }, extraMat), object, groups, room, roomGroups, regions,
    lightWalls, lamps: [], hooks: { sensors: {}, car: {}, garageDoor: {}, lampObject: {} }, snow, outdoorLamps: [], openings, openingRooms, doorSwings,
    entityList: { garageDoor: gates }, mark: lgh ? { level: 0, plot, visible: false } : { level, plot }, tree: [], always: {}, lamps_not: [], seasonal: {},
    clickable: Object.fromEntries([...openings.filter((o) => o.ent).flatMap((o) => o.object.map((n) => [n, o.ent])), ...Object.entries(gates).map(([ent, n]) => [n, ent])]),   // a tap on a gate, a door or a window is about that, not about the room behind it
    tv: [], music: [], zigbee, network: { start: {} },
    surroundings: { neighbours: plan.surroundings?.neighbours || [], roads: plan.surroundings?.roads || [], geo: { lat: told(opt.lat) ?? 59.33, lon: told(opt.lon) ?? 18.07, north: [round(Math.sin(v) * 1e4) / 1e4, round(-Math.cos(v) * 1e4) / 1e4], source: "Drawn in the drawing tool", ...(!plan.origin || plan.kept?.home ? { at: homePoint(plan) } : {}) } },
  };
  if (plan.bodyList[0].ceilings) { const k = plan.bodyList[0]; out.storeyLevels = Array.from({ length: k.storeys + 1 }, (_, s) => r3(k.floor + riseOf(k, s))); }   // the floors of the house, and where the next one would lie
  if (plan.shell) dress(out, plan, { dx, dz });
  if (lgh) {
    Object.assign(out, { type: "apartment", building: { type: "apartment", tr: plan.building.tr } });
    const b = extent(out); Object.assign(out.surroundings, { level: flatStreet(plan.building.tr, plan.ceilHeight), own: [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]] });
  }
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
