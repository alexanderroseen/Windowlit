
import * as HL from "./fn/ha-storage.js";

export const KEYS = {
  sg_plant_strings: { cls: "house", nameLabel: "Plant string lights" },
  sg_namn: { cls: "house", nameLabel: "Custom names" }, sg_enheter_koppling: { cls: "house", nameLabel: "Sensors on items" },
  sg_enheter_pos: { cls: "house", nameLabel: "Symbol positions" }, sg_lampor_pos: { cls: "house", nameLabel: "Lights" },
  sg_utelampor_pos: { cls: "house", nameLabel: "Strings and strips outdoors" }, sg_lampfolj: { cls: "house", nameLabel: "Lamps that follow plants" }, sg_zigbee_pos: { cls: "house", nameLabel: "Zigbee devices" },
  sg_vaxt_pos: { cls: "house", nameLabel: "Plant positions" }, sg_plant_months: { cls: "house", nameLabel: "Care months moved by hand" }, sg_buss: { cls: "house", nameLabel: "Bus route and stop" }, sg_vrid: { cls: "house", nameLabel: "Angles for plants, Zigbee and network" }, sg_klipp_bort: { cls: "house", nameLabel: "Removed no-go areas in the mowing map" }, sg_nat_pos: { cls: "house", nameLabel: "Network devices' positions" },
  sg_ytor: { cls: "house", nameLabel: "Custom surfaces (images in HA's media folder are not included)" }, sg_planritning: { cls: "house", nameLabel: "Drawn house (floor plan)" },
  sg_foremal: { cls: "house", nameLabel: "Items that were added, replaced or hidden" }, sg_katalog: { cls: "house", nameLabel: "Custom items in the catalogue" }, sg_mobelblock: { cls: "house", nameLabel: "Furniture blocks" }, sg_regler: { cls: "house", nameLabel: "Show only when / Reacts to" },
  sg_lampmodell: { cls: "house", nameLabel: "Shape, length and rotation of the lamps" }, sg_lamp_ljus: { cls: "house", nameLabel: "Lamp brightness in lumens" }, sg_riktvarden: { cls: "house", nameLabel: "Guide values for the Light level layer" }, sg_dolda: { cls: "house", nameLabel: "Hidden in 3D (lights, symbols, Zigbee devices)" },
  sg_las: { cls: "house", nameLabel: "Locked modes" }, sg_grannskap: { cls: "system", nameLabel: "Neighbourhood from OpenStreetMap (fetched again when needed)" }, sg_kameror: { cls: "house", nameLabel: "Camera positions and direction" },
  sg_varme: { cls: "house", nameLabel: "Heating (heat sources, targets, sensors and the adjustment log)" },
  sg_skarmslackare: { cls: "house", nameLabel: "Screensaver choice" },
  sg_vila_vy: { cls: "house", nameLabel: "Screensaver angle" },
  sg_dorrtyp: { cls: "house", nameLabel: "Door sensor locations (front door, interior door, window)" },
  sg_rorstyr: { cls: "house", nameLabel: "Which lamps the motion automations control (derived)" },
  sg_omraden: { cls: "house", nameLabel: "Rooms for the devices (without Home Assistant)" },
  sg_system: { cls: "house", nameLabel: "Systems in the home (energy, heating …) confirmed in the list" },
  sg_drawing_names: { cls: "house", nameLabel: "Drawings with a name" }, sg_house_proposals: { cls: "house", nameLabel: "Proposals of the house" },
  sg_home_binder: { cls: "house", nameLabel: "Home binder (paint, filters, manuals, warranty and service)" },
  sg_home_walls: { cls: "house", nameLabel: "Inside the walls (layers, wires, pipes and photos)" },
  sg_hus_lista: { cls: "installning", nameLabel: "Houses (several houses, for example a summer cottage)" }, sg_oversikt: { cls: "installning", nameLabel: "Is everything OK – what counts" }, sg_hus_skarmar: { cls: "installning", nameLabel: "Features and profiles per screen" },
  sg_utkast: { cls: "installning", nameLabel: "Drafts in Design" }, sg_monster_dolda: { cls: "installning", nameLabel: "Hidden patterns" },
  sg_redtips: { cls: "installning", nameLabel: "Tips shown" }, sg_bildlage: { cls: "installning", nameLabel: "Image mode" }, sg_skyltar: { cls: "installning", nameLabel: "Hidden signs (power, temperature)" },
  sg_aterstallning: { cls: "system", nameLabel: "Restore points and recycle bin" }, sg_version: { cls: "system" }, sg_ladda_om: { cls: "system" },
  sg_zigbee_natt: { cls: "system", nameLabel: "Zigbee network map (cache)" },
  sg_scenljus: { cls: "system", nameLabel: "Scene light for people who are not administrators" },
  sg_finds_shown: { cls: "installning", nameLabel: "The row about what the card found has been shown" },
  sg_screen_measure: { cls: "system", nameLabel: "Whether the screens are being measured" }, fam_screens: { cls: "system", nameLabel: "How well the screens manage" }, fam_adjusted_light: { cls: "system" },
  sg_quiet_sensors: { cls: "system", nameLabel: "Silent door and window sensors that no longer remind" },
  sg_unika: { cls: "system", nameLabel: "Device names in HA (entity_id → unique_id), for MQTT mode" },
};
export const LOCAL = ["sg_nat_val", "sg_nat_visa", "sg_ak_vy", "sg_r3_bredvid", "sg_r3_tillval", "sg_app_losen", "sg_app_val", "sg_design", "sg_vader", "sg_skottat", "sg_skelett", "sg_vaknat", "sg_first_lights", "sg_start_box", "sg_tips_stangd", "sg_paminn", "sg_fraga_forst", "sg_ga", "sg_hus_kvalitet", "sg_hus_lager", "sg_hus_skarm_egna", "sg_hus_skarm_id", "sg_hus_skarm_typ",
  "sg_hus_skarm_vy", "sg_hus_skarmar_cache", "sg_hus_solbana", "sg_hus_sprak", "sg_hus_tema", "sg_hus_vaxter", "sg_hus_verktyg_oppen", "sg_koll_oppna", "sg_larm_sett", "sg_mina_vanliga",
  "sg_panel_dold", "sg_rum_senast", "sg_version_omladdad", "sg_glfel_omladdad", "sg_ljuslage", "sg_hus_id", "sg_snabb_namn", "sg_sk_vy"];
export const HOUSE_KEYS = Object.keys(KEYS).filter((k) => KEYS[k].cls === "house");

export const isActiveHouse = () => { try { const id = localStorage.sg_hus_id || ""; return /^[a-z0-9]{1,12}$/.test(id) ? id : ""; } catch (e) { return ""; } };
/** Every key that each house has one of: also the plant list, which the plant map owns, and the drafts in Design. Those two have no restore points and are not in the twin file. */
export const PER_HOUSE = [...HOUSE_KEYS, "sg_vaxter", "sg_utkast"];
/** Of these only a part belongs to the home, and only that part has restore points: what shows the camera when something happens is kept beside the choices of the screens.
 *  of(v): that part, one entry for each choice. put(v, x): the same v with x as that part, and the rest of it untouched. */
const PARTLY = { sg_hus_skarmar: {
  of: (v) => Object.fromEntries((Array.isArray(v?.events) ? v.events : []).filter((x) => x && typeof x.id === "string").map((x) => [x.kind + ":" + x.id, x])),
  put(v, x) { v = isMap(v) ? v : {}; const l = Object.values(x || {}); if (l.length) v.events = l; else delete v.events; return v; },
} };
const undone = (k) => HOUSE_KEYS.includes(k) || Object.hasOwn(PARTLY, k), partOf = (k, v) => (PARTLY[k] ? PARTLY[k].of(v) : v), withPart = (k, v, x) => (PARTLY[k] ? PARTLY[k].put(v, x) : x);
const PROPOSALS = "sg_utkast__forslag";   // the proposals of all houses (fn/extension.js): never the drafts of a house with the id "forslag"
export const houseKey = (k, id = isActiveHouse()) => { const own = id && PER_HOUSE.includes(k) ? k + "__" + id : k; return own === PROPOSALS && k !== own ? own + "__house" : own; };
const LIST_KEY = "sg_hus_lista";
/** A house can be removed on another screen while this page shows it, or before it is opened again. Then nothing more is saved in it, and the page offers the main house.
 *  Only a list that has been read and does not have the house says so: a list that is missing or cannot be read says nothing.
 *  shown: false for a source that only puts something back in another house than the one on the page. */
export function houseWatch(house, shown, read, follow) {
  if (!house) return null;
  let begun = false, leaving = false, name = "";
  const gone = (l) => { const h = Array.isArray(l) && l.find((x) => x && x.id === house); if (h) name = h.nameLabel || name; return Array.isArray(l) && !h; };
  const tell = () => { if (shown && !leaving) import("./fn/multi-house.js").then((m) => m.removed(name)).catch((e) => console.warn("sg-hus-3d: the question about the removed house", e)); };
  return {
    begin() { if (begun || !shown) return; begun = true; follow(LIST_KEY, (l) => { if (gone(l)) tell(); }); },
    /** This page removes the house itself. */
    leave(on) { leaving = on; },
    /** Before each save under the name of this house. */
    async check(key) { if (leaving || !(key === PROPOSALS || key.split("__")[1] === house)) return; if (gone(await read(LIST_KEY))) { tell(); throw new Error("The house was removed on another screen. Nothing was saved."); } },
  };
}

/** house: the one this page shows, "" for the main house. It stays the same when another tab changes house: this page still shows the first one. */
export function haSource(retrieveHass, house = isActiveHouse(), shown = true) {
  let networkP = null;
  const h = () => {
    const x = retrieveHass();
    if (!x || !x.callWS) throw new Error("HA is not connected");
    return x;
  };
  const watch = houseWatch(house, shown, (k) => HL.read(h(), k), (k, cb) => { const x = retrieveHass(); if (x && x.connection) HL.follow(x, k, cb); });
  return {
    type: "ha", house, shown,
    /** The same source for another house. */
    inHouse: (id) => haSource(retrieveHass, id, false),
    leave(on) { watch?.leave(on); },
    get hass() { return retrieveHass(); },
    async readOut(keyName) {
      const x = h(); watch?.begin(); return HL.read(x, houseKey(keyName, house));
    },
    async readVersion(keyName) { return HL.readVersion(h(), houseKey(keyName, house)); },
    async writeTo(keyName, varde, version) {
      if (/^sg_demo_/.test(keyName)) throw new Error("The HA source never writes demo data");
      await watch?.check(houseKey(keyName, house));
      await HL.write(h(), houseKey(keyName, house), varde, version);
    },
    /** How many bytes the restore points may take: Home Assistant itself has no limit like Windowlit's. */
    async pointRoof() { return (await HL.hasHx(h())) ? POINT_ROOF : FREE_ROOF; },
    canWriteTo() { const x = retrieveHass(); return !!(x && x.user && x.user.is_admin); },

    networkMap(base = "zigbee2mqtt", timeLimit = 180000) {
      if (networkP) return networkP;
      const x = h();
      if (!x.connection) return Promise.reject(new Error("HA is not connected"));
      networkP = new Promise((done, error) => {
        let of = null, end = false;
        const tidy = (f, v) => { if (end) return; end = true; clearTimeout(t); if (of) of(); networkP = null; f(v); };
        const t = setTimeout(() => tidy(error, new Error("no connection within the time limit")), timeLimit);
        x.connection.subscribeMessage((e) => {
          try { const p = JSON.parse(e.payload); if (p.status === "ok" && p.data && p.data.value) tidy(done, p.data.value); else tidy(error, new Error(p.error || "wrong response")); }
          catch (err) { tidy(error, err); }
        }, { type: "mqtt/subscribe", topic: base + "/bridge/response/networkmap" })
          .then((u) => { if (end) u(); else of = u; return x.callService("mqtt", "publish", { topic: base + "/bridge/request/networkmap", payload: JSON.stringify({ type: "raw", routes: false }) }); })
          .catch((err) => tidy(error, err));
      });
      return networkP;
    },
    follow(keyName, cb) {
      const x = retrieveHass();
      return x && x.connection ? HL.follow(x, houseKey(keyName, house), cb) : () => {};
    },
  };
}

export class Collision extends Error { constructor(now) { super("changed on another screen"); this.collision = true; this.now = now; } }
const ko = new Map();
const clone = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const READ_MS = 20000, POINT_MS = 10000;
function withRead(nameLabel, f) {
  if (typeof navigator === "undefined" || !navigator.locks) return f();
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), READ_MS);
  return navigator.locks.request(nameLabel, { signal: ac.signal }, (l) => { clearTimeout(t); return f(l); })
    .catch((e) => { clearTimeout(t); if (e && e.name === "AbortError") throw new Error("Another tab is saving right now. Try again in a moment."); throw e; });
}
const withTime = (p, ms) => Promise.race([p, new Promise((_, error) => setTimeout(() => error(new Error("timeout")), ms))]);
const TRIES_AGAIN = 5, WAIT_MS = 100;
/** Only the entries that a change touched and nobody else has touched since, put into what is saved now. Null when there are none. */
function onlyMine({ before, after }, now) {
  const d = difference(before, after), same = (k) => JSON.stringify(before?.[k]) === JSON.stringify(now?.[k]);
  const mine = [...d.freshOnes, ...d.edited, ...d.gone].filter(same); if (!isMap(now) || !mine.length) return null;
  for (const k of mine) if (k in after) now[k] = after[k]; else delete now[k];
  return now;
}
/** Reads, changes and saves. Has another screen saved in between, it reads again and makes the change again on that.
 *  So `others` can run several times: it starts from the value it is given each time, and what it sets outside is set anew.
 *  One that says "nothing to save" the second time only because it remembers the first gets its own entries saved anyway. */
export function readAndWrite(source, keyName, others, form = (v) => v || {}, meta = {}) {
  meta = meta || {};
  let point = null;
  let first = null;
  const attempt = async () => {
    const { value, version } = source.readVersion ? await source.readVersion(keyName) : { value: await source.readOut(keyName) };
    const v = form(value), own = HOUSE_KEYS.includes(keyName), before = undone(keyName) ? clone(partOf(keyName, v)) : undefined;
    const r = others(v), persist = form.persist || ((x) => x);
    let out = r && typeof r === "object" && "write" in r ? r.write : v;
    if (!out && first) out = onlyMine(first, clone(before));
    if (out && version && !first && own && !DOC_FILE.includes(keyName)) first = { before, after: clone(out) };
    if (out) { const saved = persist(out); await source.writeTo(keyName, saved, version); if (before !== undefined) point = { keyName, before: own ? persist(before) : before, after: clone(partOf(keyName, saved)) }; }
    return out || v;   // in the form it is used in: a small drawing is saved with the names of before
  };
  const doIt = async () => {
    for (let n = 0; ; n++) {
      try { return await attempt(); } catch (e) { if (!HL.conflict(e)) throw e; }
      if (n === TRIES_AGAIN) throw new Error("Other screens are saving at the same time. Nothing was saved. Try again in a moment.");
      await new Promise((ok) => setTimeout(ok, Math.random() * WAIT_MS * 2 ** n));   // not all at once again
    }
  };
  const run = async () => {
    const res = await withRead("sg-lagring:" + keyName, doIt);
    if (point && JSON.stringify(point.before) !== JSON.stringify(point.after)) {
      if (Array.isArray(meta.collect)) meta.collect.push(point);
      else await tryPoint(source, [point], meta);
    }
    return res;
  };
  const p = (ko.get(keyName) || Promise.resolve()).then(run, run); ko.set(keyName, p);
  return p;
}

export const POINT_KEY = "sg_aterstallning", MAX_POINTS = 20, BASKET_MS = 30 * 86400e3;
/** The integration refuses a key above 512 kB (MAX_VARDE_BYTE in const.py). The points stay 8 % below that, as numbers can be written a little longer there. */
export const POINT_ROOF = 480000;
const FREE_ROOF = 1000000;
const DOC_FILE = ["sg_planritning", "sg_ytor", "sg_kameror", "sg_varme", "sg_omraden", "sg_system"];
const isMap = (v) => v && typeof v === "object" && !Array.isArray(v);
export function difference(before, after) {
  const a = isMap(before) ? before : {}, b = isMap(after) ? after : {}, out = { freshOnes: [], edited: [], gone: [] };
  for (const k of Object.keys(b)) if (!(k in a)) out.freshOnes.push(k); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.edited.push(k);
  for (const k of Object.keys(a)) if (!(k in b)) out.gone.push(k);
  return out;
}
/** In a point and in the trash the house is "#" and its id, "#" alone for the main house. ("#" keeps an id like "hem" from being read as an old Swedish word.)
 *  Those saved before 25 December 2026 have none, and "#?" once a house has been removed since: which house they are from is not known. */
export const UNKNOWN_HOUSE = "#?";
const tagOf = (source) => "#" + (source.house || "");
const validTag = (x) => x.house === undefined || /^#([a-z0-9]{0,12}|\?)$/.test(x.house);
/** The latest MAX_POINTS of every house, so that much work in one house does not push out the points of another. */
const latest = (list) => { const n = {}; return list.filter((p) => { const h = p.house && p.house !== UNKNOWN_HOUSE ? p.house : "#"; n[h] = (n[h] || 0) + 1; return n[h] <= MAX_POINTS; }); };
export function normPoints(v) {
  const out = { points: [], basket: [] }, now = Date.now();
  if (!isMap(v)) return out;
  if (Array.isArray(v.points)) out.points = latest(v.points.filter((p) => p && typeof p.id === "string" && Number.isFinite(p.t) && undone(p.keyName) && validTag(p)
    && (!p.parts || (Array.isArray(p.parts) && p.parts.every((d) => d && undone(d.keyName))))));
  if (Array.isArray(v.basket)) out.basket = v.basket.filter((x) => x && typeof x.id === "string" && Number.isFinite(x.t) && now - x.t < BASKET_MS && undone(x.keyName) && typeof x.entry === "string" && validTag(x));
  return out;
}
/** Bytes as store.py counts them: Python's json.dumps puts a space after every comma and colon, and writes everything outside plain ASCII as \uXXXX. */
export function bytesOf(v) {
  const s = JSON.stringify(v); let n = s.length, text = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c > 126) n += 5; else if (c === 34) text = !text; else if (text) { if (c === 92) i++; } else if (c === 44 || c === 58) n++;
  }
  return n;
}
/** Makes room for the newest point, v.points[0], and what it put in the trash (mine). The oldest goes first, points and trash together.
 *  A point that is too large on its own keeps its row without the content, and pushes nothing out. */
function makeRoom(v, roof, mine) {
  const size = (x) => bytesOf(x) + 2, p = v.points[0]; let sum = bytesOf({ points: [], basket: [] }) + [...v.points, ...v.basket].reduce((s, x) => s + size(x), 0);
  const drop = (list) => { sum -= size(list.pop()); };
  if (bytesOf({ points: [p], basket: [] }) > roof) { sum -= size(p); p.before = null; delete p.parts; sum += size(p); }
  while (sum > roof) {
    const a = v.points.length > 1 ? v.points.at(-1) : null, b = v.basket.at(-1), old = b && !mine.has(b.id) ? b : null;
    if (a && (!old || a.t <= old.t)) drop(v.points); else if (b) drop(v.basket); else break;
  }
}
let trouble = null;
/** { t, keyName } of the last change whose restore point could not be saved here, or null. Forgotten when a point is saved again. */
export const pointTrouble = () => trouble;
/** The change itself is already saved: without a point it only cannot be undone. */
async function tryPoint(source, changes, meta) {
  try { await withTime(savePoint(source, changes, meta), POINT_MS); trouble = null; } catch (e) { trouble = { t: Date.now(), keyName: changes[0].keyName }; console.warn("sg-hus-3d: the restore point could not be saved", e); }
}
const newItemId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const describe = (d) => ({ freshOnes: d.freshOnes.length, edited: d.edited.length, gone: d.gone.length, poster: [...d.edited, ...d.freshOnes, ...d.gone].filter((k) => !k.startsWith("_")).slice(0, 8) });

async function savePoint(source, changes, meta) {
  const t = Date.now(), display = String(meta.display || "unknown screen").slice(0, 40), id = newItemId(), house = tagOf(source);
  const p = { id, t, display, house, keyName: changes[0].keyName };
  if (changes.length === 1) { p.before = changes[0].before; p.desc = describe(difference(changes[0].before, changes[0].after)); }
  else { p.parts = changes.map((a) => ({ keyName: a.keyName, before: a.before, desc: describe(difference(a.before, a.after)) })); p.before = true; p.desc = { freshOnes: 0, edited: 0, gone: 0, poster: [] }; }
  if (meta.reason) p.reason = String(meta.reason).slice(0, 40);
  const basket = [];
  for (const a of changes) {
    if (DOC_FILE.includes(a.keyName) || !isMap(a.before)) continue;
    for (const k of difference(a.before, a.after).gone) {
      if (k.startsWith("_")) continue;
      const x = { id: newItemId(), t, display, house, keyName: a.keyName, entry: k, varde: a.before[k] };
      if (a.keyName === "sg_nat_pos" && Array.isArray(a.before._manual)) { const m = a.before._manual.find((y) => y && y.id === k); if (m) x.manual = m; }
      basket.push(x);
    }
  }
  const roof = source.pointRoof ? await source.pointRoof() : FREE_ROOF, mine = new Set(basket.map((x) => x.id));
  for (let attempt = 0; attempt < 3; attempt++) {
    await readAndWrite(source, POINT_KEY, (v) => {
      if (v.points.some((x) => x.id === id)) return { write: null };
      v.points.unshift(clone(p)); v.points = latest(v.points);
      v.basket = [...basket.filter((x) => !v.basket.some((y) => y.id === x.id)), ...v.basket].slice(0, 200);
      makeRoom(v, roof, mine);
    }, normPoints);
    const now = await allPoints(source);
    const kept = now.points.find((x) => x.id === id); if (kept) return kept;
  }
  throw new Error("the restore point was overwritten by another screen");
}
export async function saveCollected(source, collect, meta = {}) {
  if (collect.length) await tryPoint(source, collect, meta);
}
const allPoints = async (source) => normPoints(await source.readOut(POINT_KEY));
/** Is there only the main house? Then everything saved without a house is from there. A list that cannot be read says nothing, so then it is not known. */
async function onlyMain(source) {
  if (source.house) return false;
  try { const l = await source.readOut("sg_hus_lista"); return !(Array.isArray(l) && l.length); } catch (e) { return false; }
}
/** The points and the trash of the house this source shows. unknownHouse: saved before the house was written down, in a home with several houses. */
export async function readPoints(source) {
  const v = await allPoints(source), here = tagOf(source), old = (x) => x.house === undefined;
  const unknown = [...v.points, ...v.basket].some(old) && !(await onlyMain(source));
  const own = (list) => list.filter((x) => old(x) || x.house === here || x.house === UNKNOWN_HOUSE).map((x) => (x.house === UNKNOWN_HOUSE || (old(x) && unknown) ? { ...x, unknownHouse: true } : x));
  return { points: own(v.points), basket: own(v.basket) };
}
/** The source of the house that something was saved in. One without a house goes into the house shown, and with several houses only when somebody has said yes to that (meta.unknownHouse). */
async function sourceOf(source, x, meta) {
  if (x.house === undefined || x.house === UNKNOWN_HOUSE) {
    if (!meta.unknownHouse && (x.house || !(await onlyMain(source)))) throw new Error("It is not known which house this was saved in. Nothing has been changed.");
    return source;
  }
  if (x.house === tagOf(source)) return source;
  if (!source.inHouse) throw new Error("This was saved in another house. Nothing has been changed.");
  return source.inHouse(x.house.slice(1));
}

export async function restorePoint(source, point, meta = {}) {
  if (!point || point.before === null || point.before === undefined) throw new Error("The point is too large to be restored.");
  source = await sourceOf(source, point, meta);
  const same = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {}), swap = (key, from, to) => readAndWrite(source, key, (v) => { if (!same(partOf(key, v), from)) throw new Error("Another screen has changed the same part."); return { write: withPart(key, v, clone(to) || {}) }; }, undefined, { ...meta, collect: [] });
  const parts = []; for (const d of point.parts || [{ keyName: point.keyName, before: point.before }]) parts.push({ keyName: d.keyName, before: clone(partOf(d.keyName, await source.readOut(d.keyName))) ?? {}, after: clone(d.before) ?? {} });
  const change = parts.filter((d) => !same(d.before, d.after)); if (!change.length) return;
  // The way back is saved first. When that fails nothing has been changed yet; a home too large for a point still has the state in this page.
  const kept = await withTime(savePoint(source, change, { ...meta, reason: "restore" }), POINT_MS), undo = kept.before !== null, done = [];
  try { for (const d of change) { await swap(d.keyName, d.before, d.after); done.push(d); } } catch (e) {
    const left = []; for (const d of done.reverse()) try { await swap(d.keyName, d.after, d.before); } catch (x) { console.error("sg-hus-3d: restore, back again", d.keyName, x); left.push(d.keyName); }
    if (left.length) throw Object.assign(new Error(e?.message || String(e), { cause: e }), { partly: left, undo });
    await tryPoint0(() => readAndWrite(source, POINT_KEY, (v) => { v.points = v.points.filter((x) => x.id !== kept.id); }, normPoints));   // all is as it was: a point about nothing would only confuse
    throw e;
  }
}
const tryPoint0 = (f) => f().catch(() => {});
export async function restoreBasket(source, entryId, meta = {}) {
  const v = await allPoints(source), x = v.basket.find((k) => k.id === entryId);
  if (!x) throw new Error("No longer in the recycle bin.");
  const main = v.basket.some((k) => k.house === undefined) && (await onlyMain(source)), of = (k) => k.house ?? (main ? "#" : UNKNOWN_HOUSE);
  source = await sourceOf(source, x, meta);
  await readAndWrite(source, x.keyName, (all) => {
    const d = partOf(x.keyName, all); if (Object.prototype.hasOwnProperty.call(d, x.entry)) throw new Error("It already exists again (recreated after the deletion). Nothing has been changed.");
    d[x.entry] = clone(x.varde);
    if (x.manual && x.keyName === "sg_nat_pos") { d._manual = Array.isArray(d._manual) ? d._manual : []; if (!d._manual.some((y) => y && y.id === x.entry)) d._manual.push(clone(x.manual)); }
    withPart(x.keyName, all, d);
  }, undefined, Object.assign({}, meta, { reason: "papperskorgen" }));
  await readAndWrite(source, POINT_KEY, (d) => { d.basket = d.basket.filter((k) => k.id !== entryId && !(of(x) !== UNKNOWN_HOUSE && of(k) === of(x) && k.keyName === x.keyName && k.entry === x.entry)); }, normPoints);
}

export function localStore(nameLabel = "sg-hus", display = "") {
  let dbP = null;
  const sk = () => String(typeof display === "function" ? display() : display);
  const db = () => (dbP ||= new Promise((ok, error) => {
    const r = indexedDB.open(nameLabel, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("lagring");
    r.onsuccess = () => ok(r.result); r.onerror = () => error(r.error || new Error("Local storage could not be opened"));
  }));
  const read = async (keyName) => { const d = await db(); return new Promise((ok, error) => { const r = d.transaction("lagring").objectStore("lagring").get(keyName); r.onsuccess = () => ok(r.result || null); r.onerror = () => error(r.error); }); };
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("sg-lagring:" + nameLabel) : null;
  const follower = new Map();
  const notify = (keyName, v) => { for (const cb of follower.get(keyName) || []) setTimeout(() => cb(clone(v)), 0); };
  if (channel) channel.onmessage = (e) => { const key = e.data?.keyName; if (key) notify(key, e.data.varde); };
  const L = {
    type: "local",
    async readOut(keyName) { const p = await read(keyName); return p ? clone(p.varde) : null; },
    async writeTo(keyName, varde) {
      const d = await db();
      await new Promise((ok, error) => {
        const t = d.transaction("lagring", "readwrite"), s = t.objectStore("lagring"), r = s.get(keyName);
        r.onsuccess = () => {
          const g = r.result || { varde: null, ver: {}, av: {} }, ver = Object.assign({}, g.ver), of = Object.assign({}, g.of, g.av);
          const df = difference(g.varde, varde);
          for (const k of [...df.freshOnes, ...df.edited, ...df.gone]) { ver[k] = (ver[k] || 0) + 1; of[k] = sk(); }
          if (!isMap(varde) || !isMap(g.varde)) { ver[""] = (ver[""] || 0) + 1; of[""] = sk(); }
          s.put({ varde: clone(varde), ver, av: of }, keyName);
        };
        t.oncomplete = () => ok(); t.onerror = t.onabort = () => error(t.error || new Error("Local storage was refused (full?)"));
      });
      notify(keyName, varde); if (channel) channel.postMessage({ keyName, varde: clone(varde) });
    },
    async version(keyName) { const p = await read(keyName); return p ? Object.assign({}, p.ver) : {}; },
    async keys() { const d = await db(); return new Promise((ok, error) => { const r = d.transaction("lagring").objectStore("lagring").getAllKeys(); r.onsuccess = () => ok(r.result || []); r.onerror = () => error(r.error); }); },
    canWriteTo: () => true,
    follow(keyName, cb) {
      if (!follower.has(keyName)) follower.set(keyName, new Set());
      follower.get(keyName).add(cb); L.readOut(keyName).then(cb, () => {});
      return () => { const s = follower.get(keyName); if (s) s.delete(cb); };
    },
  };
  return L;
}

export function withStorage(source, storage) {
  const out = Object.create(source), at = (n) => houseKey(n, source.house || ""), watch = houseWatch(source.house, source.shown, (k) => storage.readOut(k), (k, cb) => storage.follow?.(k, cb));
  return Object.assign(out, { storage, readVersion: undefined, pointRoof: undefined, inHouse: source.inHouse && ((id) => withStorage(source.inHouse(id), storage)),
    leave: (on) => watch?.leave(on),
    readOut: (n) => { watch?.begin(); return storage.readOut(at(n)); }, writeTo: async (n, v) => { await watch?.check(at(n)); return storage.writeTo(at(n), v); }, follow: (n, cb) => storage.follow(at(n), cb), canWriteTo: () => storage.canWriteTo() });
}
