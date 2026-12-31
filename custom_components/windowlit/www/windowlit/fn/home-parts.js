/* One rule per part of a home, for the twin file (../twin.js). Every key of the home that a file can carry has a row in PARTS, and the rule in it is the one that the part's own module has: there is no other here.
   A part is read as entries, one lamp or one room at a time, so that one faulty entry never takes the others with it:
     read(raw, about) → [{ at: [key, …], x, why }]   why: what is wrong. With x as well it could be read in part, and then it is only used where the home has nothing of its own.
     only(raw)                                       the piece of a key that belongs in the file, where the rest belongs to something else.
     put(v, at, x)                                   writes one of them into what the home has. The rest of the home's part is never touched.
   about: { now: what the home has, items(id): is there such a thing }. A new key without a row here makes tests/twin-whole-home.test.mjs red. */
import { bytesOf } from "../datasource.js";
import { validPlant } from "../plants/plantdata.js";
import { normal as normCameras } from "./camera-data.js";
import { validCatalogEntry } from "./catalog-file.js";
import { valid as validNamed, MOST, ROOF } from "./drawing-names.js";
import { validBlock } from "./furniture-group.js";
import { chosenEvents, MOST as EVENTS } from "./event-list.js";
import { normal as normHeat } from "./heat.js";
import { validHidden } from "./hidden.js";
import { binderRows } from "./home-binder.js";
import * as proposals from "./house-proposals.js";
import { otherName } from "./idle-names.js";
import { validItems } from "./kit.js";
import { validRead } from "./lock.js";
import { validIdle } from "./parts.js";
import { validPos } from "./placement.js";
import { planForm, planToStorage } from "./planbuild-format.js";
import { leftOut } from "./plan-kept.js";
import { validRule } from "./rule-fields.js";
import * as is from "./saved-parts.js";
import { validLightString } from "./string-shape.js";
import { norm as normSurfaces } from "./surfaces.js";
import { normSystem } from "./system/contract.js";
import { validWall } from "./wall-record.js";

const { isMap } = is, NEVER = /^(__proto__|constructor|prototype)$/, copy = (v) => JSON.parse(JSON.stringify(v)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b), empty = (v) => !isMap(v) || !Object.keys(v).length;
const PART = "some of it cannot be read";

/** The numbers and words in a value, wherever they stand. */
function leaves(v, out = new Set()) {
  if (typeof v === "number") out.add(Math.round(v * 100)); else if (typeof v === "string") { if (v.trim()) out.add(v.trim()); } else if (v && typeof v === "object") for (const x of Object.values(v)) leaves(x, out);
  return out;
}
/** True when something in raw is in none of the forms it was read as: a rule that puts the usual value in place of a faulty one says nothing about it. */
function lost(raw, ...read) { const kept = leaves(read); for (const x of leaves(raw)) if (!kept.has(x) && !(typeof x === "string" && x.length > 30 && [...kept].some((k) => typeof k === "string" && k.length >= 30 && x.startsWith(k)))) return true; return false; }

/** Entries side by side, each with its own rule. id: the name it is kept under today. */
const entries = (rule, { id: now = (id) => id, value = (x) => x, before } = {}) => ({
  read: (raw, about) => Object.entries(raw).filter(([id]) => now(id) === id || !(now(id) in raw)).map(([id, x]) => { const ok = id.length > 400 ? "invalid id" : rule(id, x, about); return ok === true ? { at: [now(id)], x: value(x) } : { at: [now(id)], why: ok }; }),
  put(v, [id], x) { if (before) delete v[before(id)]; v[id] = x; }, renames: !!before,
});
/** A map in a part, one entry at a time through the part's own reading. one(id, x) gives it as it is used, or undefined. */
const inMap = (raw, name, one, why) => Object.entries(isMap(raw[name]) ? raw[name] : {}).flatMap(([id, x]) => {
  if (x && typeof x === "object" && !leaves(x).size) return [];
  const [key, y] = one(id, x) || []; return [y === undefined ? { at: [name, id], why } : { at: [name, key], x: y, ...(lost(x, y) && { why: PART }) }];
});
const inList = (raw, name, ok) => (Array.isArray(raw[name]) ? raw[name] : []).map((x) => (ok(x) ? { at: [name, String(x)], x } : { at: [name, String(x).slice(0, 60)], why: "invalid id" }));
const putMap = (v, [name, id], x) => { if (!isMap(v[name])) v[name] = {}; v[name][id] = x; };
const putList = (v, [name], x) => { if (!Array.isArray(v[name])) v[name] = []; if (!v[name].includes(x)) v[name].push(x); };
const whole = (read) => ({ read: (raw, about) => read(raw, about).map((u) => ({ at: ["all"], ...u })), put: (v, at, x) => { for (const k of Object.keys(v)) delete v[k]; Object.assign(v, copy(x)); } });

const NOTHING = JSON.stringify(planForm({}));
/** The drawing is one thing. One that has lost walls or rooms on the way is never put in the place of a whole one. */
const plan = whole((raw) => {
  const p = planForm(copy(raw)); if (JSON.stringify(p) === NOTHING) return [{ why: "there is no drawing in it" }];
  const x = planToStorage(p); return [{ x, ...((leftOut(raw, p).length || lost(raw, p, x)) && { why: PART }) }];
});
const heat = {
  read: (raw) => [...inMap(raw, "heat", (id, x) => [id, normHeat({ heat: { [id]: x } }).heat[id]], "unknown heating"), ...inList(raw, "notIsOpened", (x) => typeof x === "string" && !!x),
    ...(Array.isArray(raw.log) ? raw.log : []).map((x) => { const [y] = normHeat({ log: [x] }).log; return y ? { at: ["log", y.t + "|" + y.text], x: y } : { at: ["log", ""], why: "a line of the adjustment log cannot be read" }; }),
    ...Object.entries(raw).filter(([k]) => !["heat", "notIsOpened", "log"].includes(k)).flatMap(([k, x]) => { if (Array.isArray(x) && !x.length) return []; const y = normHeat({ [k]: copy(x) })[k]; return [y === undefined ? { at: [k], why: "a choice for the heating cannot be read" } : { at: [k], x: y, ...(lost(x, y) && { why: PART }) }]; })],
  put(v, at, x) {
    if (at.length === 1) v[at[0]] = x; else if (at[0] === "heat") putMap(v, at, x); else if (at[0] === "notIsOpened") putList(v, at, x);
    else v.log = [...(Array.isArray(v.log) ? v.log : []).filter((l) => l?.t + "|" + l?.text !== at[1]), x].sort((a, b) => a.t - b.t);
  },
};
const named = entries((id, x) => (is.isMap(x) && validNamed(x) ? true : "not a drawing with a name"));
const DOOR = "the device is in no room";

/** key → how it is read and written. */
export const PARTS = {
  sg_plant_strings: entries(is.validString),
  sg_namn: entries(is.validName, { value: (x) => x.trim() }),
  sg_enheter_koppling: entries((id, x, about) => { const ok = is.validLink(id, x); return ok !== true || about.items(x) ? ok : "the item does not exist in the model"; }),
  sg_enheter_pos: entries((id, x) => (is.ENTITY.test(id) ? validPos(x, -1000, 1000) : "invalid entity id")),
  sg_lampor_pos: entries((id, x) => (is.ENTITY.test(id) ? validPos(x, -1000, 1000) : "invalid entity id")),
  sg_utelampor_pos: entries((id, x) => (!is.ENTITY.test(id) ? "invalid entity id" : isMap(x?.[2]) && "form" in x[2] ? validLightString(x) : validPos(x, -1000, 1000))),
  sg_lampfolj: entries(is.validFollow),
  sg_zigbee_pos: entries(is.validZigbeePlace),
  sg_vaxt_pos: entries(is.validPlantPlace),
  sg_plant_months: entries(is.validMonth),
  sg_buss: whole((raw) => [is.validBus(raw) ? { x: raw } : { why: "the bus route cannot be read" }]),
  sg_vrid: entries(is.validTurn, { id: is.kindNow, before: is.kindBefore }),
  sg_nat_pos: {
    read: (raw) => Object.entries(raw).flatMap(([id, x]) => (id === "_manual" && Array.isArray(x) ? x.map((m) => { const ok = is.validNetworkPlace("_manual", [m]); return ok === true ? { at: ["_manual", m.id], x: m } : { at: ["_manual", ""], why: ok }; })
      : [((ok) => (ok === true ? { at: [id], x } : { at: [id], why: ok }))(is.validNetworkPlace(id, x))])),
    put(v, at, x) { if (at.length === 1) { v[at[0]] = x; return; } const l = (v._manual = Array.isArray(v._manual) ? v._manual : []), i = l.findIndex((m) => m?.id === at[1]); l[i < 0 ? l.length : i] = x; },
  },
  sg_klipp_bort: entries(is.validMowAway),
  sg_dolda: entries(validHidden),
  sg_ytor: { read: (raw) => inMap(raw, "surfaces", (id, x) => Object.entries(normSurfaces({ surfaces: { [id]: x } }).surfaces)[0], "unknown surface or image"), put(v, at, x) { v.v ??= 1; putMap(v, at, x); } },
  sg_planritning: plan,
  sg_foremal: entries(validItems),
  sg_katalog: entries(validCatalogEntry),
  sg_mobelblock: entries(validBlock),
  sg_regler: entries(validRule),
  sg_lampmodell: entries(is.validLampModel),
  sg_lamp_ljus: entries(is.validLampLight),
  sg_riktvarden: entries(is.validGuide),
  sg_las: entries((id, x) => validRead(id, x), { id: is.kindNow, before: is.kindBefore }),
  sg_kameror: {
    read: (raw) => [...inMap(raw, "cameras", (id, x) => [id, normCameras({ cameras: { [id]: x } }).cameras[id]], "the camera's place cannot be read"), ...inList(raw, "hiddenOnes", (x) => normCameras({ hiddenOnes: [x] }).hiddenOnes.length === 1)],
    put: (v, at, x) => (at[0] === "cameras" ? putMap : putList)(v, at, x),
  },
  sg_varme: heat,
  sg_skarmslackare: { read: (raw) => entries(validIdle).read(raw), put(v, [key], x) { delete v[otherName(key)]; v[key] = x; } },   // a choice can be saved under two names: the other one goes away, or it would win
  sg_vila_vy: whole((raw) => { const x = is.normViews(raw); return [x.views.length || x.toggle || x.flag ? { x, ...(lost(raw, x) && { why: PART }) } : { why: "there is no angle in it" }]; }),
  sg_dorrtyp: entries(is.validDoor),
  sg_rorstyr: {
    read: (raw) => [...["mapData", "by"].flatMap((name) => inMap(raw, name, (id, x) => [id, is.normTouch({ [name]: { [id]: x } })[name][id]], "invalid entity id")), ...inList(raw, "always", (x) => is.ENTITY.test(x))],
    put: (v, at, x) => (at[0] === "always" ? putList : putMap)(v, at, x),
  },
  sg_omraden: {
    read(raw, about) {
      const room = is.normRooms(raw).room || {}, here = { ...is.normRooms(about.now).room, ...room };
      return [...inMap(raw, "room", (id, x) => [id, is.normRooms({ room: { [id]: x } }).room[id]], "the room has no name"), ...inMap(raw, "deviceList", (id, r) => [id, is.normRooms({ room: here, deviceList: { [id]: r } }).deviceList[id]], DOOR),
        ...inMap(raw, "away", (id) => [id, is.normRooms({ away: { [id]: 1 } }).away[id]], "invalid device id")];
    },
    put: putMap,
  },
  sg_system: { read: (raw) => inMap(raw, "modules", (id, x) => [id, normSystem({ modules: { [id]: x } }).modules[id]], "unknown system"), put(v, at, x) { v.ver ??= 1; putMap(v, at, x); } },
  sg_drawing_names: {
    read(raw, about) {   // there is only so much room for them, and those the home has go first
      const all = { ...about.now }; return named.read(raw).map((u) => { if (u.why || u.at[0] in all) return u; const more = { ...all, [u.at[0]]: u.x }; if (Object.keys(more).length > MOST || bytesOf(more) > ROOF) return { at: u.at, why: "there is no room for more drawings with a name" }; all[u.at[0]] = u.x; return u; });
    },
    put: named.put,
  },
  sg_house_proposals: {
    read(raw, about) {   // as the drawings with a name: those the home has go first
      const all = { ...about.now }, own = (x) => !x.things || Object.entries(x.things).every(([k, f]) => f === 0 || validItems(k, f) === true);
      return Object.entries(raw).map(([id, x]) => {
        if (!proposals.valid(x) || !own(x)) return { at: [id], why: "not a proposal of the house" }; const more = { ...all, [id]: x };
        if (!(id in all) && (Object.keys(more).length > proposals.MOST || bytesOf(more) > proposals.ROOF)) return { at: [id], why: "There is no room for more proposals. Remove one of them first." }; all[id] = x; return { at: [id], x };
      });
    },
    put(v, [id], x) { v[id] = x; },
  },
  sg_home_binder: {
    read(raw, about) {
      const rows = binderRows(raw); if (!rows) return [{ at: ["all"], why: "the home binder is of a kind that is not known here" }];
      if (!empty(about.now) && !binderRows(about.now)) return [{ at: ["all"], why: "the home binder here cannot be read, so it is left as it is" }];
      return rows.map(({ id, row }) => (row ? { at: [id], x: row } : { at: [id], why: "a row in the home binder cannot be read" }));
    },
    put(v, [id], x) { v.schema ??= 1; v.records ??= []; const i = v.records.findIndex((r) => r.kind + ":" + r.id === id); v.records[i < 0 ? v.records.length : i] = x; },
  },
  sg_home_walls: entries(validWall),
  // Beside what is chosen for each screen, which never goes along. A choice for the whole home: those the home has go first.
  sg_hus_skarmar: {
    only: (raw) => (Array.isArray(raw?.events) && raw.events.length ? { events: raw.events } : {}),
    read(raw, about) {
      const had = new Set(chosenEvents(about.now).map((x) => x.kind + ":" + x.id)); let n = had.size;
      return (Array.isArray(raw.events) ? raw.events : []).map((e) => {
        const [x] = chosenEvents({ events: [e] }); if (!x) return { at: [""], why: "a choice of what shows the camera cannot be read" }; const id = x.kind + ":" + x.id;
        if (!had.has(id) && ++n > EVENTS) return { at: [id], why: "there is no room for more that shows the camera" }; had.add(id); return { at: [id], x, ...(e.camera != null && !x.camera && { why: PART }) };
      });
    },
    put(v, [id], x) { const l = chosenEvents(v), i = l.findIndex((e) => e.kind + ":" + e.id === id); l[i < 0 ? l.length : i] = x; v.events = l; },
  },
  sg_vaxter: {
    read: (raw) => inMap(raw, "plants", (id, x) => [id, validPlant(id, x) === true ? x : undefined], "a plant cannot be read"),
    put(v, at, x) { v.version ??= 1; putMap(v, at, x); },
  },
};

const name = (at) => at.join("\n");
/** What the file has of one part, beside what the home has. null: the file has nothing. */
export function readPart(key, raw, now, about = {}) {
  const part = { keyName: key, raw, units: [], freshOnes: 0, beingChanged: 0, equal: 0, invalid: 0, mended: 0, reasons: new Set(), left: [] }, all = { items: () => true, ...about, now: isMap(now) ? now : {} };
  const bad = (why, at) => { part.invalid++; part.reasons.add(why); if (at && at[0] !== "all") part.left.push(at.at(-1)); };
  if (!isMap(raw)) { bad("the part is not an object"); return part; }
  const { only } = PARTS[key]; if (only) { raw = part.raw = only(raw); all.now = now = only(now); }
  if (empty(raw)) return part;
  let here; try { here = new Map(empty(now) ? [] : PARTS[key].read(now, all).filter((u) => u.x !== undefined).map((u) => [name(u.at), u.x])); } catch (e) { here = new Map(); }
  try { part.units = PARTS[key].read(raw, all).map((u) => (u.at.some((k) => NEVER.test(k)) ? { at: u.at, why: "invalid id" } : u)); } catch (e) { bad("the part cannot be read"); return part; }
  for (const u of part.units) {
    const old = here.get(name(u.at)), has = here.has(name(u.at));
    if (u.x === undefined || (u.why && has)) { if (has && u.x !== undefined && same(old, u.x)) { part.equal++; continue; } bad(u.x === undefined ? u.why : "damaged in the file, so the one here stays", u.at); continue; }
    if (u.why) { part.mended++; part.reasons.add(u.why); }
    if (!has) part.freshOnes++; else if (same(old, u.x)) part.equal++; else part.beingChanged++;
  }
  return part;
}
/** What the home has, with the entries of the file in it. v can be changed on the way. */
export function merged(part, v) {
  const P = PARTS[part.keyName], renamed = P.renames && part.units.some((u) => !(u.at[0] in part.raw));
  if (empty(v) && !part.invalid && !part.mended && !renamed) return copy(part.raw);   // an empty home gets exactly what was in the other one
  v = isMap(v) ? v : {}; const has = part.units.some((u) => u.why && u.x !== undefined) && !empty(v) ? new Set(P.read(v, { items: () => true, now: v }).filter((u) => u.x !== undefined).map((u) => name(u.at))) : new Set();
  for (const u of part.units) if (u.x !== undefined && !(u.why && has.has(name(u.at)))) P.put(v, u.at, copy(u.x));
  return v;
}
