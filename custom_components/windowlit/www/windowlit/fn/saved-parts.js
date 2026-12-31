/* What each part of a home can look like when it is saved. The module that shows the part and the twin file (../twin.js) ask the same rule here, so everything that can be saved can also be
   read back from a file. Only small rules with nothing to load. The parts with a larger form have their rule in the module that owns it: kit.js, surfaces.js, heat.js, home-binder.js …
   A rule for one entry gives true, or what is wrong in words. */
export const isMap = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
export const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;
const entity = (id) => typeof id === "string" && ENTITY.test(id), words = (v, max, long) => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string" && x.length <= long);
/** The entries that follow the rule. What does not is left out where it is read, and stays as it is where it is saved. */
export const only = (v, rule) => Object.fromEntries(Object.entries(isMap(v) ? v : {}).filter(([id, x]) => rule(id, x) === true));

// ---- places and angles
/** Kinds of things that had a Swedish word in what was saved before 15 December 2026. */
const KIND_WAS = { vaxt: "plantItem", nat: "network" };
export const kindNow = (id) => String(id).replace(/^(vaxt|nat):/, (_, k) => KIND_WAS[k] + ":");
export const kindBefore = (id) => String(id).replace(/^(plantItem|network):/, (_, k) => (k === "network" ? "nat:" : "vaxt:"));
/** The same map with the ids of now. One that is saved in both ways has the newer. */
export function kindsNow(v) { const out = {}; for (const [id, x] of Object.entries(isMap(v) ? v : {})) { const now = kindNow(id); if (now === id || !(now in v)) out[now] = x; } return out; }
export function validTurn(id, x) {
  if (!/^(plantItem|zb|network):[\w.:-]{1,100}$/.test(kindNow(id))) return "invalid id";
  return number(x, 0, 360) ? true : "the angle is not a number 0–360";
}
export function validZigbeePlace(id, x) {
  if (!/^[\w.:-]{1,100}$/.test(id)) return "invalid device id";
  return Array.isArray(x) && (x.length === 2 || (x.length === 3 && number(x[2], -100, 100))) && number(x[0], 0, 100) && number(x[1], 0, 100) ? true : "the state is not two numbers 0–100";
}
export function validPlantPlace(id, x) {
  if (!/^V\d{3,}$/.test(id)) return "incorrect plant id";
  return x === null || (Array.isArray(x) && x.length === 2 && x.every((t) => number(t, -1000, 1000))) ? true : "the position is not two numbers";
}
const NET_ID = /^[\w.:-]{1,100}$/;
export function validNetworkPlace(id, x) {
  if (id === "_manual") return Array.isArray(x) && x.length <= 200 && x.every((m) => m && typeof m.id === "string" && NET_ID.test(m.id) && typeof m.nameLabel === "string" && m.nameLabel.length <= 60) ? true : "invalid list of custom devices";
  if (!NET_ID.test(id)) return "invalid device id";
  return Array.isArray(x) && x.length === 3 && x.every((t) => number(t, -1000, 1000)) ? true : "the position is not three numbers";
}
/** Which thing in the house a sensor sits on. Whether the thing is there is asked of the house. */
export function validLink(id, x) {
  if (!entity(id)) return "invalid entity id";
  return typeof x === "string" && x && x.length <= 200 ? true : "the item is not a string";
}
/** A name that somebody has given: a tree, a thing, a group of rooms or a part of a room. */
export function validName(id, x) {
  if (!/^(trad|foremal|rum|rumdel):./.test(id)) return "unknown kind of name";
  if (typeof x !== "string" || !x.trim()) return "empty name";
  return x.trim().length > 60 ? "name longer than 60 characters" : true;
}

// ---- lamps
export const isLamp = (id) => typeof id === "string" && /^(light|switch)\.[a-z0-9_]+$/.test(id);
/** A string of lights that is wound round a plant: the plant (string-keys.js) and its lamp. */
export const validString = (key, id) => (!/^(plant|tree|bed|item):.+/.test(key) || key.length > 400 ? "unknown kind of plant" : isLamp(id) ? true : "it is not a lamp");
/** A lamp and its plant: { v: plant, d: [x, z] from it, a: put beside it }, { w: plant } wound round it, or { loose: true }. */
export function validFollow(id, x) {
  if (!entity(id)) return "invalid entity id"; if (!isMap(x)) return "the item is not an object"; if (x.loose === true) return true;
  const plant = (v) => typeof v === "string" && v.length > 0 && v.length <= 400; if (plant(x.w)) return true;
  return plant(x.v) && Array.isArray(x.d) && x.d.length === 2 && x.d.every((v) => number(v, -1000, 1000)) ? true : "it is not known which plant the lamp follows";
}
const NR = /^[^\s\u0000-\u001f<>"'`\\][^\u0000-\u001f<>"`\\�]{0,59}$/;
export const validNr = (v) => typeof v === "string" && NR.test(v);
/** What somebody has said about the shape of a lamp: { fam, nr, len, aimDir }. */
export function validLampModel(id, x) {
  if (!entity(id)) return "invalid entity id"; if (!isMap(x)) return "the lamp shape is not an object";
  if (x.fam !== undefined && !(typeof x.fam === "string" && /^[a-z]{2,20}$/.test(x.fam))) return "unknown lamp shape";
  if (x.nr !== undefined && !validNr(x.nr)) return "invalid model number";
  if (x.len !== undefined && !number(x.len, 0.1, 50)) return "length is not 0.1–50 m";
  return x.aimDir === undefined || number(x.aimDir, -360, 360) ? true : "the rotation is not −360–360";
}
/** How bright a lamp is and where it points: { lm, angle, aimDir }, one or more of them. */
export function validLampLight(id, x) {
  if (!entity(id)) return "invalid entity id";
  const f = isMap(x) ? ["lm", "angle", "aimDir"].filter((k) => x[k] !== undefined) : [];
  return f.length && f.every((k) => (k === "aimDir" ? number(x[k], -3600, 3600) : number(x[k], 0, k === "lm" ? 1e6 : 360))) ? true : "the light is not a number";
}
/** How bright it should be in a room, or in a kind of room, in lux. */
export const validGuide = (id, x) => (!id || id.length > 200 ? "invalid id" : number(typeof x === "string" && x.trim() ? Number(x) : x, 0, 1e5) ? true : "the guide value is not a number");
/** Which sensors turn a lamp on (mapData), in which automations (by), and the lamps that nobody wants to hear about (always). */
export function normTouch(v) {
  const out = {};
  for (const k of Object.keys(isMap(v) ? v : {})) {
    if (k === "mapData" || k === "by") out[k] = Object.fromEntries(Object.entries(isMap(v[k]) ? v[k] : {}).filter(([id, l]) => entity(id) && words(l, 500, 300) && (k === "by" || l.every(entity))));
    else if (k === "always" && Array.isArray(v.always)) out.always = v.always.filter(entity);
  }
  return out;
}

// ---- outside
/** A bus route: the points of the street, and which of them is the stop. */
export const validBus = (v) => isMap(v) && Array.isArray(v.route) && v.route.length >= 2 && v.route.length <= 5000 && Number.isInteger(v.hold) && !!v.route[v.hold] && v.route.every((q) => Array.isArray(q) && number(q[0], -1e5, 1e5) && number(q[1], -1e5, 1e5));
/** { earlier: -1 | 0 | 1 }: spring comes a month later or earlier than the place of the home says. */
export const validMonth = (id, x) => (id !== "earlier" ? "unknown choice" : [-1, 0, 1].includes(x) ? true : "the months are not −1, 0 or 1");
/** A place that the mower goes round, taken away from the map: { t: when }. */
export const validMowAway = (id, x) => (!id || id.length > 200 ? "invalid id" : isMap(x) && (x.t === undefined || Number.isFinite(x.t)) ? true : "the item is not an object");

// ---- doors, rooms and the screensaver
export const DOORS = ["outdoor", "indoor", "windowPane"];
export const validDoor = (id, x) => (!entity(id) ? "invalid entity id" : DOORS.includes(x) ? true : "unknown place for a door sensor");
/** Rooms for the devices, in a home without Home Assistant, and the things that need no room. Only what is there: a home can have one of the three. */
export function normRooms(v) {
  const out = {}, from = isMap(v) ? v : {}, room = {};
  for (const [id, r] of Object.entries(isMap(from.room) ? from.room : {})) if (/^[a-z0-9_]{1,60}$/.test(id) && isMap(r) && typeof r.nameLabel === "string" && r.nameLabel.trim()) room[id] = { nameLabel: r.nameLabel.trim().slice(0, 80) };
  for (const k of Object.keys(from)) {
    if (!isMap(from[k])) continue;
    if (k === "room") out.room = room;
    else if (k === "deviceList") out.deviceList = Object.fromEntries(Object.entries(from.deviceList).filter(([id, r]) => /^[\w.:-]{1,120}$/.test(id) && typeof r === "string" && Object.hasOwn(room, r)));
    else if (k === "away") out.away = Object.fromEntries(Object.keys(from.away).filter((id) => /^(device|entity):[\w.:-]{1,120}$/.test(id)).map((id) => [id, true]));
  }
  return out;
}
export const MAX_VIEWS = 4;
/** The angles of the screensaver. flag: where it stands on flag days, when somebody has chosen. */
export const normViews = (v) => ({ views: (Array.isArray(v?.views) ? v.views : []).filter((x) => x && isFinite(x.a) && isFinite(x.e) && Array.isArray(x.t)).slice(0, MAX_VIEWS), toggle: !!(v && v.toggle), ...(v && Array.isArray(v.flag) && v.flag.length === 2 && v.flag.every(Number.isFinite) ? { flag: v.flag } : {}) });
