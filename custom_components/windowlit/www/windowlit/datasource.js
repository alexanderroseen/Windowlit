
import * as HL from "./fn/ha-storage.js";

export const KEYS = {
  sg_plant_strings: { cls: "house", nameLabel: "Plant string lights" },
  sg_namn: { cls: "house", nameLabel: "Custom names" }, sg_enheter_koppling: { cls: "house", nameLabel: "Sensors on items" },
  sg_enheter_pos: { cls: "house", nameLabel: "Symbol positions" }, sg_lampor_pos: { cls: "house", nameLabel: "Lights" },
  sg_utelampor_pos: { cls: "house", nameLabel: "Strings and strips outdoors" }, sg_lampfolj: { cls: "house", nameLabel: "Lamps that follow plants" }, sg_zigbee_pos: { cls: "house", nameLabel: "Zigbee devices" },
  sg_vaxt_pos: { cls: "house", nameLabel: "Plant positions" }, sg_plant_months: { cls: "house", nameLabel: "Care months moved by hand" }, sg_buss: { cls: "house", nameLabel: "Bus route and stop" }, sg_vrid: { cls: "house", nameLabel: "Angles for plants, Zigbee and network" }, sg_klipp_bort: { cls: "house", nameLabel: "Removed exceptions in the mowing map" }, sg_nat_pos: { cls: "house", nameLabel: "Network devices' positions" },
  sg_ytor: { cls: "house", nameLabel: "Custom surfaces (images in HA's media folder are not included)" }, sg_planritning: { cls: "house", nameLabel: "Drawn house (floor plan)" },
  sg_foremal: { cls: "house", nameLabel: "Items that were added, replaced or hidden" }, sg_katalog: { cls: "house", nameLabel: "Custom items in the catalog" }, sg_mobelblock: { cls: "house", nameLabel: "Furniture block (I48)" }, sg_regler: { cls: "house", nameLabel: "Show only when / Lives by (N15-8)" },
  sg_lampmodell: { cls: "house", nameLabel: "Shape, length and rotation of the lamps" }, sg_lamp_ljus: { cls: "house", nameLabel: "Lamp brightness in lumens" }, sg_riktvarden: { cls: "house", nameLabel: "Guide values for the Light level layer (N9 L5)" }, sg_dolda: { cls: "house", nameLabel: "Hidden in 3D (lights, symbols, Zigbee devices)" },
  sg_las: { cls: "house", nameLabel: "Locked modes" }, sg_grannskap: { cls: "system", nameLabel: "Neighborhood from OpenStreetMap (fetched again when needed)" }, sg_kameror: { cls: "house", nameLabel: "Camera positions and direction" },
  sg_varme: { cls: "house", nameLabel: "Heating (heat sources, targets, sensors and the adjustment log)" },
  sg_skarmslackare: { cls: "house", nameLabel: "Screensaver choice" },
  sg_vila_vy: { cls: "house", nameLabel: "Screensaver angle" },
  sg_dorrtyp: { cls: "house", nameLabel: "Door sensor locations (front door, interior door, window)" },
  sg_rorstyr: { cls: "house", nameLabel: "Which lamps the motion automations control (derived)" },
  sg_omraden: { cls: "house", nameLabel: "Rooms for the devices (without Home Assistant)" },
  sg_system: { cls: "house", nameLabel: "Systems in the home (energy, heating …) confirmed in the list" },
  sg_hus_lista: { cls: "installning", nameLabel: "Houses (several houses, for example a summer cottage)" }, sg_oversikt: { cls: "installning", nameLabel: "Is everything OK – what counts" }, sg_hus_skarmar: { cls: "installning", nameLabel: "Features and profiles per screen" },
  sg_utkast: { cls: "installning", nameLabel: "Drafts in Plan" }, sg_monster_dolda: { cls: "installning", nameLabel: "Hidden patterns" },
  sg_redtips: { cls: "installning", nameLabel: "Tips shown" }, sg_bildlage: { cls: "installning", nameLabel: "Image mode" }, sg_skyltar: { cls: "installning", nameLabel: "Hidden signs (power, temperature)" },
  sg_aterstallning: { cls: "system", nameLabel: "Restore points and trash" }, sg_version: { cls: "system" }, sg_ladda_om: { cls: "system" },
  sg_zigbee_natt: { cls: "system", nameLabel: "Zigbee network map (cache)" },
  sg_scenljus: { cls: "system", nameLabel: "Scene light for people who are not administrators" },
  sg_finds_shown: { cls: "installning", nameLabel: "The row about what the card found has been shown" },
  sg_quiet_sensors: { cls: "system", nameLabel: "Silent door and window sensors that no longer remind" },
  sg_unika: { cls: "system", nameLabel: "Device names in HA (entity_id → unique_id), for MQTT mode" },
};
export const LOCAL = ["sg_nat_val", "sg_ak_vy", "sg_r3_bredvid", "sg_r3_tillval", "sg_app_losen", "sg_app_val", "sg_design", "sg_vader", "sg_skottat", "sg_skelett", "sg_vaknat", "sg_tips_stangd", "sg_paminn", "sg_fraga_forst", "sg_ga", "sg_hus_kvalitet", "sg_hus_lager", "sg_hus_skarm_egna", "sg_hus_skarm_id", "sg_hus_skarm_typ",
  "sg_hus_skarm_vy", "sg_hus_skarmar_cache", "sg_hus_solbana", "sg_hus_sprak", "sg_hus_tema", "sg_hus_vaxter", "sg_hus_verktyg_oppen", "sg_koll_oppna", "sg_larm_sett", "sg_mina_vanliga",
  "sg_panel_dold", "sg_rum_senast", "sg_version_omladdad", "sg_glfel_omladdad", "sg_ljuslage", "sg_hus_id", "sg_snabb_namn", "sg_sk_vy"];
export const HOUSE_KEYS = Object.keys(KEYS).filter((k) => KEYS[k].cls === "house");

export const isActiveHouse = () => { try { return /^[a-z0-9]{1,12}$/.test(localStorage.sg_hus_id) ? localStorage.sg_hus_id : ""; } catch (e) { return ""; } };
export const houseKey = (k, id = isActiveHouse()) => (id && HOUSE_KEYS.includes(k) ? k + "__" + id : k);

export function haSource(retrieveHass) {
  let networkP = null;
  const h = () => {
    const x = retrieveHass();
    if (!x || !x.callWS) throw new Error("HA is not connected");
    return x;
  };
  return {
    type: "ha",
    get hass() { return retrieveHass(); },
    async readOut(keyName) {
      return HL.read(h(), houseKey(keyName));
    },
    async writeTo(keyName, varde) {
      if (/^sg_demo_/.test(keyName)) throw new Error("The HA source never writes demo data");
      await HL.write(h(), houseKey(keyName), varde);
    },
    canWriteTo() { const x = retrieveHass(); return !!(x && x.user && x.user.is_admin); },

    networkMap(base = "zigbee2mqtt", timeLimit = 180000) {
      if (networkP) return networkP;
      const x = h();
      if (!x.connection) return Promise.reject(new Error("HA is not connected"));
      networkP = new Promise((done, error) => {
        let of = null, end = false;
        const tidy = (f, v) => { if (end) return; end = true; clearTimeout(t); if (of) of(); networkP = null; f(v); };
        const t = setTimeout(() => tidy(error, new Error("no contact within the time limit")), timeLimit);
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
      return x && x.connection ? HL.follow(x, houseKey(keyName), cb) : () => {};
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
export function readAndWrite(source, keyName, others, form = (v) => v || {}, meta = {}) {
  meta = meta || {};
  let point = null;
  const doIt = async () => {
    const v = form(await source.readOut(keyName)), before = HOUSE_KEYS.includes(keyName) ? clone(v) : undefined;
    const r = others(v), persist = form.persist || ((x) => x);
    let out = r && typeof r === "object" && "write" in r ? r.write : v;
    if (out) out = persist(out);
    if (out) { await source.writeTo(keyName, out); if (before !== undefined) point = { keyName, before: persist(before), after: clone(out) }; }
    return out || v;
  };
  const run = async () => {
    const res = await withRead("sg-lagring:" + keyName, doIt);
    if (point && JSON.stringify(point.before) !== JSON.stringify(point.after)) {
      if (Array.isArray(meta.collect)) meta.collect.push(point);
      else try { await withTime(savePoint(source, [point], meta), POINT_MS); } catch (e) { console.warn("sg-hus-3d: the restore point could not be saved", e); }
    }
    return res;
  };
  const p = (ko.get(keyName) || Promise.resolve()).then(run, run); ko.set(keyName, p);
  return p;
}

export const POINT_KEY = "sg_aterstallning", MAX_POINTS = 20, POINT_ROOF = 1000000, BASKET_MS = 30 * 86400e3;
const DOC_FILE = ["sg_planritning", "sg_ytor", "sg_kameror", "sg_varme", "sg_omraden", "sg_system"];
const isMap = (v) => v && typeof v === "object" && !Array.isArray(v);
export function difference(before, after) {
  const a = isMap(before) ? before : {}, b = isMap(after) ? after : {}, out = { freshOnes: [], edited: [], gone: [] };
  for (const k of Object.keys(b)) if (!(k in a)) out.freshOnes.push(k); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.edited.push(k);
  for (const k of Object.keys(a)) if (!(k in b)) out.gone.push(k);
  return out;
}
export function normPoints(v) {
  const out = { points: [], basket: [] }, now = Date.now();
  if (!isMap(v)) return out;
  if (Array.isArray(v.points)) out.points = v.points.filter((p) => p && typeof p.id === "string" && Number.isFinite(p.t) && HOUSE_KEYS.includes(p.keyName)
    && (!p.parts || (Array.isArray(p.parts) && p.parts.every((d) => d && HOUSE_KEYS.includes(d.keyName))))).slice(0, MAX_POINTS);
  if (Array.isArray(v.basket)) out.basket = v.basket.filter((x) => x && typeof x.id === "string" && Number.isFinite(x.t) && now - x.t < BASKET_MS && HOUSE_KEYS.includes(x.keyName) && typeof x.entry === "string");
  return out;
}
const newItemId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const describe = (d) => ({ freshOnes: d.freshOnes.length, edited: d.edited.length, gone: d.gone.length, poster: [...d.edited, ...d.freshOnes, ...d.gone].filter((k) => !k.startsWith("_")).slice(0, 8) });

async function savePoint(source, changes, meta) {
  const t = Date.now(), display = String(meta.display || "unknown screen").slice(0, 40), id = newItemId();
  const p = { id, t, display, keyName: changes[0].keyName };
  if (changes.length === 1) { p.before = changes[0].before; p.desc = describe(difference(changes[0].before, changes[0].after)); }
  else { p.parts = changes.map((a) => ({ keyName: a.keyName, before: a.before, desc: describe(difference(a.before, a.after)) })); p.before = true; p.desc = { freshOnes: 0, edited: 0, gone: 0, poster: [] }; }
  if (meta.reason) p.reason = String(meta.reason).slice(0, 40);
  const basket = [];
  for (const a of changes) {
    if (DOC_FILE.includes(a.keyName) || !isMap(a.before)) continue;
    for (const k of difference(a.before, a.after).gone) {
      if (k.startsWith("_")) continue;
      const x = { id: newItemId(), t, display, keyName: a.keyName, entry: k, varde: a.before[k] };
      if (a.keyName === "sg_nat_pos" && Array.isArray(a.before._manual)) { const m = a.before._manual.find((y) => y && y.id === k); if (m) x.manual = m; }
      basket.push(x);
    }
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    await readAndWrite(source, POINT_KEY, (v) => {
      if (v.points.some((x) => x.id === id)) return { write: null };
      v.points.unshift(clone(p)); v.points = v.points.slice(0, MAX_POINTS);
      v.basket = [...basket.filter((x) => !v.basket.some((y) => y.id === x.id)), ...v.basket].slice(0, 200);
      while (JSON.stringify(v).length > POINT_ROOF && v.basket.length > 50) v.basket.pop();
      while (JSON.stringify(v).length > POINT_ROOF && v.points.length > 1) v.points.pop();
      if (JSON.stringify(v).length > POINT_ROOF) { v.points[0].before = null; delete v.points[0].parts; }
    }, normPoints);
    const now = await readPoints(source);
    if (now.points.some((x) => x.id === id)) return;
  }
  throw new Error("the restore point was overwritten by another screen");
}
export async function saveCollected(source, collect, meta = {}) {
  if (collect.length) try { await withTime(savePoint(source, collect, meta), POINT_MS); } catch (e) { console.warn("sg-hus-3d: the restore point could not be saved", e); }
}
export async function readPoints(source) { return normPoints(await source.readOut(POINT_KEY)); }

export async function restorePoint(source, point, meta = {}) {
  if (!point || point.before === null || point.before === undefined) throw new Error("The point is too large to be restored.");
  const parts = point.parts || [{ keyName: point.keyName, before: point.before }], collect = [], m = Object.assign({}, meta, { reason: "restore", collect });
  for (const d of parts) await readAndWrite(source, d.keyName, () => ({ write: clone(d.before) || {} }), undefined, m);
  await saveCollected(source, collect, Object.assign({}, meta, { reason: "restore" }));
}
export async function restoreBasket(source, entryId, meta = {}) {
  const x = (await readPoints(source)).basket.find((k) => k.id === entryId);
  if (!x) throw new Error("No longer in the trash.");
  await readAndWrite(source, x.keyName, (d) => {
    if (Object.prototype.hasOwnProperty.call(d, x.entry)) throw new Error("It already exists again (recreated after the deletion). Nothing has been changed.");
    d[x.entry] = clone(x.varde);
    if (x.manual && x.keyName === "sg_nat_pos") { d._manual = Array.isArray(d._manual) ? d._manual : []; if (!d._manual.some((y) => y && y.id === x.entry)) d._manual.push(clone(x.manual)); }
  }, undefined, Object.assign({}, meta, { reason: "papperskorgen" }));
  await readAndWrite(source, POINT_KEY, (d) => { d.basket = d.basket.filter((k) => k.id !== entryId && !(k.keyName === x.keyName && k.entry === x.entry)); }, normPoints);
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
  const out = Object.create(source);
  return Object.assign(out, { storage, readOut: (n) => storage.readOut(n), writeTo: (n, v) => storage.writeTo(n, v), follow: (n, cb) => storage.follow(n, cb), canWriteTo: () => storage.canWriteTo() });
}
