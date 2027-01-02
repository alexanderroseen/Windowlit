/* What a room is used for: the only place that decides it for the heating. First what the drawing says (a balcony, a carport), then the name, then the icon of the area
   in Home Assistant, then a garage door, then what stands in the room. What none of them answers is null: nobody gets advice that is built on a guess.
   The words are those of the light levels (TARGET_VALUES in room-words.js), so a language that is added there works here too.
   A list in the home's own file goes first, and is read by whoever asks (fn/heat.js). Only reads the model and what is furnished, saves nothing. */
import { useByArea } from "./area-icon.js";
import { TARGET_VALUES } from "./room-words.js";
import { said } from "./home-words.js";
import { PLACES, named } from "./name-words.js";
import { isPlotName } from "./room-areas.js";
import { cornersOf, leaf, openRooms } from "./outer-doors.js";
import { within } from "./ground-height.js";
import { ceilOf } from "./room-at.js";

const USE = { storage: "storage", garage: "garage", sauna: "sauna", kitchen: "kitchen", badrum: "bath", "laundry room": "laundry", stairs: "stairs", arbetsrum: "office", gym: "gym", sovrum: "bedroom", hold: "hall", vardagsrum: "living" };
const OUTDOORS = /balkong|balcon|altan|terrass|terrace|patio|veranda|loggia|uteplats|carport/i, SHED = /(^|[^a-zåäö])(sheds?|skjul|(?!dachboden)\w*bod(en)?|workshop|verkstad)($|[^a-zåäö])/i, RELAX = /relax/i, LAUNDRY = /tv[äa]tt\w*/gi;
// The other languages, in whole words: a "Balkonzimmer" is a room with a balcony. A cellar is no storeroom, and a garden house may be a guest room: both stay unknown.
const OPEN_AIR = named(PLACES.patio + "|*terras|dachterrasse|*balkon|balkone|balkonen|balcón|balcones|*parveke|parvekkeen|avokuisti|tarasie|lodżia|autokatos|wiata|ganek|azotea|porche|portico|tettoia|overkapping|platting|kuisti|posto auto coperto|abri (?:de )?voiture|abri auto|(?:sun|roof|pool|back|front)? ?deck(?! (?:storage|room|box))|porch(?! (?:closet|room|storage))");
const SHEDS = named("*schuppen|*werkstatt|*schuur|schuurtje|*werkplaats|*skur(?:et)?|udhus|uthus(?:et)?|outbuilding|tool ?room|remise|*værksted(?:et)?|*verksted(?:et)?|*vaja|*verstas|liiteri|abri(?: de jardin)?|cabanon|atelier|cobertizo|taller|caseta del? (?:jardín|herramientas)|capann(?:o|a)(?: degli attrezzi)?|officina|szopa|*warsztat|składzik");
const word = (label) => (TARGET_VALUES.find((r) => r[1] === label) || [/$^/])[0];

/* What stands in a room and says what it is. The first line that fits counts: a car before a workbench, a sofa before a bed (a studio). */
const COOKERS = "stove kitchenRow islandHob islandHobSink ovenBaseCabinet woodCooker", FIRES = "fireplace hoodedFireplace cornerBrickFireplace roundTiledStove cornerTiledStove";
const THINGS = Object.entries({
  garage: "car carModel suvCar carHatchback carEstate carSedan carSmallElectric carVan carMinivan carCrossover carPickup",
  bath: "toilet tallCisternToilet shower bathtub builtInBathtub rainShower",
  sauna: "saunabench tieredSaunaBench saunaHeater",
  living: "sofa chaiseSofa looseCushionSofa familySofa cornerSofaLeft cornerSofaRight chaiseSofaLeft chaiseSofaRight sofaBed diningTable solidWoodTable ovalDiningTable extendingTable roundExtendingTable tvWall",
  kitchen: COOKERS + " sinkUnit",
  bedroom: "bed bunkbed boxSpringBed lowPlatformBed slatHeadBed drawerBed boxBed loftBed daybed juniorBed crib slattedCot",
  office: "desk monitorDesk sitStandDesk cornerDeskLeft cornerDeskRight drawerDesk writingBureau",
  laundry: "washer dryer washerDryerStack dryingCabinet", storage: "workbench chipboardWorkbench tyreRack",
}).map(([use, l]) => [use, new Set(l.split(" "))]);
const HOT = { cooker: new Set(COOKERS.split(" ")), fire: new Set(FIRES.split(" ")) };

export const floorOf = (r) => r.y || 0;
/** Does the height y (metres) lie between the floor and the ceiling of the room? */
export const onLevel = (d, r, y) => floorOf(r) <= y && floorOf(r) + ceilOf(d, r) > y;

/** The type of a thing, also of a copy. all: everything furnished. */
export const kindOf = (d, all, f) => { if (f.type || !f.copyOf) return f.type; const g = (d.furnishings || {})[f.copyOf], from = all[f.copyOf] || (Array.isArray(g) && all[g[0]]); return from && from.type; };
/** Everything furnished that stands indoors: { type, room, box }. */
export function things(k) {
  const d = k._data, all = { ...d.planItems, ...k._fmStorage }, boxes = k._objBox ? k._objBox() : new Map(), out = [];
  for (const [id, f] of Object.entries(all)) {
    const type = f && !f.hidden && kindOf(d, all, f); if (!type) continue;
    const b = boxes.get(id), x = b ? (b.min.x + b.max.x) / 2 : f.x, z = b ? (b.min.z + b.max.z) / 2 : f.z, y = (b ? b.min.y : f.y || 0) + 0.3; if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
    const r = (d.room || []).find((q) => q.box && onLevel(d, q, y) && within(x, z, cornersOf(q))); if (!r) continue;
    out.push({ type, room: r.id, ...(f.ent ? { ent: f.ent } : {}), box: b ? [b.min.x, b.min.z, b.max.x, b.max.z] : [x, z, x, z] });
  }
  return out;
}
/** The connected things that stand in the rooms, for a picture that knows nothing else of the drawing: Map of room id → entities. A lamp is not one of them: it has its own place. */
export function connectedIn(k) {
  const by = new Map(); for (const { ent, room } of things(k)) if (typeof ent === "string" && !/^(light|switch)\./.test(ent) && !by.get(room)?.includes(ent)) by.set(room, [...(by.get(room) || []), ent]);
  return by;
}
/** The cookers or the fireplaces of a room, as boxes [x0, z0, x1, z1]. sort: "cooker" or "fire". */
export const hotThings = (list, room, sort) => list.filter((t) => t.room === room && HOT[sort].has(t.type)).map((t) => t.box);

// The garden and the plot have one list, in room-areas.js, and it is asked first: it has languages that nothing else here has.
const outside = (name) => { if (isPlotName(name)) return true; const own = said("rooms", name); return own ? own.kind === "outdoors" : OUTDOORS.test(name || "") || OPEN_AIR(name); };
function byName(name) {
  const own = said("rooms", name); if (own) return own.kind === "none" || own.kind === "outdoors" ? null : own.all.has("living") && (own.kind === "kitchen" || own.kind === "bedroom") ? "living" : own.kind;
  if (SHED.test(name) || SHEDS(name)) return "storage";
  const hit = TARGET_VALUES.find(([re]) => re.test(name)), use = hit ? USE[hit[1]] : null;
  // "Living room and kitchen" is a living room, and so is "TV room with a bed": people sit there. "Tvättstuga" is no TV room.
  if ((use === "kitchen" || use === "bedroom") && word("vardagsrum").test(name.replace(LAUNDRY, ""))) return "living";
  return use === "living" && RELAX.test(name) ? "relax" : use;
}
/** The use a name alone tells, "outdoors" for a terrace or a balcony, null when it says nothing. */
export const useByName = (name) => (outside(name) ? "outdoors" : byName(name));
/** The same for a room in the home k: by its name, else by the icon of its area. */
export const useOfRoom = (k, r) => useByName(String(r.nameLabel || r.id || "")) ?? useByArea(k?._hass, k?._data, r);
const posts = new WeakMap();
/** A balcony, a carport, or a room that is called a terrace. Asked often, so the shape is read once for each model. */
export function isOutdoors(d, r) {
  if (r.outdoor || r.type === "balcony" || outside(r.nameLabel)) return true;
  if (!posts.has(d)) posts.set(d, openRooms(d, (d.room || []).filter((q) => q.box && !q.outdoor && q.type !== "balcony")));
  return posts.get(d).has(r);
}
/** The rooms a garage door opens into. */
function withGate(d, rooms) {
  const out = new Set();
  for (const o of d.object || []) { const g = /^garageport_/.test(o.n) && leaf(o); if (!g) continue; const a = (g.angle * Math.PI) / 180;
    for (const m of [0.6, -0.6]) { const r = rooms.find((q) => onLevel(d, q, g.low + 0.3) && within(g.x + Math.cos(a) * m, g.z + Math.sin(a) * m, cornersOf(q))); if (r) out.add(r.id); } }
  return out;
}

/** { room id: { use, kitchen } } for every room. use: outdoors, garage, storage, sauna, stairs, kitchen, bath, laundry, bedroom, hall, gym, office, living, relax or null.
 *  kitchen: there is a kitchen in the room, also when it is a living room. */
export function roomUses(k, list = things(k)) {
  const d = k._data, rooms = (d.room || []).filter((r) => r.box), gates = withGate(d, rooms), out = {};
  for (const r of d.room || []) {
    const name = String(r.nameLabel || r.id || ""), own = new Set(list.filter((t) => t.room === r.id).map((t) => t.type)), inside = (THINGS.find(([, types]) => [...own].some((t) => types.has(t))) || [null])[0];
    const use = isOutdoors(d, r) ? "outdoors" : byName(name) || useByArea(k._hass, d, r) || (gates.has(r.id) ? "garage" : inside);
    out[r.id] = { use, kitchen: use === "kitchen" || (use === "living" && (word("kitchen").test(name) || !!said("rooms", name)?.all.has("kitchen") || [...own].some((t) => HOT.cooker.has(t)))) };
  }
  return out;
}

/** Where people spend time and a thermostat says something about the home. */
export const isLivedIn = (u) => !!u && ["living", "relax", "office"].includes(u.use);
/** What is not heated unless somebody has said what heats it. */
export const isCold = (u) => !!u && ["outdoors", "garage", "storage", "sauna"].includes(u.use);
