import { settle } from "./ground-height.js";
import { ceilAt, floorTop, roomAt } from "./room-at.js";
import { roofAbove } from "./roof-over.js";
import * as Delar from "./former-delar.js";
import { asNew } from "./old-words.js";

import { linked, fabrics } from "./inred-ha.js";
import { LM_TYPES, LAMP_FIELD, validGround, validOnesLampField, lampParts, shapesFor } from "./lamp-build.js";
import { outdoorTemplates } from "./outdoor-templates.js";
import { validSeason } from "./seasonal-objects.js";
import { validSecond } from "./two-places.js";
import { insetPools } from "./deck-pools.js";
import { validRow } from "./spot-row-rule.js";

export const FM_KEY = "sg_foremal", CAT_KEY = "sg_katalog";
export const FM_ID = /^fm_[a-z0-9]{4,24}$/, CAT_ID = /^kat_[a-z0-9]{4,24}$/;
const MODEL_REF_RE = /^[\w.-]{1,120}$/;
const HEX = /^#[0-9a-f]{6}$/i;
export const URL_RE = /^https?:\/\/[^\s"<>]{1,290}$/i;

const TEMPLATE_OF = { sofa: "sofa", armchair: "sofa", coffeeTable: "table", diningTable: "table", desk: "table", chair: "chair", bed: "bed", bookcase: "shelf", dresser: "drawers", tvBench: "bench", rug: "rug", roundRug: "roundRug", floorLamp: "lampItem", tableLamp: "lampItem", pendant: "pendant", ceilingLight: "ceilingLight", plantItem: "plantItem", tv: "tv", appliance: "doors", drawer: "drawer", deciduous: "deciduous", conifer: "conifer", shrub: "shrub", hedge: "hedge", flowerbed: "flowerbed", raisedBed: "raisedBed", tiles: "tiles", fence: "fence", picnic: "picnic", sunLounger: "sunLounger", trampoline: "trampoline", swing: "swing", playhouse: "playhouse", sandbox: "sandbox", woodshed: "woodshed", parasol: "parasol", kettleGrill: "kettleGrill" };

const INDOOR = { ugn: "front", dishwasher: "integrated", mikro: "front", washer: "laundry", dryer: "laundry", ...Object.fromEntries("kitchenRow fridge stove washbasin toilet shower bathtub towelRail mirror wardrobe crib hallBench stairs stairPost fireplace curtain slidingPanel tvWall hotTub car wasteBin grill pool".split(" ").map((t) => [t, t])) };
INDOOR.outdoorkitchen = "kitchenRow";
for (const type of "baseCabinet wallCabinet worktop sinkUnit kitchenIsland".split(" ")) INDOOR[type] = type;
for (const type of "showerScreen laundryCounter".split(" ")) INDOOR[type] = type;
for (const type of "singleWardrobe doubleWardrobe tripleWardrobe slidingWardrobe tallChest wideChest".split(" ")) INDOOR[type] = type;
for (const type of "returnStairs openCurtain".split(" ")) INDOOR[type] = type;
Object.assign(TEMPLATE_OF, INDOOR);
let fitRoom, sinks;   // sinks: worktop-sinks.js, once the kitchen is fetched
import { PARTS, partsFor, loadPart } from "./home-templates-parts.js";
import { kindOf, lidChoice, workOf } from "./item-state.js";
import { binLabels, binLetter } from "./bin-name.js";
const added = new Set();
/* One part of the catalogue: its drawings, and its rows without names. The names come with catalog.json, when somebody opens the catalogue. */
async function addPart(name) {
  const part = await loadPart(name); if (added.has(name)) return;
  added.add(name); Object.assign(TEMPLATE, part.drawings({ drawer, cyl, sphere, beam: mesh(Delar.beam), ring: mesh(Delar.ring) }));
  if (part.former) setForm(part.former); if (part.sinks) sinks = part.sinks;
  addRows(part.rows);
}
const addRows = (rows) => { for (const [t, v] of Object.entries(rows)) TYPES[t] = INDOOR[t] ? { ...v, template: INDOOR[t] } : v; };

export async function templates(layer) {
  await Promise.all([shapesFor(layer), ...partsFor(layer).map(addPart)]);
  if (!layer || Object.values(layer).some((f) => f && INDOOR[f.type])) {
    const [base, fitted] = await Promise.all([import("./indoor-templates.js"), import("./planbygge-interior.js")]);
    Object.assign(TEMPLATE, base.indoorTemplates({ drawer, cyl }), fitted.interior(FD()));
    fitRoom = fitted.fitRoom;
  }

  for (const [sv, en] of Object.entries(SV_TEMPLATE)) if (TEMPLATE[en]) TEMPLATE[sv] ||= TEMPLATE[en];
}
const SV_TEMPLATE = { koksrad: "kitchenRow", kyl: "fridge", spis: "stove", handfat: "washbasin", toalett: "toilet", dusch: "shower", badkar: "bathtub", handdukstork: "towelRail", spegel: "mirror", garderob: "wardrobe",
  spjalsang: "crib", hallbank: "hallBench", trappa: "stairs", trappal: "stairPost", kamin: "fireplace", gardin: "curtain", skjutgardin: "slidingPanel", tvvagg: "tvWall", spabad: "hotTub", bil: "car", sopkarl: "wasteBin" };
export const isRug = (type) => type === "rug" || type === "roundRug";
const LAMP_TEMPLATE = ["lampItem", "pendant", "ceilingLight"];
export const TYPES = { ...Object.fromEntries(Object.entries(TEMPLATE_OF).map(([t, template]) => [t, { template, group: LAMP_TEMPLATE.includes(template) ? "Lighting" : "" }])), ...LM_TYPES };
/* What can be connected, known also where the catalogue is not read: without it, a connected thing is not drawn for people who only look at the home. The same as in catalog.json. */
for (const [linking, list] of [[["plant", "sensor"], "plantItem"], ["cover", "curtain openCurtain slidingPanel"], ["media_player", "tv tvWall"], ["device_tracker", "car"], ["calendar", "wasteBin"], ["switch", "grill"], [["climate", "water_heater"], "pool"], [["climate", "water_heater", "lock", "binary_sensor"], "hotTub"], [["light", "binary_sensor"], "wardrobe"],
  [["binary_sensor", "sensor"], "dishwasher washer dryer kitchenRow"], [["climate", "switch", "binary_sensor", "sensor"], "towelRail"], [["sensor", "binary_sensor"], "appliance"], [["sensor", "binary_sensor", "climate"], "fireplace"],
  ["binary_sensor", "bed fridge ugn stove singleWardrobe doubleWardrobe tripleWardrobe slidingWardrobe"]]) for (const type of list.split(" ")) TYPES[type].linking = linking;
/** The kinds of entity a type can be connected to, the usual one first. linking in the catalogue is one kind or a list. A lamp can also be on a smart wall switch or in a smart plug: then its switch is the lamp. */
export const linksOf = (t) => (t ? t.lm || t.group === "Lighting" ? [...new Set([].concat(t.linking || "light", "switch"))] : [].concat(t.linking || []) : []);
/** A sensor, a valve or a tracker says how a thing is. It is not a lamp: nothing shines because it is on. */
export const tellsState = (ent) => /^(binary_sensor|sensor|plant|valve|camera|device_tracker)\./.test(ent || "");
for (const type of "wallCabinet towelRail mirror tvWall".split(" ")) TYPES[type].mount = "wall";   // known also where the catalogue is not read
/** The lamps on a wall that shine up or down, the same as shines in catalog.json. A home that is read from a file has its models drawn already and never fetches their rows, so this is known without them. */
export const SHINES = { wallLantern: "down", downWallLamp: "down", upDownWallLamp: "upDown" };
/** A switch or a dimmer on the wall. What it is connected to is somewhere else. */
export const isSwitch = (type) => kindOf(type) === "switch";
/** Does what is connected give light? A light does, and a switch on a lamp. Everything else shows how it is and can be tapped, but it is not one of the lamps that are counted, shine and are put out:
 *  a blind, a television, the lock of a hot tub, a bin, a grill. type = the id in the catalogue. Without one it is something the house itself draws, and only its lamps are connected there. */
export const givesLight = (type, ent) => !!ent && !tellsState(ent) && (!type || (!isSwitch(type) && !workOf(type, ent) && (/^light\./.test(ent) || (/^switch\./.test(ent) && linksOf(TYPES[type])[0] === "light"))));
/** Machines that hang so high that their sign goes below them: those with a sign that hang from the ceiling (modeKey roof) or have up of at least 150 in catalog.json. Known without the catalogue for the same reason as SHINES. */
export const HANGS_HIGH = new Set(["infraredHeater", "airHeatPumpIndoorUnit", "bathroomFan", "ceilingFan", "cookerHood", "chimneyHood"]);
TYPES.woodshed.carries = "roof";
const COVERS = new Set(["partyTent", "awningOpen", "porchPlayhouse"]);   // a roof that nothing lies on: the light of a lamp under it stays there
const START = new Set(Object.keys(TYPES));
/** Where the things lie in the list under Add object, from catalog.json: { shelf: { name, heading, search } }. */
export let SHELVES = {};
export const setForm = (f) => { FORM = f(FD()); };
let catalog, FORM;
async function loadTypes(read) {
  const [base,fm]=await Promise.all([read("./catalog.json"),import("./former.js"),templates(),...Object.keys(PARTS).map(addPart)]);
  setForm(fm.former);

  if (!base.types) {
    const [forms,yard]=await Promise.all([read("./katalog-former.json"),read("./katalog-yard.json").catch(()=>null)]);
    Object.assign(base.typer,fm.giltiga(forms.typer),yard ? fm.giltiga(yard.typer) : {});
  }
  const entries=base.types || (await asNew(base)).types;
  for (const t of Object.keys(entries)) if (!START.has(t)) delete TYPES[t];   // the list keeps the order of the catalogue, whatever the home fetched first
  addRows(entries); SHELVES = base.shelves || {};
  return TYPES;
}
export function types(read=async path=>{
  const r=await fetch(new URL(path,import.meta.url));
  if (!r.ok) throw new Error("Catalog "+r.status);
  return r.json();
}) {
  return catalog ||= loadTypes(read).catch(e=>{catalog=null;throw e;});
}
export const GROUPS = ["Furniture", "Kitchen", "Bathroom", "Laundry", "Heating", "Textiles", "Lighting", "Other", "Fitness", "Outdoor"];

export function guessType(n) {
  const s = String(n || "").toLowerCase();
  const pair = [[/staket|spalje|insynsskydd/, "fence"], [/^tuja/, "conifer"], [/parasoll/, "parasol"], [/klotgrill|grill_klot/, "kettleGrill"], [/stigplatta|plattor/, "tiles"], [/odlingslada|blomlada|sandlada/, "raisedBed"],
    [/fatolj|fåtölj/, "armchair"], [/kyl|frys|disk|tvatt|tork|spis|ugn/, "appliance"], [/byra|byrå|lador|nattduks|kommod/, "dresser"], [/soffbord/, "coffeeTable"],
    [/soffa/, "sofa"], [/matbord/, "diningTable"], [/skrivbord/, "desk"], [/bord/, "coffeeTable"], [/stol/, "chair"], [/sang|säng/, "bed"], [/hylla/, "bookcase"],
    [/garderob|skap|skåp/, "wardrobe"], [/tv_bank|tvbank|bank/, "tvBench"], [/matta/, "rug"], [/golvlampa/, "floorLamp"], [/bordslampa/, "tableLamp"],
    [/vaxt|växt|kruka/, "plantItem"], [/(^|_)tv(_|$)/, "tv"]];
  for (const [re, t] of pair) if (re.test(s)) return t;
  return "drawer";
}

const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
export const typeOf = (x) => (typeof x.type === "string" && Object.prototype.hasOwnProperty.call(TYPES, x.type) ? TYPES[x.type] : null);
export const glbError = (x) => "glb" in x && !(TYPES[x.type] && typeof x.glb === "string" && /^glb_[a-z0-9]{6,24}\.glb$/.test(x.glb)) ? "invalid 3D model" : null;
export function validOnesMeasure(m, t) { return Array.isArray(m) && m.length === 3 && m.every((v, i) => number(v, 0.5, t.line && !i ? 5000 : 2000)); }
export const lampField = (x, t, ent) => validOnesLampField(x, ent && (t.linking || !!t.lm || t.group === "Lighting"), !!t.lm);
export function validOnesColors(f) { return Array.isArray(f) && f.length >= 1 && f.length <= 2 && f.every((c) => typeof c === "string" && HEX.test(c)); }

export const nameError = (x) => (typeof x.nameLabel !== "string" || !x.nameLabel.trim() || x.nameLabel.length > 60) && "the name is missing or too long";

/** What can stand in one of two places: a thing on the floor or the ground. A lamp shines where it is, what hangs has its wall or its ceiling, and a plant is drawn again with the season. */
const ONE_PLACE = /^(robotMower|mowZone|curtain|openCurtain|pool|groundSourceHeatPump|fence|plankDeck|deckStep|deckRail|yardManhole)$|stair/i;
export const canStandInTwo = (type) => { const t = TYPES[type]; return !!t && !ONE_PLACE.test(type) && !t.lm && !t.seasons && !t.line && !t.mount && t.group !== "Lighting" && !["roof", "height"].includes(t.modeKey); };
const FIELDS = new Set(["type", "nameLabel", "x", "z", "y", "aimDir", "m", "f", "link", "replaces", "glb", "raised", "neighbour", "pot", "season", "second", "row", "plantSensors", "minMoisture", ...LAMP_FIELD]);
/** A thing without the fields that are not known here, from a script or a newer version: it is drawn as far as it is understood. The saved thing is not touched. */
export const understood = (x) => (x && typeof x === "object" && x.type ? Object.fromEntries(Object.entries(x).filter(([k]) => FIELDS.has(k) || k === "open" || k === "ground" || k === "entity")) : x);

export function validItems(id, x) {
  if (typeof id !== "string" || /^(__proto__|constructor|prototype)$/.test(id)) return "invalid id";
  if (!x || typeof x !== "object" || Array.isArray(x)) return "the item is not an object";
  if (x.hidden === true) return MODEL_REF_RE.test(id) && Object.keys(x).length === 1 ? true : "invalid hidden object";
  const modeKey = () => (!number(x.x, -1000, 1000) || !number(x.z, -1000, 1000) || !number(x.y, -20, 50) ? "the position is not numbers" : !number(x.aimDir, -3600, 3600) ? "the rotation is not a number" : true);
  if (!FM_ID.test(id) && MODEL_REF_RE.test(id) && "aimDir" in x && !("type" in x)) {
    if (Object.keys(x).some((k) => !["x", "z", "y", "aimDir"].includes(k))) return "unknown field";
    return modeKey();
  }
  if (!FM_ID.test(id)) return "invalid object id";
  if ("copyOf" in x) {
    if (typeof x.copyOf !== "string" || !MODEL_REF_RE.test(x.copyOf) || FM_ID.test(x.copyOf)) return "invalid copy";
    if (nameError(x)) return nameError(x);
    if (Object.keys(x).some((k) => !["copyOf", "nameLabel", "x", "z", "y", "aimDir"].includes(k))) return "unknown field";
    return modeKey();
  }
  if ("entity" in x && ("ent" in x || typeof x.entity !== "string")) return "Invalid entity";
  x = linked(x);
  const t = typeOf(x); if (!t) return "unknown type";
  if (nameError(x)) return nameError(x);
  if (!number(x.x, -1000, 1000) || !number(x.z, -1000, 1000) || !number(x.y, -20, 50)) return "the position is not numbers";
  if (!number(x.aimDir, -3600, 3600)) return "the rotation is not a number";
  if (!validOnesMeasure(x.m, t)) return "the size is not three numbers (cm)";
  if (!validOnesColors(x.f)) return "the colours are not #rrggbb";
  if (typeof x.ent === "string" && !linksOf(t).some((d) => x.ent.startsWith(d + "."))) return "Invalid entity domain";
  if ("plantSensors" in x || "minMoisture" in x) {
    if (!linksOf(t).includes("plant")) return "invalid plant";
    if ("minMoisture" in x && !number(x.minMoisture, 0, 100)) return "invalid moisture limit";
    if ("plantSensors" in x) {
      const links = x.plantSensors;
      if (!links || typeof links !== "object" || Array.isArray(links) || !Object.values(links).includes(x.ent)) return "invalid plant links";
      for (const [role, id] of Object.entries(links)) {
        if (!/^(plant|moisture|illuminance|temperature|conductivity|battery)$/.test(role) || typeof id !== "string" ||
          !(role === "plant" ? /^plant\.[a-z0-9_]{1,200}$/ : /^sensor\.[a-z0-9_]{1,200}$/).test(id)) return "invalid plant sensor";
      }
    }
  }
  const lf = lampField(x, t, true); if (lf !== true) return lf;
  if ("link" in x && !(typeof x.link === "string" && URL_RE.test(x.link))) return "the link is not a web address";
  if (glbError(x)) return glbError(x);
  if ("replaces" in x && !(typeof x.replaces === "string" && MODEL_REF_RE.test(x.replaces))) return "invalid replaced object";
  if ("raised" in x && x.raised !== true) return "invalid height";
  if ("neighbour" in x && x.neighbour !== true) return "invalid owner";
  if ("season" in x && !validSeason(x.season)) return "invalid months";
  if ("second" in x && !(validSecond(x.second) && canStandInTwo(x.type))) return "invalid second place";
  if ("pot" in x && !(x.pot === true && POTTED.has(x.type))) return "invalid pot";
  if ("row" in x && !validRow(x.type, x.row)) return "invalid row of spotlights";
  const lid = kindOf(x.type) === "lid", curtain = (lid || ["curtain", "openCurtain"].includes(x.type)) && typeof x.open === "boolean" || (lid && x.open === "snow"), ground = x.type === "groundSourceHeatPump" && "ground" in x;
  if (ground && !validGround(x.ground)) return "invalid choice of what is in the ground";
  if (Object.keys(x).some((k) => !(curtain && k === "open") && !(ground && k === "ground") && !FIELDS.has(k))) return "unknown field";
  return true;
}

export function normLayer(v) {
  const out = {};
  if (v && typeof v === "object" && !Array.isArray(v)) for (const [id, x] of Object.entries(v)) if (validItems(id, x) === true) out[id] = linked(x);
  return out;
}
export const newItemId = (pre = "fm_") => pre + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const NOT_HIDE = /^(vagg|golv|tak|mark|ground_plot|fonster|altandorr|dorr|ytterdorr|garageport|sockel|bil|trad_|glas|lampa_|takarm_|kronan_|armatur_|sno|dack_|zb_|ent_)/;

const PART = new Set(["ben", "dyna", "dynor", "frame", "handtag", "inre", "hatch", "luckor", "faste", "display", "botten", "side", "sides", "slab", "fot", "fog", "plinth",
  "rear", "galler", "huv", "lock", "edge", "knopp", "front", "kudde", "sits", "backrest", "arm", "close", "shade", "fjader", "peak", "shelf", "hyllor"]);
const isParts = (rest) => { const t = rest.split("_"); return PART.has(t[0]) && t.every((w) => PART.has(w) || /^\d+$/.test(w)); };
export function trunk(n) {
  const t = String(n || "").split("_");
  for (let i = 2; i < t.length; i++) if (isParts(t.slice(i).join("_"))) return t.slice(0, i).join("_");
  return n;
}

function furnitureIndex(d) {
  if (!d || !d.furnishings || typeof d.furnishings !== "object") return null;
  if (!d._mobOf) {
    const m = new Map(), finns = new Set((d.object || []).map((o) => o.n));
    for (const [g, l] of Object.entries(d.furnishings)) if (Array.isArray(l)) for (const n of l) if (finns.has(n) && !m.has(n)) m.set(n, g);
    Object.defineProperty(d, "_mobOf", { value: m, enumerable: false });
  }
  return d._mobOf;
}
/* Known by name: the catalogue's own rows may not have been read yet when the house is drawn. */
const HOUSE_LAMP = /wall(lamp|lantern|lights?)$|^(floodlight|stepLight|deckEdgeLight)$|ceiling(lamp|light|fixture)$|pendant$|chandelier$|^(lightFrame|hangLantern|trackRail|twinSpotRail|recessedSpot|recessedSpotPlate|lm_(lightBulb|spot|panel))$/i;
const own = (o, n) => Object.prototype.hasOwnProperty.call(o, n) && Array.isArray(o[n]);
export function furnitureOf(d, n) { const m = furnitureIndex(d); return (m && (m.get(n) || (own(d.furnishings, n) && n))) || trunk(n); }
export function family(d, n) {
  const mi = furnitureIndex(d);
  if (mi) {
    const g = own(d.furnishings, n) ? n : mi.get(n);
    if (g) return d.furnishings[g].filter((x) => mi.get(x) === g);
  }
  let s = trunk(n);
  if (s !== n && !(d.object || []).some((o) => o.n === s)) s = n;
  const out = [];
  for (const o of d.object || []) if (o.n === s || (o.n.startsWith(s + "_") && isParts(o.n.slice(s.length + 1)))) out.push(o.n);
  return out;
}
/* What somebody added has its own panel. A thing the house was drawn with is furniture of the house, although its id looks the same. */
const isAdded = (d, n) => FM_ID.test(n) && furnitureOf(d, n) === n;
export function canBeHidden(d, n) {
  if (!n || !MODEL_REF_RE.test(n) || isAdded(d, n)) return false;
  const f = family(d, n), lamp = (d.hooks && d.hooks.lampObject) || {};
  return f.some((x) => canHideEn(d, x)) && f.every((x) => canHideEn(d, x) || x in lamp);
}

const NOT_MOVE = /^(vagg|golv_|tak_|mark|ground_plot|fonster|altandorr|dorr|ytterdorr|garageport|sockel)/;
export function canBeMoved(d, n) {
  if (!n || !MODEL_REF_RE.test(n) || isAdded(d, n)) return false;
  const mi = furnitureIndex(d), g = furnitureOf(d, n), f = family(d, g);
  if (!f.length) return false;
  if (!(mi && own(d.furnishings, g))) return canBeHidden(d, g);
  const fixed = new Set([...(d.groups && d.groups.roof || []), ...(d.groups && d.groups.wall || [])]);
  for (const o of d.openings || []) for (const x of o.object || []) fixed.add(x);
  for (const r of d.room || []) { fixed.add(r.floor); for (const x of r.windowPane || []) fixed.add(x); }
  return f.every((x) => !NOT_MOVE.test(x) && !fixed.has(x));
}
function canHideEn(d, n) {
  if (NOT_HIDE.test(n)) return false;
  if (!d._notHide) {
    const s = new Set([...(d.groups && d.groups.roof || []), ...(d.groups && d.groups.wall || [])]);
    for (const o of d.openings || []) for (const x of o.object || []) s.add(x);
    for (const x of Object.keys((d.hooks && d.hooks.lampObject) || {})) if (!HOUSE_LAMP.test(d.planItems?.[x]?.type || "")) s.add(x);   // a lamp out of the catalogue has nothing else tied to it
    for (const x of Object.keys(d.clickable || {})) s.add(x);
    for (const t of d.tv || []) for (const x of t.obj || []) s.add(x);
    const e = d.entityList || {};
    for (const x of Object.values(e.garageDoor || {})) s.add(x);
    if (e.read_object) s.add(e.read_object);
    for (const r of d.room || []) { s.add(r.floor); for (const f of r.windowPane || []) s.add(f); }
    Object.defineProperty(d, "_notHide", { value: s, enumerable: false });
  }
  return !d._notHide.has(n);
}

class Network {
  constructor() { this.p = []; this.i = []; }
  v(x, y, z) { this.p.push(x, y, z); return this.p.length / 3 - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}

/* Bins that are put out for collection: the day is shown at them. */
const BINS = new Set(["wasteBin", "yardBin", "sortingBin"]);
const AIRY = new Set(["climbingTrellis"]);   // thin bars with air between them: light, sun and a camera see through
const mn = (v) => Math.max(0.005, v);
const drawer = (x, y, z, b, h, d, c = "a") => ({ f: "drawer", x, y, z, b: mn(b), h: mn(h), d: mn(d), c });
const cyl = (x, y, z, r1, r2, h, c = "a", n = 14) => ({ f: "cyl", x, y, z, r1: mn(r1), r2: mn(r2), h: mn(h), c, n });
const mesh = (fn) => (...a) => ({ f: "mesh", ...fn(...a) }), FD = () => ({ drawer, cyl, gable: mesh(Delar.gable), ring: mesh(Delar.ring), beam: mesh(Delar.beam) });
const sphere = (x, y, z, r, c = "a") => ({ f: "sphere", x, y, z, r, c });

function draw(network, part, T) {
  if (part.f === "mesh") {
    const o = network.p.length / 3;
    for (let k = 0; k < part.p.length; k += 3) T(network, part.p[k], part.p[k + 1], part.p[k + 2]);
    for (const q of part.i) network.i.push(q + o);
  } else if (part.f === "drawer") {
    const { x, y, z } = part, hb = part.b / 2, hd = part.d / 2;
    const v = [];
    for (const [dx, dy, dz] of [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]) v.push(T(network, x + dx * hb, y + dy * part.h, z + dz * hd));
    network.quad(v[0], v[1], v[2], v[3]); network.quad(v[4], v[7], v[6], v[5]);
    network.quad(v[3], v[2], v[6], v[7]); network.quad(v[1], v[0], v[4], v[5]);
    network.quad(v[2], v[1], v[5], v[6]); network.quad(v[0], v[3], v[7], v[4]);
  } else if (part.f === "cyl") {
    const n = part.n, downward = [], up = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      downward.push(T(network, part.x + c * part.r1, part.y, part.z + s * part.r1));
      up.push(T(network, part.x + c * part.r2, part.y + part.h, part.z + s * part.r2));
    }
    const mn = T(network, part.x, part.y, part.z), mu = T(network, part.x, part.y + part.h, part.z);
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n;
      network.quad(downward[j], downward[k], up[k], up[j]);
      network.i.push(mn, downward[k], downward[j], mu, up[j], up[k]);
    }
  } else if (part.f === "sphere") {
    const LA = 7, LO = 12, rad = [];
    for (let i = 0; i <= LA; i++) {
      const t = (i / LA) * Math.PI, y = -Math.cos(t), rr = Math.sin(t), r = [];
      for (let k = 0; k < LO; k++) { const a = (k / LO) * Math.PI * 2; r.push(T(network, part.x + Math.cos(a) * rr * part.r, part.y + part.r + y * part.r, part.z + Math.sin(a) * rr * part.r)); }
      rad.push(r);
    }
    for (let i = 0; i < LA; i++) for (let k = 0; k < LO; k++) { const j = (k + 1) % LO; network.quad(rad[i][j], rad[i][k], rad[i + 1][k], rad[i + 1][j]); }
  }
}

const MEASURE_PATTERN = 0.005;

const TEMPLATE = {
  drawer: (b, d, h) => [drawer(0, 0, 0, b, h, d)],
  rug: (b, d, h, roof, lift = 0) => { const t = lift + Math.max(0.005, h); return [drawer(0, 0, 0, b, t, d), drawer(0, t, 0, Math.max(0.01, b - 0.16), MEASURE_PATTERN, Math.max(0.01, d - 0.16), "b")]; },
  roundRug: (b, d, h, roof, lift = 0) => { const t = lift + Math.max(0.005, h), r = Math.min(b, d) / 2; return [cyl(0, 0, 0, r, r, t, "a", 40), cyl(0, t, 0, Math.max(0.005, r - 0.08), Math.max(0.005, r - 0.08), MEASURE_PATTERN, "b", 40)]; },
  sofa(b, d, h) {
    const leg = 0.08, sit = Math.min(0.45, h * 0.56), arm = Math.min(0.2, b * 0.14), backrest = Math.min(0.24, d * 0.28), ax = b / 2 - arm / 2;
    const sw = b - 2 * arm - 0.01, bh = Math.min(0.3, (h - sit) * 0.7);
    const out = [drawer(0, leg, 0, b, sit - 0.12 - leg, d), ...Delar.cushions(drawer, 0, sit - 0.12, backrest / 2, sw, 0.12, d - backrest - 0.02, 2, "a"),
      ...Delar.cushions(drawer, 0, sit, -(d / 2 - backrest - 0.05), sw, bh, 0.1, 2, "a"),
      drawer(0, sit - 0.12, -(d / 2 - backrest / 2), b, h - sit + 0.12, backrest), drawer(-ax, sit - 0.12, 0, arm, Math.max(0.05, (h - sit) * 0.55 + 0.12), d), drawer(ax, sit - 0.12, 0, arm, Math.max(0.05, (h - sit) * 0.55 + 0.12), d)];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.06), 0, sz * (d / 2 - 0.06), 0.05, leg, 0.05, "b"));
    return out;
  },
  table(b, d, h) {
    const t = Math.min(0.04, h * 0.2), ah = Math.min(0.08, (h - t) * 0.2), out = [drawer(0, h - t, 0, Math.max(0.02, b - 0.03), t / 2, Math.max(0.02, d - 0.03)), drawer(0, h - t / 2, 0, b, t / 2, d),
      ...Delar.apron(drawer, b, d, h - t - ah, ah, 0.07, 0.02, "b")];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.07), 0, sz * (d / 2 - 0.07), 0.05, h - t, 0.05, "b"));
    return out;
  },
  chair(b, d, h) {
    const sit = Math.min(0.46, h * 0.54), bk = h - sit, out = [drawer(0, sit - 0.04, 0, b, 0.04, d, "a"), drawer(0, sit - 0.06, 0, Math.max(0.02, b - 0.04), 0.02, Math.max(0.02, d - 0.04), "b")];
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.0175), sit, -(d / 2 - 0.02), 0.035, bk, 0.04, "b"));
    out.push(drawer(0, h - 0.06, -(d / 2 - 0.02), Math.max(0.02, b - 0.07), 0.06, 0.04, "a"));
    for (const k of [1, 2]) out.push(drawer(-(b - 0.07) / 2 + k * (b - 0.07) / 3 - 0.01, sit, -(d / 2 - 0.02), 0.02, Math.max(0.02, bk - 0.06), 0.03, "b"));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.03), 0, sz * (d / 2 - 0.03), 0.035, sit - 0.04, 0.035, "b"));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.03), 0.15, 0, 0.02, 0.02, Math.max(0.02, d - 0.07), "b"));
    return out;
  },
  bed(b, d, h) {
    const leg = 0.1, frame = Math.min(0.3, h * 0.35), madr = Math.min(0.2, h * 0.25), gable = 0.06, foot = Math.min(0.3, frame + 0.12), w = b * 0.42, out = [];
    out.push(drawer(0, leg, gable / 2, b, Math.max(0.02, frame - leg), d - gable, "b"), drawer(0, frame, gable / 2, b - 0.04, madr, d - gable - 0.04, "a"),
      drawer(0, 0, -(d / 2 - gable / 2), b, h, gable, "b"), drawer(0, leg, d / 2 - 0.015, b, foot - leg, 0.03, "b"));
    for (const sx of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.03), 0, -(d / 2 - 0.03), 0.05, leg, 0.05, "b"), drawer(sx * (b / 2 - 0.03), 0, d / 2 - 0.03, 0.05, leg, 0.05, "b"),
      drawer(sx * b * 0.23, frame + madr, -(d / 2 - gable - 0.22), w, 0.12, 0.4, "a"));
    out.push(drawer(0, frame + madr, d * 0.12, Math.max(0.02, b - 0.08), 0.05, Math.max(0.02, d * 0.62), "a"));
    return out;
  },
  shelf(b, d, h) {
    const t = 0.02, out = [drawer(-(b / 2 - t / 2), 0, 0, t, h, d), drawer(b / 2 - t / 2, 0, 0, t, h, d), drawer(0, 0, -(d / 2 - 0.005), b, h, 0.01)];
    const n = Math.max(1, Math.round(h / 0.36));
    for (let k = 0; k <= n; k++) out.push(drawer(0, Math.min(h - t, (k * h) / n - (k === n ? t : 0)), 0.005, b - 2 * t, t, d - 0.01));
    if (b > 0.9) out.push(drawer(0, t, 0.005, t, h - 2 * t, d - 0.01));
    out.push(drawer(0, 0, d / 2 - 0.02, Math.max(0.02, b - 2 * t), 0.06, 0.02, "b"));
    return out;
  },
  drawers(b, d, h) {
    const sock = 0.08, out = [drawer(0, sock, -0.01, b, h - sock, d - 0.02), drawer(0, 0, -0.03, b - 0.04, sock, d - 0.06, "b")];
    const n = Math.max(1, Math.round((h - sock) / 0.22));
    for (let k = 0; k < n; k++) out.push(drawer(0, sock + 0.01 + (k * (h - sock)) / n, d / 2 - 0.01, b - 0.02, (h - sock) / n - 0.02, 0.02, "b"));
    for (let k = 0; k < n; k++) out.push(drawer(0, sock + 0.01 + (k + 0.5) * (h - sock) / n - 0.0075, d / 2 - 0.03, Math.min(0.2, b * 0.3), 0.015, 0.02, "a"));
    return out;
  },
  doors(b, d, h) {
    const sock = 0.06, n = Math.max(1, Math.round(b / 0.55)), out = [drawer(0, sock, -0.01, b, h - sock, d - 0.02), drawer(0, 0, -0.03, Math.max(0.02, b - 0.04), sock, Math.max(0.02, d - 0.06), "b")];
    for (let k = 0; k < n; k++) {
      const x = -b / 2 + (k + 0.5) * (b / n);
      out.push(drawer(x, sock, d / 2 - 0.02, b / n - 0.015, h - sock - 0.04, 0.02, "b"), drawer(x + (k % 2 ? -1 : 1) * (b / n / 2 - 0.05), h * 0.5, d / 2 - 0.005, 0.02, 0.14, 0.01, "a"));
    }
    out.push(drawer(0, h - 0.03, d / 2 - 0.01, b, 0.03, 0.02, "a"));
    return out;
  },
  bench(b, d, h) {
    const leg = Math.min(0.1, h * 0.25), out = [drawer(0, leg, -0.01, b, h - leg, d - 0.02)], n = Math.max(1, Math.round(b / 0.6));
    for (let k = 0; k < n; k++) out.push(drawer(-b / 2 + (k + 0.5) * (b / n), leg + 0.02, d / 2 - 0.02, b / n - 0.015, h - leg - 0.06, 0.02, "b"), drawer(-b / 2 + (k + 0.5) * (b / n) + (k % 2 ? -0.05 : 0.05), h - 0.1, d / 2 - 0.005, 0.12, 0.015, 0.01, "a"));
    out.push(drawer(0, h - 0.02, 0, b, 0.02, d, "a"));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(drawer(sx * (b / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.04, leg, 0.04, "b"));
    return out;
  },
  lampItem(b, d, h) {
    const r = Math.min(b, d) / 2, sk = Math.min(h * 0.4, Math.max(0.12, r * 1.3)), foot = Math.max(0.08, r * 0.7);
    return [cyl(0, 0, 0, foot, foot, Math.max(0.015, h * 0.03), "b"), cyl(0, 0, 0, 0.012, 0.012, h - sk * 0.7, "b", 8), cyl(0, h - sk, 0, r, r * 0.72, sk, "a"), cyl(0, h - sk - 0.02, 0, r * 0.25, r * 0.25, 0.04, "b", 10), sphere(0, h - sk * 0.65, 0, Math.max(0.025, r * 0.22), "a"), cyl(0, h - 0.015, 0, r * 0.74, r * 0.74, 0.015, "b", 14)];
  },
  pendant(b, d, h, roof) {
    const r = Math.min(b, d) / 2, ku = Math.min(h * 0.6, Math.max(0.12, r * 0.9)), y0 = roof - h;
    return [cyl(0, roof - 0.03, 0, 0.06, 0.06, 0.03, "b"), cyl(0, y0 + ku, 0, 0.005, 0.005, h - ku - 0.03, "b", 6), cyl(0, y0, 0, r, Math.max(0.03, r * 0.25), ku, "a")];
  },
  ceilingLight(b, d, h, roof) { const r = Math.min(b, d) / 2; return [cyl(0, roof - h, 0, r * 0.9, r, h, "a", 18)]; },
  plantItem(b, d, h) {
    const r = Math.min(b, d) / 2, kr = Math.min(0.4, h * 0.3);
    return [cyl(0, 0, 0, r * 0.55, r * 0.7, kr, "b"), sphere(0, kr * 0.7, 0, Math.max(0.05, Math.min(r, (h - kr * 0.7) / 2)), "a"),
      ...(h - kr > 2.2 * r ? [cyl(0, kr, 0, 0.015, 0.015, h - kr - 2 * r + 0.05, "b", 6), sphere(0, h - 2 * r, 0, r, "a")] : [])];
  },
  tv(b, d, h) {
    const foot = Math.min(0.08, h * 0.12), fr = Math.min(0.02, b * 0.02), dd = Math.min(d, 0.06), sw = Math.max(0.02, b - 2 * fr);
    return [drawer(0, 0, 0, Math.min(b * 0.4, 0.35), 0.015, d, "b"), drawer(0, 0.015, 0, Math.min(b * 0.25, 0.25), 0.012, d * 0.5, "b"), drawer(0, 0.015, -0.01, 0.06, foot, 0.03, "b"),
      drawer(0, foot, -0.002, b, h - foot, Math.max(0.01, dd - 0.004), "a"), drawer(0, foot + fr, dd / 2 - 0.002, sw, Math.max(0.02, h - foot - 2 * fr), 0.004, "b")];
  },
};

Object.assign(TEMPLATE, outdoorTemplates({ drawer, cyl, sphere }));

const SNOW_ON = { sandbox: "a", yardSandbox: "mat", yardManhole: "wood",   // the sand and the lid; the frame around the sand stays bare
  playhouse: "roof", pitchedShed: "roof", porchPlayhouse: "b", slopedWoodStore: "b", sheetPatioRoof: "b", cornerPatioRoofLeft: "b", cornerPatioRoofRight: "b", carport: "b", patioRoof: "a" };   // the colour that only the roof has
/* Roofs and lids that have the same colour as something below them: [the colour, from which part of the height]. Only the faces of that colour that lie open to the sky turn white; the edges, the posts and what stands under the roof keep their colour.
   Without snow are: glass to look through, tables and seats, open vessels and hearths, vehicles in use, machines and pipes that are warm, and what is only sides. */
const SNOW_ABOVE = { woodshed: ["b", 0.9], entrancePorch: ["a", 0.95], caravan: ["a", 0.85], parcelBox: ["a", 0.97], mailboxBank: ["b", 0.975], cableCabinet: ["a", 0.95], electricityMeterCabinet: ["a", 0.99],
  yardMailbox: ["black", 0.95], wasteBin: ["b", 0.95], yardBin: ["steel", 0.95], sortingBin: ["b", 0.94], compost: ["a", 0.95], rainbarrel: ["a", 0.95], cushionbox: ["a", 0.95], mowerDock: ["a", 0.95],
  roofHatch: ["b", 0], roundSpaCover: ["a", 0.9], hotTub: ["q1", 1.001], yardSpa: ["q1", 1.001], roundTub: ["q1", 0.9], kettleGrill: ["a", 0.7], yardGrill: ["black", 0.95], yardGrillGas: ["graphite", 0.95], gasGrill: ["a", 0.8], tripodKettleGrill: ["a", 0.8],
  swingSeat: ["a", 0.85], parasol: ["a", 0.8], cantileverParasol: ["a", 0.8], waterTank: ["a", 0.75] };
/* What a colour of a model is made of, by the names in material-names.js: boards, sheet metal or wood. It is written after the colour in the name of the material, and textureName() reads it there. */
/* In centimetres. What sits in the ceiling and is no higher than this is a part of it, like a sunken spot: it goes away with the ceiling (highOnWalls). A pendant stays, and so does what is connected. */
const FLAT = 6;
const MADE_OF = { sheetPatioRoof: { b: "channelPlastic" }, cornerPatioRoofLeft: { b: "channelPlastic" }, cornerPatioRoofRight: { b: "channelPlastic" }, porchPlayhouse: { a: "shed", b: "shed_roof", deck: "wood" }, yardPlayhouse: { wall: "shed", roof: "shed_roof", wood: "wood" }, pitchedShed: { a: "shed", roof: "shed_roof" }, eavesShedLeft: { a: "lap", roof: "shed_roof" }, eavesShedRight: { a: "lap", roof: "shed_roof" }, slopedWoodStore: { a: "wood", b: "shed_roof" }, lyingSlatScreen: { a: "wood", b: "wood" }, climbingTrellis: { a: "wood" },
  yardWoodStore: { wood: "wood" }, yardSandbox: { wood: "wood" }, yardManhole: { wood: "wood" }, yardOutdoorKitchen: { wood: "wood" }, sandbox: { b: "wood" }, carport: { a: "wood", wood: "wood" },
  ...Object.fromEntries("woodshed raisedBed plankGardenTable octagonTable dogKennel rabbitHutch insectHotel climbingFrame birdTable".split(" ").map((t) => [t, { a: "wood" }])),
  ...Object.fromEntries("picnic plankDeck deckStairs deckStep".split(" ").map((t) => [t, { a: "wood", b: "wood" }])),
  ...Object.fromEntries("fence slatFence gardenGate doubleGate".split(" ").map((t) => [t, { a: "wood_up" }])) };
/* The same for a thing that is all cloth or all wood: every tone of its own two colours. Ultra draws them with photographed linen, weave and oak (photo-surface.js). */
/* An edging stone stands a centimetre or two above the gravel, in cm. The gravel is drawn a little towards the camera (forward() in windowlit-card.js, the same as po 2), and from a distance that was more than the stone is high, so that the stone went away in it. */
const EDGING = 15;
const CLOTH_OF = { sofa: "linen", cornerSofa: "linen", armchair: "linen", looseCushionSofa: "linen", squareTubeSofa: "linen", throwCushion: "linen", curtain: "linen", panelCurtainTrack: "linen", rolledBlind: "linen", rug: "weave", shaggyRug: "weave", roundShaggyRug: "weave", fringedRagRug: "weave", ribbedDoorMat: "weave" };
const matName = (hex) => "fm_" + hex.slice(1).toLowerCase();
/* A part's colour "a+6" or "b-12" is the item's own colour that many per cent lighter or darker, so that boards, stripes and edges follow the colour somebody picks. "glassb" is glass with the second colour. */
const TONE = /^([ab])([+-]\d\d?)$/;
const toned = (hex, by) => "#" + [1, 3, 5].map((k) => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(k, k + 2), 16) * (1 + by / 100)))).toString(16).padStart(2, "0")).join("");

const outsideRooms = (d, f) => !(d.room || []).some((r) => r.box && f.x >= r.box[0] && f.x <= r.box[2] && f.z >= r.box[1] && f.z <= r.box[3]);
/** The ceiling above a thing that hangs from it, measured from its y: that of its own room, when the room has one. */
export function ceilingOver(d, f) {
  const t = TYPES[f.type], all = (d && d.ceilHeight) || 2.5; if (!t || t.modeKey !== "roof" || t.upDrawn !== undefined) return all;
  const room = (d.room || []).find((r) => r.box && f.x >= r.box[0] && f.x <= r.box[2] && f.z >= r.box[1] && f.z <= r.box[3] && Math.abs((r.y || 0) - f.y) < 0.12);
  if (room && room.ceilHeight) return (room.y || 0) + (room.leans ? ceilAt(d, room, f.x, f.z) : room.ceilHeight) - f.y;
  const high = outsideRooms(d, f) ? roofAbove(d, f.x, f.y + 1.2, f.z) - f.y : Infinity; return high < all + 0.5 ? high : all;   // under a porch it hangs from the porch
}
/* Moves the faces of a part that lie open to the sky, above the height y, from one network to another. Which way a face is wound says nothing here, so a face with another one of the same part above it is an underside. */
function skyward(from, open, y) {
  const P = (k) => from.p.slice(3 * k, 3 * k + 3), T = [], keep = [];
  for (let k = 0; k < from.i.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => P(from.i[k + j])), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), n = Math.hypot(up, (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    T.push({ k, a, b, c, up, flat: Math.abs(up) > 0.35 * n, at: [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3) });
  }
  const covers = ({ a, b, c, up }, [x, h, z]) => { const p = ((b[2] - z) * (c[0] - x) - (b[0] - x) * (c[2] - z)) / up, q = ((c[2] - z) * (a[0] - x) - (c[0] - x) * (a[2] - z)) / up, r = 1 - p - q; return p >= 0 && q >= 0 && r >= 0 && p * a[1] + q * b[1] + r * c[1] > h + 0.05; };
  const flat = T.filter((t) => t.flat);
  for (const t of T) {
    const l = from.i.slice(t.k, t.k + 3); if (!t.flat || t.at[1] < y || flat.some((o) => o !== t && covers(o, t.at))) keep.push(...l); else open.i.push(...l.map((q) => open.v(...P(q))));
  }
  from.i = keep;
}
/** Herbs that get a pot when they are put on a table or a bench. In a bed, a planter or on the ground they grow as they are. */
export const POTTED = new Set(["chives", "basil", "parsley", "thyme", "mint"]);
const SOIL = new Set(["flowerbed", "raisedBed", "grassPlanter", "concretePlanter"]), POT = { pot: "#b5674a", potSoil: "#3f3228" };
/** type: the herb, on: the type of what it stands on, or nothing for a thing of the house itself. */
export const needsPot = (type, on) => POTTED.has(type) && !(on && (SOIL.has(on) || (TYPES[on] && TYPES[on].pal && "soil" in TYPES[on].pal)));
/** A herb in its pot, within the size it has: the pot is at most 13 cm high and 15 cm wide. In a pot it grows all year. */
function inPot(t, b, d, h, ceilHeight) {
  const H = Math.min(0.13, h * 0.42), R = Math.min(0.075, b * 0.36, d * 0.36), rim = H * 0.24, up = H * 0.86, cyl = (c, y, r1, r2, e) => ({ f: "cyl", c, x: 0, y, z: 0, h: e, r1, r2, n: 14 });
  const herb = TEMPLATE[t.template](b, d, h - up, ceilHeight, 0).filter((q) => q.c !== "soil");
  for (const q of herb) for (let k = 1; k < q.p.length; k += 3) q.p[k] += up;
  return [cyl("pot", 0, R * 0.68, R * 0.9, H - rim), cyl("pot", H - rim, R, R, rim), cyl("potSoil", H, R * 0.86, R * 0.86, 0.002), ...herb];
}

export function buildObject(id, f, ceilHeight = 2.5, rug = null, season = undefined) {
  const t = TYPES[f.type] || TYPES.drawer, [b, d, h] = f.m.map((v) => v / 100), pot = f.pot === true && POTTED.has(f.type), colours = pot ? { ...t.pal, ...POT } : t.pal, pal = Object.keys(colours || {}), tint = f.type === "sortingBin" ? binLabels(f.nameLabel, t.pal) : colours;
  const fa = (f.f && f.f[0]) || (t.f ? t.f[0] : "#9aa0a6"), fb = (f.f && f.f[1]) || fa;
  const vr = ((f.aimDir || 0) * Math.PI) / 180, c = Math.cos(vr), s = Math.sin(vr);
  const T = (net, lx, ly, lz) => net.v(Math.round((f.x + lx * c + lz * s) * 1000) / 10, Math.round((f.y + ly) * 1000) / 10, Math.round((f.z - lx * s + lz * c) * 1000) / 10);
  const network = { a: new Network(), b: new Network(), l: new Network() }, sky = {}, [white, from] = SNOW_ABOVE[f.type] || [], still = tellsState(f.ent) || !!(f.ent && workOf(f.type, f.ent)), quiet = !!f.ent && !givesLight(f.type, f.ent), moves = still || /^cover\./.test(f.ent || ""), first = linksOf(t)[0], comes = f.ent || (kindOf(f.type) === "lid" && f.open === "snow"), lid = comes || (kindOf(f.type) === "lid" && lidChoice(f) === false);   // comes: a part that is there or not stays a mesh of its own.   // still: parts that move are meshes of their own, "colour|where"
  if (t.lm) {
    const l = lampParts(f.type, f), fin = (v) => Math.round(v * 10000) / 100;
    for (const k of ["a", "b"]) for (let i = 0, q = l[k]; i < q.length; i += 3) network[k].i.push(network[k].v(fin(f.x + q[i] * c + q[i + 2] * s), fin(f.y + q[i + 1]), fin(f.z - q[i] * s + q[i + 2] * c)));
  } else for (const part of f.ent && ["curtain","openCurtain"].includes(f.type) ? fabrics(TEMPLATE[t.template],b,d,h) : pot ? inPot(t, b, d, h, ceilHeight) : t.form ? FORM(t.form, b, d, h) : TEMPLATE[t.template](b, d, h, ceilHeight, rug ? rug.lift : 0, f.open, season, BINS.has(f.type) ? binLetter(f.nameLabel) : f.by?.t, f.sunk, f.variant)) { const top = !!white && part.c === white; if (pal.includes(part.c)) part.c = "y" + pal.indexOf(part.c); const c = /^glassb?$/.test(part.c) || TONE.test(part.c) || /^([bl]|[pq]\d|y\d)$/.test(part.c) ? part.c : "a"; const key = part.move && (moves || part.move === "roof") ? c + "|" + part.move : c; if (c[0] === "q" && !lid) continue; const net = (network[key] ||= new Network()); if (!top) { draw(net, part, T); continue; }
    const own = new Network(), o = net.p.length / 3; draw(own, part, T); skyward(own, sky[key] ||= new Network(), 100 * (f.y + from * h)); for (const q of own.p) net.p.push(q); for (const q of own.i) net.i.push(q + o); }
  const parts = [], material = {};
  for (const nets of [network, sky]) for (const key of Object.keys(nets)) {
    const { p, i } = nets[key], open = nets === sky;
    if (!i.length) continue;
    const [k, where] = (key + "|").split("|", 2);
    const hex = { b: fb, l: "#fff1c9" }[k] || (k[0] === "y" && tint[pal[+k.slice(1)]]) || (TONE.test(k) && toned(k[0] === "b" ? fb : fa, +k.slice(1))) || fa;
    if (k === "glass" || k === "glassb") {
      const own = k === "glass" ? fa : fb, m = "glass_" + matName(own);
      material[m] = { c: own, o: .28 };
      parts.push({ m, p, i, ...(quiet ? { dark: true } : {}), ...(where === "roof" ? { over: true } : where ? { r: where } : {}) });
      continue;
    }
    const made = MADE_OF[f.type]?.[k[0] === "y" ? pal[+k.slice(1)] : k] || (TONE.test(k) && MADE_OF[f.type]?.[k[0]] === "wood" && "wood") || (/^[ab]/.test(k) && Object.hasOwn(CLOTH_OF, f.type) && CLOTH_OF[f.type]), m = matName(hex) + (made ? "__" + made : ""), over = where === "roof"; material[m] = { c: hex.toLowerCase(), ...(made === "channelPlastic" ? { o: 0.9 } : {}) };   // over: hidden with the roof of the house, while the posts stay
    const snow = open || (SNOW_ON[f.type] ? k === SNOW_ON[f.type] || (k[0] === "y" && pal[+k.slice(1)] === SNOW_ON[f.type]) : t.place === "outdoor" && k[0] === "y" && pal[+k.slice(1)] === "roof");   // what lies open to the sky turns white in winter, so it stays a mesh of its own
    const e = !comes && (open || !snow) && parts.find((x) => x.m === m && !x.snow === !snow && !x.over === !over);
    if (e) { const o = e.p.length / 3; for (const q of p) e.p.push(q); for (const q of i) e.i.push(q + o); }
    else parts.push(Object.assign({ m, p, i }, snow ? { snow } : {}, over ? { over } : {}, rug ? { po: rug.level + (k === "b" ? 1 : 0) } : f.type === "gardenEdging" && f.m[2] <= EDGING ? { po: 2 } : {}, quiet || f.ent && (t.form && first === "light" ? k === (t.lit === "a" ? "b" : "a") : k === "b" || (k === "a" && first === "light" && network.l.i.length)) ? { dark: true } : {}, comes && ((!over && where) || k[1]) ? { r: over ? k : where || k } : {}));
  }
  if (f.ent && !quiet && parts.length && parts.every(p=>p.dark)) delete parts[0].dark;
  return { o: { n: id, fm: true, ...(t.mount === "wall" && !f.ent ? (f.type === "wallTablet" ? { follows: true } : { wall: true }) : {}), ...(t.modeKey === "roof" && !f.ent && f.m[2] <= FLAT ? { ceiling: true } : {}), ...(t.mount === "roof" ? { roof: true } : {}), ...(t.carries === "roof" ? { carries: true } : {}), ...(COVERS.has(f.type) ? { covers: true } : {}), ...(f.type === "plankDeck" ? { deck: true } : {}), d: parts }, material };
}

function frame(os) {
  let x1 = Infinity, y1 = Infinity, z1 = Infinity, x2 = -Infinity, y2 = -Infinity, z2 = -Infinity;
  for (const o of os) for (const { p } of o.d || []) for (let i = 0; i < p.length; i += 3) { x1 = Math.min(x1, p[i]); x2 = Math.max(x2, p[i]); y1 = Math.min(y1, p[i + 1]); y2 = Math.max(y2, p[i + 1]); z1 = Math.min(z1, p[i + 2]); z2 = Math.max(z2, p[i + 2]); }
  return [x1, y1, z1, x2, y2, z2];
}

export function fixedOnesRugs(object) {
  const out = [];
  for (const o of object || []) {
    if (o.fm || !/matta/i.test(o.n || "")) continue;
    const [x1, y1, z1, x2, y2, z2] = frame([o]);
    if (y2 - y1 > 3 || (x2 - x1) * (z2 - z1) < 5000) continue;
    out.push({ x: (x1 + x2) / 200, z: (z1 + z2) / 200, aimDir: 0, b: (x2 - x1) / 100, d: (z2 - z1) / 100, y: y1 / 100, peak: y2 / 100, level: 0 });
  }
  return out;
}
function overlaps(p, q) {
  const ax = (r) => { const v = ((r.aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v); return [[c, -s, r.b / 2], [s, c, r.d / 2]]; }, P = ax(p), Q = ax(q), dx = q.x - p.x, dz = q.z - p.z;
  for (const [nx, nz] of [...P, ...Q]) {
    const rad = [...P, ...Q].reduce((s, [x, z, h]) => s + Math.abs(x * nx + z * nz) * h, 0);
    if (Math.abs(dx * nx + dz * nz) > rad - 0.001) return false;
  }
  return true;
}
/** A thing of this type has something other than a floor to hold it up: the ceiling, a wall, or a height of its own. For roomAt in room-at.js. */
export const aloft = (type) => { const t = TYPES[type]; return !!t && (t.modeKey === "roof" || t.modeKey === "height" || t.mount === "wall" || t.mount === "ceiling" || HANGS_HIGH.has(type)); };
const LOW = 6;   // cm: a floor is 4 cm thick, so what is lower than this would be hidden in it, or nearly
/** A rug or a mat saved at the height of the room is drawn on top of its floor, not inside it. The saved place is untouched. */
export function onFloor(d, f) {
  const t = f && TYPES[f.type]; if (!t || t.lm || t.mount || !(f.m && f.m[2] <= LOW)) return f;
  const r = roomAt(d && d.room, f.x, f.z, { y: f.y }); if (!r || f.y < (r.y || 0) - 0.01) return f;
  const y = floorTop(d, r); return f.y < y && y - f.y < 0.1 ? { ...f, y } : f;
}
export function measureLayer(layer, fixedOnes = []) {
  const laid = fixedOnes.slice(), out = {};
  const m = Object.entries(layer).filter(([, f]) => isRug(f.type)).sort(([i, f], [j, g]) => g.m[0] * g.m[1] - f.m[0] * f.m[1] || (i < j ? -1 : 1));
  for (const [id, f] of m) {
    const r = { x: f.x, z: f.z, aimDir: f.aimDir, b: f.m[0] / 100, d: f.m[1] / 100, y: f.y, level: 1 }; let lift = 0;
    for (const u of laid) if (Math.abs(u.y - r.y) < 0.1 && overlaps(u, r)) { lift = Math.max(lift, u.peak - r.y + 0.002); r.level = Math.max(r.level, u.level + 2); }
    r.peak = r.y + lift + Math.max(0.005, f.m[2] / 100) + MEASURE_PATTERN;
    laid.push(r); out[id] = { lift, level: Math.min(r.level, 15) };
  }
  return out;
}

export const orgObject = (d, n) => { const o = (d && d._fmOrg && d._fmOrg.get(n)) || ((d && d.object) || []).find((q) => q.n === n) || null; return o && sinks ? sinks.whole(o) : o; };   // without the hole for a sink

export function furnitureMeasure(d, g) {
  const [x1, y1, z1, x2, y2, z2] = frame(family(d, g).map((n) => orgObject(d, n)).filter(Boolean));
  if (!(x2 >= x1)) return null;
  return { x: (x1 + x2) / 200, z: (z1 + z2) / 200, y: y1 / 100, b: (x2 - x1) / 100, d: (z2 - z1) / 100, h: (y2 - y1) / 100 };
}

export function mover(m, f) {
  const v = ((f.aimDir || 0) * Math.PI) / 180, c = Math.cos(v), s = Math.sin(v), cx = m.x * 100, cz = m.z * 100, nx = f.x * 100, nz = f.z * 100, dy = (f.y - m.y) * 100;
  return (x, y, z) => { const lx = x - cx, lz = z - cz; return [Math.round((nx + lx * c + lz * s) * 10) / 10, Math.round((y + dy) * 10) / 10, Math.round((nz - lx * s + lz * c) * 10) / 10]; };
}
function relocateParts(o, T) {
  return (o.d || []).map((part) => {
    const p = new Array(part.p.length);
    for (let i = 0; i < p.length; i += 3) { const q = T(part.p[i], part.p[i + 1], part.p[i + 2]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; }
    return Object.assign({}, part, { p });
  });
}

export function copyOfObject(d, id, f) {
  const m = furnitureMeasure(d, f.copyOf); if (!m) return null;
  const T = mover(m, f), parts = [];
  for (const n of family(d, f.copyOf)) { const o = orgObject(d, n); if (o) parts.push(...relocateParts(o, T)); }
  return parts.length ? { n: id, fm: true, copyOf: f.copyOf, d: parts } : null;
}

/* The things the house was drawn with (d.planItems), each as a piece of furniture of its own: they are moved, turned, copied, hidden and replaced like the rest of the house's furniture.
   A group's name says rug where it lies on the floor (matta), as in the rest of the model. A lamp on a wall or in the ceiling is one of them. A deck and a mower that drives have their own tools or stay. */
const STAYS = /^(robotMower|car|plankDeck|deckStairs|deckStep|deckRail|patioRoof|yardManhole)$/, RUG_LIKE = /rug$|mat$|^rubberTiles$|^floorGuard$/i;
function houseFurniture(d) {
  const items = Object.entries((d && d.planItems) || {}), nameLabel = {}; if (!items.length) return { d, nameLabel };
  const taken = new Set(Object.values(d.furnishings || {}).flat()), drawn = new Set((d.object || []).map((o) => o.n)), lamp = (d.hooks && d.hooks.lampObject) || {}, more = {};
  for (const [id, f] of items) {
    if (!drawn.has(id)) continue;
    nameLabel[id] = f.nameLabel;
    if (taken.has(id) || (STAYS.test(f.type) && !(f.type === "car" && f.second)) || (String(lamp[id] || "").startsWith("light.") && !/(table|floor)lamp$|^lightPole$/i.test(f.type) && !HOUSE_LAMP.test(f.type))) continue;
    const g = (RUG_LIKE.test(f.type) ? "item_matta_" : "item_") + id.slice(3); more[g] = [id]; nameLabel[g] = f.nameLabel;
  }
  // a group that the home named itself, without a name to read, is called what its first item is called, and +2 when there are two more
  for (const [g, l] of Object.entries(d.furnishings || {})) { const own = l.filter((n) => nameLabel[n]); if (own.length && !(d.furnitureName || {})[g]) nameLabel[g] = nameLabel[own[0]] + (own.length > 1 ? ` +${own.length - 1}` : ""); }
  return { d: Object.keys(more).length ? Object.assign({}, d, { furnishings: Object.assign({}, d.furnishings, more) }) : d, nameLabel };
}
/* An item that only has a code for a name, such as lamp_in_the_hall, is called what its device is called in Home Assistant. */
export function deviceNames(d, hass) {
  const out = {}, S = (hass && hass.states) || {};
  for (const [id, f] of Object.entries((d && d.planItems) || {})) { const n = f.ent && /^[a-z0-9]+(_[a-z0-9]+)+$/.test(f.nameLabel || "") && S[f.ent] && S[f.ent].attributes.friendly_name; if (n) { out[id] = n; for (const [g, l] of Object.entries(d.furnishings || {})) if (l.length === 1 && l[0] === id && !(d.furnitureName || {})[g]) out[g] = n; } }
  return out;
}
/* Where the house's own things are after they have been moved or hidden: the lawn mower's station, the walk and the light over a worktop ask for it. */
function planItemsNow(items, move, hidden) {
  return Object.fromEntries(Object.entries(items).filter(([id]) => !hidden.has(id)).map(([id, f]) => {
    const m = move.get(id); if (!m) return [id, f];
    const [x, y, z] = m.T(f.x * 100, f.y * 100, f.z * 100); return [id, Object.assign({}, f, { x: x / 100, y: y / 100, z: z / 100, aimDir: ((f.aimDir || 0) + m.aimDir) % 360 })];
  }));
}

/* Two alike beside each other must not have the same notes on their doors: the second one gets a variant of its own. The first one looks as it always has. */
const PATTERNED = new Set(["photoFridge", "twinDoorFridge"]);
/** Two steps along a deck that meet round a corner share it on the diagonal, so that the lines between their boards meet too: { id: [left, right] }, each end as [where at the front, where at the back] in metres from the left edge, null for a straight end. */
export function stepCorners(items) {
  const S = items.filter(([, f]) => f.type === "deckStep").map(([id, f]) => { const v = (f.aimDir || 0) * Math.PI / 180, [b, d, h] = f.m.map((q) => q / 100); return { id, f, b, d, h, u: [Math.cos(v), -Math.sin(v)], n: [Math.sin(v), Math.cos(v)] }; }), out = {}, dot = (p, q) => p[0] * q[0] + p[1] * q[1];
  const end = (A, B) => { const c = dot([B.f.x - A.f.x, B.f.z - A.f.z], A.u), way = c < 0 ? -1 : 1; return Math.abs(way * A.b / 2 - c) <= B.d / 2 + 0.06 && A.b > B.d ? { c, way } : null; };
  for (const A of S) for (const B of S) {
    if (A === B || Math.abs(dot(A.u, B.u)) > 0.01 || Math.abs(A.f.y - B.f.y) > 0.01 || Math.abs(A.h - B.h) > 0.01 || (A.f.f || [])[0] !== (B.f.f || [])[0]) continue;
    const a = end(A, B), b = a && end(B, A); if (!b) continue;
    const front = -b.way * dot(B.u, A.n) > 0 ? -1 : 1, at = (s) => A.b / 2 + a.c + a.way * (s * B.d / 2 - 0.002);   // the other one goes off to its front: the cut is shorter there
    (out[A.id] ||= [null, null])[a.way < 0 ? 0 : 1] = [at(front), at(-front)];
  }
  return out;
}
function variants(d, poster, hidden) {
  const seen = Object.entries(d.planItems || {}).filter(([id, f]) => PATTERNED.has(f.type) && !hidden.has(id)).map(([id, f]) => ({ f, v: d.unlike?.[id] || 0 })), out = {};
  for (const [id, f] of poster) if (PATTERNED.has(f.type)) {
    const near = new Set(seen.filter((q) => q.f.type === f.type && Math.hypot(q.f.x - f.x, q.f.z - f.z) < 3).map((q) => q.v)); let v = 0; while (near.has(v)) v++;
    seen.push({ f, v }); if (v) out[id] = v;
  }
  const own = new Set(poster.map(([id]) => id)), corners = stepCorners([...Object.entries(d.planItems || {}).filter(([id]) => !own.has(id) && !hidden.has(id)), ...poster.filter(([, f]) => !f.hidden && f.m)]);
  for (const id in corners) if (own.has(id)) out[id] = corners[id];
  return out;
}
/** An item with the variant that it has in the home, for those who draw one of its shapes anew. */
export const asDrawn = (d, id, f) => (d?.unlike?.[id] ? { ...f, variant: d.unlike[id] } : f);

/* A lamp of the house that somebody has moved, and then the house file was changed and has another id for it: it is still the lamp with the same light in Home Assistant, and it stays where it was moved. Only when one single lamp has that light: of several nobody can say which it was. */
function sameLamp(d, f) {
  if (!f.replaces || !String(f.ent || "").startsWith("light.") || !HOUSE_LAMP.test(f.type) || own(d.furnishings || {}, f.replaces)) return "";
  const lamp = (d.hooks && d.hooks.lampObject) || {}, l = Object.keys(d.planItems || {}).filter((id) => lamp[id] === f.ent && HOUSE_LAMP.test(d.planItems[id].type)); return l.length === 1 && canBeHidden(d, l[0]) ? l[0] : "";
}

const MAX_LAMPS = 5000;
/* The house as it was built, also when something stands in its second place at the moment. */
const atFirst = (d) => (d && (d.object || []).some((o) => o.at) ? { ...d, object: d.object.map((o) => (o.at ? { ...o, d: o.first, at: 0, first: undefined } : o)) } : d);
export function layerOn(house, layer, season) {
  house = atFirst(house);
  if (sinks && house?.sunkIn && Object.keys(normLayer(layer)).length) house = { ...house, object: house.object.map(sinks.whole) };   // the holes are cut again below, where the sinks are now
  const { d, nameLabel } = houseFurniture(house);
  const poster = Object.entries(normLayer(layer)).map(([id, f]) => [id, onFloor(d, settle(d, f))]);   // on a slope: where the ground is now, the saved place is untouched
  if (!d || !poster.length) return { d, nameLabel, hiddenOnes: new Set(), count: 0, relocated: {} };
  const hiddenOnes = new Set(), freshOnes = [], conn = {}, tv = [], material = Object.assign({}, d.material);
  for (const [id, f] of poster) {
    const n = f.hidden ? id : f.replaces;
    if (n && canBeHidden(d, n)) for (const x of family(d, n)) if (canHideEn(d, x)) hiddenOnes.add(x);
  }
  for (const [, f] of poster) { const n = !f.hidden && sameLamp(d, f); if (n) hiddenOnes.add(n); }

  const move = new Map(), turned = new Map(), org = new Map(), relocated = {};
  for (const [g, f] of poster) {
    if (f.hidden || f.type || f.copyOf || FM_ID.test(g) || !canBeMoved(d, g) || furnitureOf(d, g) !== g) continue;
    const m = furnitureMeasure(d, g); if (!m) continue;
    const T = mover(m, f);
    for (const n of family(d, g)) if (!hiddenOnes.has(n)) { move.set(n, T); turned.set(n, { T, aimDir: f.aimDir || 0 }); }
    relocated[g] = { from: m, to: { x: f.x, z: f.z, y: f.y, aimDir: f.aimDir } };
  }
  let object0 = d.object, lamps = d.lamps, outdoorLamps = d.outdoorLamps;
  if (move.size) {
    object0 = d.object.map((o) => { const T = move.get(o.n); if (!T) return o; org.set(o.n, o); return Object.assign({}, o, { d: relocateParts(o, T) }, o.core && { core: undefined }); });
    lamps = (d.lamps || []).map((l) => { const T = move.get(l.object); if (!T) return l; const q = T(l.x * 100, l.y * 100, l.z * 100); return Object.assign({}, l, { x: q[0] / 100, y: q[1] / 100, z: q[2] / 100 }); });
  }

  if (hiddenOnes.size) lamps = lamps && lamps.filter((l) => !hiddenOnes.has(l.object));   // no light is left where the lamp was
  const F = Object.entries(relocated).filter(([g]) => d.furnitureName && g in d.furnitureName).map(([, { from: m, to }]) => ({ m, T: mover(m, to) }));
  if (F.length && outdoorLamps) outdoorLamps = outdoorLamps.map((u) => {
    let n = 0; const p = u.p.map((q) => { const f = F.find(({ m }) => Math.abs(q[0] - m.x) <= m.b / 2 + 0.15 && Math.abs(q[2] - m.z) <= m.d / 2 + 0.15 && q[1] >= m.y - 0.05 && q[1] <= m.y + m.h + 0.15); if (!f) return q; n++; return f.T(q[0] * 100, q[1] * 100, q[2] * 100).map((v) => v / 100); });
    return n ? Object.assign({}, u, { p }) : u;
  });
  const place = { trampoline: "trampolin" }, patios = F.length && d.patios && d.patios.map((u) => {
    const f = relocated[place[u.id] || u.id]; if (!f || !u.box) return u; const x = f.to.x - f.from.x, z = f.to.z - f.from.z; return Object.assign({}, u, { box: [u.box[0] + x, u.box[1] + z, u.box[2] + x, u.box[3] + z] });
  });
  const remaining = object0.filter((o) => !hiddenOnes.has(o.n)), rugs = measureLayer(Object.fromEntries(poster.filter(([, f]) => f.type)), fixedOnesRugs(remaining));
  const dOrg = org.size ? Object.assign({}, d, { _fmOrg: org }) : d;
  let lampN = 0; const unlike = variants(d, poster, hiddenOnes);
  const last = poster.filter(([, f]) => !f.hidden && TYPES[f.type]?.modeKey === "roof" && outsideRooms(d, f));   // after the roofs from the catalogue: it may hang from one of them
  for (const [id, f] of last.length ? poster.filter((q) => !last.includes(q)).concat(last) : poster) {
    if (f.hidden || !FM_ID.test(id)) continue;
    if (f.copyOf) {
      const o = copyOfObject(dOrg, id, f);
      if (o) { freshOnes.push(o); nameLabel[id] = f.nameLabel; }
      continue;
    }
    if (TYPES[f.type].lm && (lampN += f.seg || 1) > MAX_LAMPS) { if (lampN - (f.seg || 1) <= MAX_LAMPS) console.warn(`sg-hus-3d: more than ${MAX_LAMPS} added lamps, the rest are not drawn`); continue; }
    let b;
    try {
      const fit = fitRoom?.(d.room, f);
      b = buildObject(id, asDrawn({ unlike }, id, fit?.item || f), fit?.ceiling ?? ceilingOver(last.some(([n]) => n === id) ? { ...d, object: remaining.concat(freshOnes) } : d, f), rugs[id], season);
      fit?.cut?.(remaining);
    } catch (e) { console.error("sg-hus-3d: the item could not be drawn", id, e); continue; }
    const { o, material: m } = b;
    for (const k in m) if (!material[k]) material[k] = m[k];
    if (BINS.has(f.type)) o.bin = f.nameLabel;
    if (AIRY.has(f.type)) o.airy = true;
    if (f.season) o.season = f.season;
    freshOnes.push(o); nameLabel[id] = f.nameLabel;
    if (f.ent && !["curtain","openCurtain"].includes(f.type)) linksOf(TYPES[f.type])[0] === "media_player" && !workOf(f.type) ? tv.push({ nameLabel: f.nameLabel, obj: [id], player: [f.ent] }) : (conn[id] = f.ent);
  }
  /* A switch on the wall that is connected to a lamp is a button for it, and never the lamp itself: the lamp keeps its own place, its own glow and its own room. */
  const types = new Map(poster.map(([id, f]) => [id, f.type])), press = Object.fromEntries(Object.entries(conn).filter(([id, e]) => e.startsWith("light.") && isSwitch(types.get(id)))); for (const id in press) delete conn[id];
  const object = remaining.concat(freshOnes), out = Object.assign({}, d, { object, material, lamps }, tv.length ? { tv: (d.tv || []).concat(tv) } : {}, outdoorLamps ? { outdoorLamps } : {}, patios ? { patios } : {}, d.planItems && (turned.size || hiddenOnes.size) ? { planItems: planItemsNow(d.planItems, turned, hiddenOnes) } : {},
    Object.keys(press).length ? { clickable: { ...d.clickable, ...press } } : {}, Object.keys(conn).length ? { hooks: Object.assign({}, d.hooks, { lampObject: Object.assign({}, d.hooks && d.hooks.lampObject, conn) }) } : {});
  if (org.size) Object.defineProperty(out, "_fmOrg", { value: org, enumerable: false });
  const items = { ...out.planItems, ...Object.fromEntries(poster.filter(([, f]) => f.type)) };
  if (Object.values(items).some(f => f?.type === "pool")) insetPools(object, new Map(), items, (out.mark?.level || 0) * 100);
  const sunkIn = sinks?.insetSinks(object, items, (f) => { const r = roomAt(d.room, f.x, f.z, { y: f.y }); return r ? floorTop(d, r) : 0; }, (id, f) => buildObject(id, f).o);
  if (Object.keys(unlike).length) out.unlike = { ...d.unlike, ...unlike };
  if (sunkIn?.length) out.sunkIn = sunkIn; else delete out.sunkIn;
  return { d: out, nameLabel, hiddenOnes, count: freshOnes.length, relocated };
}
