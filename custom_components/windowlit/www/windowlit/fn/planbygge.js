// Husritaren (GENOMGANG #6, delsteg 6a): planritningen i HA och generatorn som gör om den till hus.json-formatet i webbläsaren.
// Ingenting körs på CT 102 – ett ritat hus byggs i kortet. originalhusets hus byggs som förut i Python; för det sparar
// ritningen bara ändrad områdeskoppling (omraden), och rummens namn ligger i den gemensamma namnkällan sg_namn.
//
// Lagring: frontend system data "sg_planritning" (i HUS_NYCKLAR → följer med tvillingfilen). Meter, x öster, z söder.
//   { v: 1, namn, anvand: bool,          // anvand = det ritade huset visas i 3D i stället för hus.json (alla skärmar)
//     norr: grader,                      // norr medurs från "uppåt" på ritningen (0 = uppåt är norr)
//     tak: "platt" | "inget", takhojd: m,
//     vaggar: [{ id, a: [x, z], b: [x, z], t: m }],
//     rum: [{ id, namn, area_id, p: [[x, z], …] }],
//     oppningar: [{ id, vagg, typ: "dorr"|"fonster", pos, bredd, hojd, brost, hang: "sida"|"topp", ut: 1|-1, ent }],
//       pos = meter från väggens början (a) till öppningens mitt; brost = bröstningshöjd (dörr 0); ut = sidan bladet öppnas åt
//       (1 = höger om väggen sett uppifrån från a mot b, -1 = vänster); ent = magnetsensor i HA (valfri) – då öppnas bladet i 3D när den är på
//     omraden: { area_id: rum_id },      // bara för hus.json-modellen: ändrad koppling HA-område → rum (ersätter modellens)
//     byggnad: { typ: "villa"|"lagenhet", tr } }   // LG-1 (PLAN-LAGENHET): saknas → villa, tr 0 (trappor upp, lägsta planet)
//   vaggar[].sida: "ute"|"granne"|"inne" (saknas = auto, som förut); rum[].typ: "balkong" (saknas = vanligt rum)
// v2 (HB-1, DESIGN-HUSBYGGE-P1 avsnitt 1): kroppar (byggnader) med egna våningar, takhöjd, golv och tak. k1 speglar planens
// tak/taklutning/nock/takhojd/vaningar (planens fält vinner). Det som SPARAS har engelska namn (planTillLagring) så länge
// planen har något v2-fält; en plan utan det sparas som v1, precis som förut. I minnet används alltid de svenska namnen.
// Översättningen ligger i planbygge-format.js (lat): läs med lasPlan() och skriv med formen planForm.
// Namn för hus.json-rummen (sg_namn): "rum:<rumsgrupp>" (det som syns i knapparna) och "rumdel:<rum>" (delarna i en grupp).

import { OPENING_STD, openingType, doorLik, minWidth, formScale, points, cell, muntinsOf } from "./opp-typ.js";
export const PLAN_KEY = "sg_planritning";
export const UL_MEDIA_RE = /^media-source:\/\/media_source\/local\/sgytor\/underlag_[A-Za-z0-9_-]{1,60}\.jpg$/;
export const LIMIT = { bodyList: 12, storeys: 4, wallList: 400, room: 100, corner: 64, coord: 200, nameLabel: 60, openings: 300 };
export { OPENING_STD };
const EDGE = 0.05;   // minsta avstånd (m) mellan en öppning och väggens ände eller en annan öppning
const MIDDLE = [10.4, -0.6];   // kortets fasta husmitt (MITT i sg-hus-3d.js): kameran, solen och vyerna utgår från den

const number = (v, min, max, std) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : std; };
const pkt = (p) => Array.isArray(p) && p.length === 2 && p.every((x) => Number.isFinite(Number(x))) && p.every((x) => Math.abs(Number(x)) <= LIMIT.coord)
  ? [Math.round(Number(p[0]) * 100) / 100, Math.round(Number(p[1]) * 100) / 100] : null;
const ident = (v) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : null);
const entId = (v) => (typeof v === "string" && /^[a-z_]+\.[\w]{1,80}$/.test(v) ? v : null);
const text = (v) => String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, "").trim().slice(0, LIMIT.nameLabel);

export const ROOF_SHAPES = ["flat", "gableRoof", "hipRoof", "monoPitch", "none"];
const BODY_TYPES = ["house", "garage", "shed", "carport", "extension", "patioRoof"];
export const OUTDOOR = { plot: 0, mark: 200, deck: 20, lines: 100, tree: 300, height: 64, beds: 100 };   // utomhusdelarna (byggs i planbygge-mark.js, P3)

function normRoof(t) {
  const u = { form: ROOF_SHAPES.includes(t.form) ? t.form : "flat", slope: Math.round(number(t.slope, 5, 50, 27)), ridge: t.ridge === "x" || t.ridge === "z" ? t.ridge : "auto",
    slopeDir: [90, 180, 270].includes(t.slopeDir) ? t.slopeDir : 0, eaves: number(t.eaves, 0, 1, 0.3) };
  if (/^#[0-9a-f]{6}$/i.test(t.colour)) u.colour = t.colour;
  if (Array.isArray(t.parts) && t.parts.length) u.parts = t.parts.slice(0, 12).filter((d) => d && typeof d === "object");   // valideras där de byggs (planbygge-tak.js)
  return u;
}
export function normBody(k, id) {
  const type = BODY_TYPES.includes(k.type) ? k.type : "house";
  const u = { id, nameLabel: text(k.nameLabel), type, storeys: Math.round(number(k.storeys, 1, LIMIT.storeys, 1)), ceilHeight: number(k.ceilHeight, 2, 5, 2.4), floor: number(k.floor, -3, 3, 0),
    roof: normRoof(k.roof && typeof k.roof === "object" ? k.roof : {}) };
  if (k.open === true) u.open = true;
  return u;
}
export const bodyOf = (p, x) => (x && x.body && (p.bodyList || []).find((k) => k.id === x.body)) || (p.bodyList || [])[0];

export function emptyPlan() {
  return { v: 1, nameLabel: "", use: false, north: 0, roof: "flat", roofPitch: 27, ridge: "auto", ceilHeight: 2.4, storeys: 1, wallList: [], room: [], openings: [], underlay: [], regions: null, building: { type: "villa", tr: 0 } };
}
export const SIDES = ["auto", "outdoor", "neighbour", "indoor"];
export const isApartment = (p) => !!(p && p.building && p.building.type === "apartment");

// läser vad som helst ur lagringen och ger en giltig plan (okända fält och trasiga poster tas bort)
export function normPlan(v) {
  const p = emptyPlan();
  if (!v || typeof v !== "object") { p.bodyList = [normBody({}, "k1")]; return p; }
  // huvudbyggnaden: planens egna fält vinner över k1:s (ritaren ändrar dem), saknas de (lagrad v2) gäller k1:s
  const kr = (Array.isArray(v.bodyList) ? v.bodyList : []).filter((k) => k && typeof k === "object").slice(0, LIMIT.bodyList);
  const r1 = kr[0] || {}, t1 = r1.roof || {}, f = { roof: v.roof ?? t1.form, roofPitch: v.roofPitch ?? t1.slope, ridge: v.ridge ?? t1.ridge, ceilHeight: v.ceilHeight ?? r1.ceilHeight, storeys: v.storeys ?? r1.storeys };
  p.nameLabel = text(v.nameLabel);
  p.use = v.use === true;
  p.north = ((number(v.north, -720, 720, 0) % 360) + 360) % 360;
  p.roof = ROOF_SHAPES.includes(f.roof) ? f.roof : "flat";
  p.roofPitch = Math.round(number(f.roofPitch, 5, 50, 27));
  p.ridge = f.ridge === "x" || f.ridge === "z" ? f.ridge : "auto";
  p.ceilHeight = number(f.ceilHeight, 2, 5, 2.4);
  p.storeys = Math.round(number(f.storeys, 1, LIMIT.storeys, 1));
  const bg = v.building && typeof v.building === "object" ? v.building : {};
  p.building = { type: bg.type === "apartment" ? "apartment" : "villa", tr: Math.round(number(bg.tr, 0, 60, 0)) };
  const ksett = new Set(["k1"]);
  p.bodyList = [normBody({ ...r1, storeys: p.storeys, ceilHeight: p.ceilHeight, roof: { ...t1, form: p.roof, slope: p.roofPitch, ridge: p.ridge } }, "k1")];
  for (const k of kr.slice(1)) { const id = ident(k.id); if (id && !ksett.has(id)) { ksett.add(id); p.bodyList.push(normBody(k, id)); } }
  const iBody = (x) => (x.body !== "k1" && p.bodyList.find((k) => k.id === x.body)) || p.bodyList[0];   // okänd byggnad → k1
  const assign = (fresh, x) => { if (iBody(x).id !== "k1") fresh.body = x.body; };
  const maxStorey = Math.max(...p.bodyList.map((k) => k.storeys));
  const storey = (x, k) => Math.round(number(x, 0, (k ? k.storeys : maxStorey) - 1, 0));   // våning 0 = botten
  const sett = new Set();
  const newItemId = (id, pre) => { let x = ident(id); if (!x || sett.has(x)) { let i = sett.size + 1; while (sett.has(pre + i)) i++; x = pre + i; } sett.add(x); return x; };
  for (const w of Array.isArray(v.wallList) ? v.wallList.slice(0, LIMIT.wallList) : []) {
    const a = w && pkt(w.a), b = w && pkt(w.b);
    if (!a || !b || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05) continue;
    const nw = { id: newItemId(w.id, "v"), a, b, t: number(w.t, 0.05, 1, 0.15), storey: storey(w.storey, iBody(w)) };
    assign(nw, w);
    if (/^(panel|brick|puts|stone)$/.test(w.facade)) { nw.facade = w.facade; if (/^#[0-9a-f]{6}$/i.test(w.colour)) nw.colour = w.colour.toLowerCase(); }   // P5c
    if (SIDES.includes(w.side) && w.side !== "auto") nw.side = w.side;   // auto skrivs inte: en gammal ritning ser likadan ut
    p.wallList.push(nw);
  }
  for (const r of Array.isArray(v.room) ? v.room.slice(0, LIMIT.room) : []) {
    const pp = (r && Array.isArray(r.p) ? r.p.slice(0, LIMIT.corner) : []).map(pkt).filter(Boolean);
    if (pp.length < 3 || Math.abs(surface(pp)) < 0.25) continue;
    const nr = { id: newItemId(r.id, "r"), nameLabel: text(r.nameLabel), area_id: ident(r.area_id), p: pp, storey: storey(r.storey, iBody(r)) };
    assign(nr, r);
    if (r.ceilHeight != null) nr.ceilHeight = number(r.ceilHeight, 2, 5, p.ceilHeight);
    if (r.floor != null && Number(r.floor)) nr.floor = number(r.floor, -1.5, 1.5, 0);
    if (r.type === "balcony") nr.type = "balcony";
    if (text(r.group)) nr.group = text(r.group);   // P5c (planbygge-mat.js)
    if (/^(tile|concrete|rug)$/.test(r.floor_mat)) nr.floor_mat = r.floor_mat;
    p.room.push(nr);
  }
  const vOf = Object.fromEntries(p.wallList.map((w) => [w.id, w]));
  for (const o of Array.isArray(v.openings) ? v.openings.slice(0, LIMIT.openings) : []) {
    const w = o && vOf[o.wall]; if (!w) continue;   // väggen borttagen → öppningen följer med
    const type = openingType(o.type), s = OPENING_STD[type], P = type === "free" ? points(o.form) : [], R = P.length > 2 ? cell(P) : null;
    if (R) o.width ??= R.u1 - R.u0, o.height ??= R.v1 - R.v0, o.sill ??= R.v0;
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), width = number(o.width, minWidth(type), Math.max(minWidth(type), Math.min(6, L - 2 * EDGE)), s.width);
    if (width > L - 2 * EDGE) continue;   // väggen är för kort för en öppning
    const th = iBody(w).ceilHeight, height = number(o.height, 0.3, th - 0.05, Math.min(s.height, th - 0.05));
    const sill = doorLik(type) ? 0 : number(o.sill, 0, th - 0.05 - height, Math.min(s.sill, th - 0.05 - height));
    const r2 = (x) => Math.round(x * 100) / 100;
    p.openings.push({ id: newItemId(o.id, "o"), wall: w.id, type, pos: r2(number(o.pos, width / 2 + EDGE, L - width / 2 - EDGE, L / 2)), width: r2(width), height: r2(height), sill: r2(sill),
      hingeSide: o.hingeSide === "peak" || o.hingeSide === "side" ? o.hingeSide : s.hingeSide, out: Number(o.out) === -1 ? -1 : 1, ent: entId(o.ent) });
    const fresh = p.openings[p.openings.length - 1], sp = type === "windowPane" || type === "glazing" ? muntinsOf(o.muntins, s.muntins) : null;
    if (sp) fresh.muntins = sp;
    if (type === "free") fresh.form = formScale(o.form, fresh.width, fresh.height, fresh.sill);
  }
  // underlag (GENOMGANG #23): en bild per våning att rita av; bilden ligger i HA:s mediamapp, här bara läge och skala
  for (const u of Array.isArray(v.underlay) ? v.underlay.slice(0, LIMIT.storeys + 1) : []) {
    if (!u || typeof u.media !== "string" || !UL_MEDIA_RE.test(u.media)) continue;
    const vn = u.storey === -1 ? -1 : storey(u.storey), b = Math.round(number(u.b, 0, 4096, 0)), h = Math.round(number(u.h, 0, 4096, 0));
    if (b < 1 || h < 1 || p.underlay.some((x) => x.storey === vn)) continue;
    const rotation = ((number(u.rotation, -720, 720, 0) + 180) % 360 + 360) % 360 - 180;
    p.underlay.push({ storey: vn, media: u.media, b, h, x: number(u.x, -LIMIT.coord, LIMIT.coord, 0), z: number(u.z, -LIMIT.coord, LIMIT.coord, 0),
      mpp: number(u.mpp, 1e-4, 1, 0.01), rotation: Math.round(rotation * 10) / 10, op: Math.round(number(u.op, 0.1, 1, 0.5) * 100) / 100, isVisible: u.isVisible !== false });
  }
  if (v.regions && typeof v.regions === "object" && !Array.isArray(v.regions)) {
    p.regions = {};
    for (const [k, x] of Object.entries(v.regions)) if (ident(k) && ident(x)) p.regions[k] = x;
  }
  // utomhusdelar: här bara storleksbegränsade, normUte (planbygge-mark.js) gör dem giltiga. En lägenhet har inga.
  if (p.building.type !== "apartment") for (const [k, n] of Object.entries(OUTDOOR)) { const x = v[k]; if (x && x.length) p[k] = x.slice(0, n); else if (k === "plot" && x && x.p) p[k] = x; }
  if (v.measure && typeof v.measure === "object") for (const [k, x] of Object.entries(v.measure).slice(0, 500)) if (x === true && /^[\w:-]{1,80}$/.test(k)) (p.measure ||= {})[k] = true;   // P5d: mätt
  return p;
}

// den sparade v2-formen (engelska namn) läses via planbygge-format.js, som bara laddas när den behövs
export async function readPlan(v) { return v && (v.walls || v.bodies) ? (await import("./planbygge-format.js")).planForm(v) : normPlan(v); }

export const planIsUsed = (p) => !!(p && p.use && p.wallList && p.wallList.length);

// ---------- geometri ----------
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

// öronklippning (enkla polygoner, båda varvriktningarna) → triangelindex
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
      const k = cross(a, b, c); if (ccw ? k <= 1e-9 : k >= -1e-9) continue;   // konkavt hörn (eller rakt)
      if (idx.some((j) => j !== ia && j !== ib && j !== ic && indoor(pp[j], a, b, c))) continue;
      out.push(ia, ib, ic); idx.splice(i, 1); mowedArea = true; break;
    }
    if (!mowedArea) break;   // självkorsande: resten fylls som solfjäder hellre än att rummet försvinner
  }
  for (let i = 1; i + 1 < idx.length; i++) out.push(idx[0], idx[i], idx[i + 1]);
  return out;
}

// låda med fyra golvhörn q (cm, [x, z]) från y0 till y1 – samma hörnordning som Python-byggets lådor
const DRAWER_I = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 3, 5, 0, 5, 4, 3, 2, 6, 3, 6, 5, 2, 1, 7, 2, 7, 6, 1, 0, 4, 1, 4, 7];
const drawer = (q, y0, y1) => drawerY(q, y0, y1);
export function drawerY(q, y0, y1) {
  const o = [q[0], q[1], q[2], q[3], q[0], q[3], q[2], q[1]];
  return { p: o.flatMap(([x, z], i) => [x, i < 4 ? y0 : y1, z]), i: DRAWER_I.slice() };
}
// platta med polygonens form (cm) från y0 till y1: topp, botten och kanter
function tile(pp, y0, y1) {
  const n = pp.length, t = triangles(pp), p = [], i = [];
  for (const [x, z] of pp) p.push(x, y1, z);
  for (const [x, z] of pp) p.push(x, y0, z);
  i.push(...t, ...t.map((k) => k + n));
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; i.push(k, k2, n + k2, k, n + k2, n + k); }
  return { p, i };
}

const MATERIAL = {
  floor: { c: "#dcbd90" }, wall: { c: "#f6f1e8" }, roof: { c: "#5b5f66" }, mark: { c: "#9a9fa5" }, concrete: { c: "#c8c5bc" },
};

// ritningens ruta och förskjutningen till kortets husmitt (MITT); delas med takfilen (planbygge-tak.js)
export function planMode(plan) {
  const alla = [...plan.wallList.flatMap((w) => [w.a, w.b]), ...plan.room.flatMap((r) => r.p)];
  const xs = alla.map((q) => q[0]), zs = alla.map((q) => q[1]);
  const bx = alla.length ? [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] : [0, 0, 0, 0];
  const dx = MIDDLE[0] - (bx[0] + bx[2]) / 2, dz = MIDDLE[1] - (bx[1] + bx[3]) / 2;
  return { alla, bx, dx, dz, m: (q) => [q[0] + dx, q[1] + dz] };
}

// vad planen har som ligger i lat-laddade filer (kortets startvikt växer inte med tak, mark eller grannskap)
const TILTED = ["gableRoof", "hipRoof", "monoPitch"];
export const planParts = (p) => ({ roof: !!p && !isApartment(p) && ((p.bodyList || []).length > 1 || p.roof === "gableRoof" || p.roof === "hipRoof" || p.roof === "monoPitch" || (p.bodyList || []).some((k) => k.roof.form === "flat" && (k.roof.parts || []).some((q) => q.type === "chimney"))), joist: !!p && p.room.some((r) => r.type === "balcony"), mark: !!p && !isApartment(p) && Object.keys(OUTDOOR).some((k) => p[k]), neighbour: false });

// som byggHus, plus de delar som ligger i egna filer. Alla som VISAR huset anropar den här.
const newType = (o) => (o.type !== "door" && o.type !== "windowPane") || !!(o.muntins && (o.muntins[0] || o.muntins[1]));
export async function buildHouseEverything(planIn, opt = {}) {
  const plan = normPlan(planIn), opening = plan.openings.some(newType) ? await import("./opp-bygg.js") : null;
  const mat = plan.wallList.some((w) => w.facade) || plan.room.some((r) => r.group || r.floor_mat) ? await import("./planbygge-mat.js") : null, d = buildHouse(planIn, { ...opt, opening, mat });
  const part = planParts(plan), extra = part.roof || part.joist ? await import("./planbygge-tak.js") : null;
  if (part.roof) extra.buildAllRoof(d, plan);
  if (part.joist) extra.buildRailings(d, plan);
  if (part.mark) (await import("./planbygge-mark.js")).buildGround(d, plan);
  if (opt.neighbourhood && opt.lat != null) (await import("./planbygge-grann.js")).buildNeighbour(d, opt.neighbourhood, { lat: Number(opt.lat), lon: Number(opt.lon), north: d.surroundings.geo.north });
  return d;
}

// ritningen → samma format som hus.json (objekt i cm, rum i meter). opt: { lat, lon } från HA:s inställningar (solen).
export function buildHouse(planIn, opt = {}) {
  const plan = normPlan(planIn);
  const lgh = isApartment(plan), several = plan.bodyList.length > 1;   // LG-2: en lägenhet har ingen tomt och inget eget tak
  const joist = (r) => r.type === "balcony", extraMat = {};
  const { alla, bx, dx, dz, m } = planMode(plan), cm = (q) => [Math.round((q[0] + dx) * 100), Math.round((q[1] + dz) * 100)];
  // varje byggnad har egen våningshöjd (takhöjd + bjälklag, m) och eget golv över mark
  const measure = (x) => { const k = bodyOf(plan, x); return { k, VH: k.ceilHeight + 0.3, H: Math.round(k.ceilHeight * 100) }; };
  const object = [], groups = { roof: [], wall: [] }, snow = {}, openings = [], windowPaneTo = [], gates = {};
  // HB-1d: väggens undre och övre kant ur rummen på båda sidor (egen takhöjd, halvplan); under ett lutande tak når den minst byggnadens takhöjd
  const wallMeasure = (w, k) => {
    const [ax, az] = w.a, [bx_, bz] = w.b, L = Math.hypot(bx_ - ax, bz - az), nx = -(bz - az) / L, nz = (bx_ - ax) / L, out = w.t / 2 + 0.15;
    const atPos = plan.room.filter((r) => r.storey === w.storey && r.type !== "balcony" && bodyOf(plan, r) === k
      && [0.2, 0.5, 0.8].some((s) => [out, -out].some((d) => inside([ax + (bx_ - ax) * s + nx * d, az + (bz - az) * s + nz * d], r.p))));
    const low = atPos.length ? Math.min(...atPos.map((r) => r.floor || 0)) : 0;
    let peak = atPos.length ? Math.max(...atPos.map((r) => (r.floor || 0) + (r.ceilHeight || k.ceilHeight))) : k.ceilHeight;
    if (TILTED.includes(k.roof.form) && w.storey >= Math.max(...plan.wallList.filter((q) => bodyOf(plan, q) === k).map((q) => q.storey))) peak = Math.max(peak, k.ceilHeight);
    return { low, H: Math.round((peak - low) * 100) };
  };
  const r3 = (x) => Math.round(x * 1000) / 1000;

  const edge = lgh ? 2 : 8;   // lägenhet: ramen + 2 m är bara koordinatram (Zigbee-procenten), ingen mark ritas
  const tp = ((plan.plot && plan.plot.p) || []).filter((q) => q && Math.abs(q[0]) <= LIMIT.coord && Math.abs(q[1]) <= LIMIT.coord), frame = [...bx];
  for (const [x, z] of tp.length > 2 ? tp : []) { frame[0] = Math.min(frame[0], x); frame[1] = Math.min(frame[1], z); frame[2] = Math.max(frame[2], x); frame[3] = Math.max(frame[3], z); }
  const k2 = tp.length > 2 ? 2 : edge, plot = [frame[0] + dx - k2, frame[1] + dz - k2, frame[2] + dx + k2, frame[3] + dz + k2].map((v) => Math.round(v * 100) / 100);
  const T = plot.map((v) => Math.round(v * 100));
  if (!lgh) {
    object.push({ n: "ground_plot", d: [{ m: "mark", ...drawer([[T[0], T[1]], [T[0], T[3]], [T[2], T[3]], [T[2], T[1]]], -47, -45) }] });
    snow.ground_plot = "#e6eefa";
  }

  for (const w of plan.wallList) {   // väggarna förlängs en halv tjocklek i båda ändar, så att hörnen sluts
    const [ax, az] = m(w.a), [bx_, bz] = m(w.b), L = Math.hypot(bx_ - ax, bz - az), ux = (bx_ - ax) / L, uz = (bz - az) / L, h = w.t / 2;
    const { k, VH } = measure(w), { low, H } = wallMeasure(w, k), Y = Math.round((k.floor + low + w.storey * VH) * 100), drawer = (q, y0, y1) => drawerY(q, y0 + Y, y1 + Y);   // övre våningar lyfts
    // s = meter längs väggen från a; tjocklek k (m) kring mittlinjen → fyra golvhörn i cm
    const beacon = (s0, s1, k) => { const ex = -uz * k / 2, ez = ux * k / 2, A = [ax + ux * s0, az + uz * s0], B = [ax + ux * s1, az + uz * s1];
      return [[A[0] + ex, A[1] + ez], [A[0] - ex, A[1] - ez], [B[0] - ex, B[1] - ez], [B[0] + ex, B[1] + ez]].map((v) => v.map((x) => Math.round(x * 100))); };
    // vägg mot granne eller trapphus: inga fönster (ritaren varnar), dörrar finns kvar (entrédörren)
    const hole = plan.openings.filter((o) => o.wall === w.id && !(w.side === "neighbour" && !doorLik(o.type))).sort((a, b) => a.pos - b.pos);
    const parts = []; let s = -h;
    for (const o of hole) {
      const s0 = o.pos - o.width / 2, s1 = o.pos + o.width / 2, y0 = Math.min(H, Math.round(o.sill * 100)), y1 = Math.min(H, Math.round((o.sill + o.height) * 100));
      if (s0 > s + 0.001) parts.push(drawer(beacon(s, s0, w.t), 0, H));
      if (y0 > 0) parts.push(drawer(beacon(s0, s1, w.t), 0, y0));
      if (y1 < H) parts.push(drawer(beacon(s0, s1, w.t), y1, H));
      s = Math.max(s, s1);
      // dörr och vanligt fönster byggs här; övriga typer i fn/opp-bygg.js (lat, opt.opp – utan den ritas de enkelt)
      const door = doorLik(o.type), fresh = opt.opening && newType(o) && opt.opening.buildOpening(o, { s0, s1, y0, y1, Y, t: w.t, beacon, out: o.out });
      const bn = fresh ? fresh.nameLabel : (door ? "dorr_" : "fonster_") + o.id;
      const g = fresh || { wallPieces: [], slide: 0, object: [{ n: bn, d: [{ m: door ? "door" : "glass", ...drawer(beacon(s0 + 0.01, s1 - 0.01, door ? 0.04 : 0.02), y0 + (door ? 1 : 0), y1 - 1) }] }] };
      if (fresh) Object.assign(extraMat, opt.opening.OPENING_MAT);
      parts.push(...g.wallPieces);
      (w.storey ? groups.roof : groups.wall).push(...g.object.map((x) => x.n));
      object.push(...g.object);
      const nU = [-uz * o.out, ux * o.out];   // utåt = den sida bladet öppnas mot
      if (!door) windowPaneTo.push({ nameLabel: bn, middle: [ax + ux * o.pos, az + uz * o.pos], n: [-uz, ux], storey: w.storey });
      if (o.ent && o.type === "garageDoor") gates[o.ent] = bn;   // porten åker upp (cover eller givare)
      else if (o.ent) openings.push({ ent: o.ent, object: [bn], door, hingeSide: g.slide ? "slide" : door ? "side" : o.hingeSide, axisLine: Math.abs(ux) >= Math.abs(uz) ? "x" : "z", out: 1,
        led: { p: [r3(ax + ux * s0), r3(az + uz * s0)], u: [r3(ux), r3(uz)], n: [r3(nU[0]), r3(nU[1])], b: r3(g.slide || o.width) } });
    }
    if (L + h > s + 0.001) parts.push(drawer(beacon(s, L + h, w.t), 0, H));
    if (k.open) parts.splice(0, parts.length, drawer(beacon(-0.06, 0.06, 0.12), 0, H), drawer(beacon(L - 0.06, L + 0.06, 0.12), 0, H));
    const n = "vagg_" + w.id;
    const vm = w.side === "neighbour" ? "neighbour" : w.facade && opt.mat ? opt.mat.facade(w, extraMat) : "wall";
    if (vm === "neighbour") extraMat.neighbour = { c: "#c9c2b6" };   // något mörkare och kallare än fasaden; streckad i ritaren
    const trim = w.facade === "panel" && w.side !== "neighbour" && opt.mat ? opt.mat.battens(w, parts, [ax, az], [ux, uz], h, (p) => plan.room.some((r) => r.storey === w.storey && inside(p, r.p.map(m))), extraMat) : [];
    object.push({ n, d: [...parts.map((d) => ({ m: vm, ...d })), ...trim] });
    (w.storey ? groups.roof : groups.wall).push(n);   // övre våningar följer taket: Inomhus visar bottenvåningen
  }
  const room = [], roomGroups = [], regions = {};
  plan.room.forEach((r, i) => {
    const { k, VH, H } = measure(r), lift = k.floor + (r.floor || 0);
    const pp = r.p.map(cm), nameLabel = r.nameLabel || `Rum ${i + 1}`, floor = "golv_" + r.id, Y = Math.round((lift + r.storey * VH) * 100), mm = r.p.map(m);
    if (!r.storey && !lgh && !joist(r) && lift > -0.45) object.push({ n: "sockel_" + r.id, d: [{ m: "concrete", ...tile(pp, -45, Y) }] });
    if (joist(r)) object.push({ n: floor, d: [{ m: "concrete", ...tile(pp, Y - 18, Y + 2) }] });   // balkongplatta
    else object.push({ n: floor, d: [{ m: opt.mat ? opt.mat.floor(r, extraMat) : "floor", ...tile(pp, r.storey || lgh ? Y - 26 : Y, Y + 4) }] });   // övre våningar och lägenhet: golv + bjälklag
    if (r.storey) groups.roof.push(floor);
    // platt tak där inget rum på våningen ovanför täcker rummet
    const covered = plan.room.some((q) => q.storey === r.storey + 1 && bodyOf(plan, q) === k && (inside(middle(q.p), r.p) || inside(middle(r.p), q.p)));
    const peakV = Math.max(0, ...plan.wallList.filter((w) => bodyOf(plan, w) === k).map((w) => w.storey));   // lutande tak täcker bara översta våningen
    if (!joist(r) && !lgh && (k.roof.form === "flat" || (TILTED.includes(k.roof.form) && r.storey < peakV)) && !covered) { const n = "tak_" + r.id, Ht = r.ceilHeight ? Math.round(r.ceilHeight * 100) : H; object.push({ n, d: [{ m: "roof", ...tile(pp, Y + Ht, Y + Ht + 20) }] }); groups.roof.push(n); snow[n] = "#f4f8fd"; }
    const rx = mm.map((q) => q[0]), rz = mm.map((q) => q[1]);
    const box = [Math.min(...rx), Math.min(...rz), Math.max(...rx), Math.max(...rz)].map((v) => Math.round(v * 100) / 100);
    // fönster hör till rummet som ligger på någon sida om rutan (30 cm in)
    const windowPane = joist(r) ? [] : windowPaneTo.filter((f) => f.storey === r.storey && [1, -1].some((sd) => inside([f.middle[0] + f.n[0] * 0.3 * sd, f.middle[1] + f.n[1] * 0.3 * sd], mm))).map((f) => f.nameLabel);
    room.push({ id: r.id, nameLabel, floor, box, poly: mm, storey: r.storey, y: r3(lift + r.storey * VH), ...(several ? { body: k.id } : {}), light: [], windowPane, heat: null, ...(joist(r) ? { type: "balcony", outdoor: true } : {}) });
    roomGroups.push({ id: r.id, nameLabel, room: [r.id], light: [], temp: null });
    if (r.area_id) regions[r.area_id] = r.id;
  });
  if (opt.mat) opt.mat.groups(roomGroups, plan.room);
  // zoner per HA-område (rummets ruta, lite indragen) i samma form som Zigbee-kartans: då placerar kortet nya lampor,
  // sensorer och Zigbee-enheter i rätt ritat rum (_zbAuto/_zbTillM). Procent av tomten; p % → meter = tomt[0] + p/100 · bredd.
  const zW = (plot[2] - plot[0]) * 100, zH = (plot[3] - plot[1]) * 100, pct = (x, a, b) => Math.round((x - a) / (b - a) * 1e4) / 100, zone = {}, poly = {};
  room.forEach((r, i) => {
    const a = plan.room[i].area_id; if (!a) return;
    const [x1, z1, x2, z2] = r.box, ix = Math.min(0.4, (x2 - x1) * 0.12), iz = Math.min(0.4, (z2 - z1) * 0.12);
    const zz1 = z1 + iz, zz2 = zz1 + (z2 - iz - zz1) / 0.85;   // _zbAuto använder översta 85 % av zonens höjd
    zone[a] = [pct(x1 + ix, plot[0], plot[2]), pct(zz1, plot[1], plot[3]), pct(x2 - ix, plot[0], plot[2]), pct(zz2, plot[1], plot[3])];
    poly[a] = r.poly.map((q) => [pct(q[0], plot[0], plot[2]), pct(q[1], plot[1], plot[3])]);   // _zbAuto: punkter inom formen (L-formade rum)
  });
  const outdoor = plan.room.filter((r) => joist(r) && r.area_id).map((r) => r.area_id);   // balkongens område räknas som ute
  const zigbee = { X0: 0, Y0: 0, W: zW, H: zH, OX: -plot[0] * 100, OY: -plot[1] * 100, ppm: 100, ratio: Math.round(zW / zH * 1e4) / 1e4, zone, poly, outdoor, drawn: true };
  const v = plan.north * Math.PI / 180;
  const out = {

    format: 1, drawn: true, nameLabel: plan.nameLabel || (lgh ? "Mitt hem" : "Mitt hus"), device: "cm", coordinates: "x öst, y upp, z söder (norr = -z)",
    ceilHeight: plan.ceilHeight, material: Object.assign({}, MATERIAL, extraMat), object, groups, room, roomGroups, regions,
    lamps: [], hooks: { sensors: {}, car: {}, garageDoor: {}, lampObject: {} }, snow, outdoorLamps: [], openings,
    entityList: { garageDoor: gates }, mark: lgh ? { level: 0, plot, visible: false } : { level: -0.45, plot }, tree: [], always: {}, lamps_not: [], clickable: {}, seasonal: {},
    tv: [], music: [], zigbee, network: { start: {} },
    surroundings: { geo: { lat: Number(opt.lat) || 59.33, lon: Number(opt.lon) || 18.07, north: [Math.round(Math.sin(v) * 1e4) / 1e4, Math.round(-Math.cos(v) * 1e4) / 1e4], source: "Ritad i husritaren" } },
  };
  if (lgh) Object.assign(out, { type: "apartment", building: { type: "apartment", tr: plan.building.tr } });
  return out;
}

// ritat hus: varje rum som är kopplat till ett HA-område får områdets termometer (första temperatursensorn, inte diagnostik).
// Lamporna läggs i rummen av _nyaLampor (zonerna ovan); rörelse och fönster följer området respektive rutan.
export function roomTempFromHA(d, h) {
  if (!d || !d.drawn || !h || !h.entities || !h.states) return;
  const zoneArea = (e) => e.area_id || (e.device_id && h.devices && h.devices[e.device_id] && h.devices[e.device_id].area_id) || null, per = {};
  for (const e of Object.values(h.entities)) {
    const s = h.states[e.entity_id];
    if (!s || !e.entity_id.startsWith("sensor.") || e.entity_category || e.hidden || s.attributes.device_class !== "temperature") continue;
    const a = zoneArea(e); if (a && !per[a]) per[a] = e.entity_id;
  }
  const toRoom = {}; for (const [a, r] of Object.entries(d.regions || {})) toRoom[r] = a;
  for (const g of d.roomGroups || []) g.temp = per[toRoom[g.id]] || null;
}

// hus.json-modellen (originalhuset): egna rumsnamn (sg_namn) och ändrad områdeskoppling (planens omraden). Modellens värden sparas
// första gången (_std), så att Återställ och en senare ändring alltid utgår från dem. Delar som hette som gruppen följer gruppens nya namn.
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

// n punkter jämnt fördelade inom en polygon (procent av tomten; ratio = bredd/höjd i meter). Rutnät som tätas tills n
// rutmitter ligger inne, minst 0,3 · steget från kanten. Används av _zbAuto för ritade rum, så att lampor och enheter i
// L-formade rum hamnar i rummet och inte i rutans tomma hörn. null om formen är för smal (då gäller rutan).
export function pointsIPoly(pp, n, ratio) {
  if (!Array.isArray(pp) || pp.length < 3 || !(n >= 1)) return null;
  const P = pp.map((q) => [q[0] * ratio, q[1]]), xs = P.map((q) => q[0]), ys = P.map((q) => q[1]);
  const b = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const indoor = (x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) r = !r; } return r; };
  const edge = (x, y) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], vx = bx - ax, view = by - ay, l = vx * vx + view * view || 1, t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * view) / l)); d = Math.min(d, Math.hypot(x - ax - t * vx, y - ay - t * view)); } return d; };
  let step = Math.max(b[2] - b[0], b[3] - b[1]);
  for (let f = 0; f < 60 && step > 1e-3; f++, step *= 0.85) {
    const out = [];
    for (let y = b[1] + step / 2; y < b[3]; y += step) for (let x = b[0] + step / 2; x < b[2]; x += step) if (indoor(x, y) && edge(x, y) >= step * 0.3) out.push([x, y]);
    if (out.length >= n) {   // fler än n: ta jämnt utspridda
      const choice = Array.from({ length: n }, (_, i) => out[Math.floor((i + 0.5) * out.length / n)]);
      return choice.map((q) => [q[0] / ratio, q[1]]);
    }
  }
  return null;
}
