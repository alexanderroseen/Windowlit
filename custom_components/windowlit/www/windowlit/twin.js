

const SOURCE = import(new URL("./datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
const { HOUSE_KEYS, KEYS, readAndWrite } = await SOURCE;

import { cycle, loc, say, why } from "./fn/lang.js";
import { translateData } from "./fn/field-names.js";
export const FORMAT = "sg-twin", VERSION = 3, MAX_SWAP = 5 * 1024 * 1024;
const PART_NAME = Object.fromEntries(HOUSE_KEYS.map((k) => [k, KEYS[k].nameLabel]));
const NOT_WITH = {
  sg_vaxter: "The plant registry (names, varieties, care) – owned by the plant list and the garden map. The plants' positions are in lagring.sg_vaxt_pos.",
  sg_hus_skarmar: "Feature choices per screen – they belong to the screens, not the house.",
  settings: "The household's and screens' choices (Is everything OK, functions and profiles per screen, drafts in Design) – remain in the source.",
  condition: "Live state (on/off, temperatures, locked/unlocked) and control – requires a data source (HA).",
  geometry: "The 3D model itself – found in the .glb file (hus.glb).",
};
const r2 = (v) => Math.round(v * 100) / 100;
const { validPos } = await import(new URL("./fn/placement.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validLightString } = await import(new URL("./fn/string-shape.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validItems } = await import(new URL("./fn/kit.js" + new URL(import.meta.url).search, import.meta.url).href), { validCatalogEntry } = await import(new URL("./fn/catalog-file.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validNr } = await import(new URL("./fn/lamp-build.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validRead } = await import(new URL("./fn/lock.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validBlock } = await import(new URL("./fn/furniture-group.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validRule } = await import(new URL("./fn/rule-fields.js" + new URL(import.meta.url).search, import.meta.url).href);
const { groundAt } = await import(new URL("./fn/ground-height.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validHidden } = await import(new URL("./fn/hidden.js" + new URL(import.meta.url).search, import.meta.url).href);

const { planForm } = await import(new URL("./fn/planbuild-format.js" + new URL(import.meta.url).search, import.meta.url).href);
const { norm: normSurfaces } = await import(new URL("./fn/surfaces.js" + new URL(import.meta.url).search, import.meta.url).href);
const { normal: normCameras } = await import(new URL("./fn/camera-data.js" + new URL(import.meta.url).search, import.meta.url).href);
const { normal: normHeat } = await import(new URL("./fn/heat.js" + new URL(import.meta.url).search, import.meta.url).href);

function normRegions(v) {
  const out = { room: {}, deviceList: {} }, room = v && typeof v.room === "object" && v.room ? v.room : {}, enh = v && typeof v.deviceList === "object" && v.deviceList ? v.deviceList : {};
  for (const [id, r] of Object.entries(room).slice(0, 200)) if (/^[a-z0-9_]{1,60}$/.test(id) && r && typeof r.nameLabel === "string" && r.nameLabel.trim()) out.room[id] = { nameLabel: r.nameLabel.trim().slice(0, 60) };
  for (const [id, r] of Object.entries(enh).slice(0, 2000)) if (/^[\w.:-]{1,120}$/.test(id) && typeof r === "string" && out.room[r]) out.deviceList[id] = r;
  const away = v && typeof v.away === "object" && !Array.isArray(v.away) ? Object.keys(v.away || {}).filter((id) => /^(device|entity):[\w.:-]{1,120}$/.test(id)).slice(0, 2000) : [];   // the things that need no room (fn/area-view.js)
  if (away.length) out.away = Object.fromEntries(away.map((id) => [id, true]));
  return out;
}
const { normSystem } = await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href);
const DOK = { sg_planritning: planForm, sg_ytor: normSurfaces, sg_kameror: normCameras, sg_varme: normHeat, sg_omraden: normRegions, sg_system: normSystem };
const ENT_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const pair = (v, min, max) => Array.isArray(v) && v.length === 2 && number(v[0], min, max) && number(v[1], min, max);
const date = () => new Date().toISOString().slice(0, 10);
const timestamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${date()}-${p(d.getHours())}${p(d.getMinutes())}`; };

async function unique(card, storage) {
  const ids = new Set();
  for (const k of ["sg_enheter_koppling", "sg_enheter_pos", "sg_lampor_pos", "sg_utelampor_pos", "sg_lampmodell"]) for (const id of Object.keys(storage[k] || {})) if (ENT_RE.test(id)) ids.add(id);
  for (const id of Object.keys(storage.sg_dolda || {})) { const e = id.split(":").slice(1).join(":"); if (ENT_RE.test(e)) ids.add(e); }
  if (!ids.size) return {};
  try {
    const h = card._hass, reg = h && h.mqtt ? Object.values(h.entities || {}) : h && h.callWS ? await h.callWS({ type: "config/entity_registry/list" }) : null, out = {};
    for (const e of Array.isArray(reg) ? reg : []) if (e && ids.has(e.entity_id) && typeof e.unique_id === "string") out[e.entity_id] = { unique_id: e.unique_id.slice(0, 200), platform: String(e.platform || "").slice(0, 40) };
    return out;
  } catch (e) { return {}; }
}

async function sensor(card) {
  let v = null; try { v = await card._readOut("sg_varme"); } catch (e) {}
  const std = ((card._data.surroundings || {}).heat || {}).sensor || [];
  const l = v && Array.isArray(v.sensor) && v.sensor.length ? v.sensor : std;
  return l.filter((g) => g && Array.isArray(g.modeKey) && g.modeKey.length === 2 && g.modeKey.every(Number.isFinite)).map((g) => ({ nameLabel: g.nameLabel || "The sensor", room: g.room || null, modeKey: [r2(g.modeKey[0]), 1.6, r2(g.modeKey[1])] }));
}

export async function readStorage(card) {
  const out = {}, error = [];
  for (const k of HOUSE_KEYS) {
    try { const v = await card._readOut(k); out[k] = v && typeof v === "object" ? v : {}; } catch (e) { error.push(PART_NAME[k]); }
  }
  if (error.length === HOUSE_KEYS.length) throw new Error("the source (HA) is not responding");
  if (error.length) throw new Error(say("could not read {a}", { a: error.map((n) => say(n)).map((n) => (/^Zigbee/.test(n) ? n : n.toLowerCase())).join(", ") }));
  return out;
}

export async function build(card) {
  const d = card._data, H = card._twinHelp(), storage = await readStorage(card);
  const nameLabel = storage.sg_namn || {};
  card._entConn = storage.sg_enheter_koppling || {};
  card._scen.updateMatrixWorld(true);
  const box = (b) => ({ min: [r2(b.min.x), r2(b.min.y), r2(b.min.z)], max: [r2(b.max.x), r2(b.max.y), r2(b.max.z)] });
  const group = {};
  for (const g of d.roomGroups || []) for (const r of g.room) group[r] = g.id;
  const room = (d.room || []).map((r) => ({ id: r.id, nameLabel: r.nameLabel, group: group[r.id] || null, box: r.box }));
  const items = [];
  for (const n of [...new Set([...Object.keys(card._meshPerName), ...card._objBox().keys()])].sort()) {
    if (!card._isItems(n)) continue;
    const b = card._itemsBox(n); if (!b) continue;
    const f = { id: n, nameLabel: H.itemsStd(n), box: box(b) };
    if (nameLabel["foremal:" + n]) f.ownOne_name = nameLabel["foremal:" + n];
    items.push(f);
  }
  const tree = (d.tree || []).map((t) => {
    const same = d.tree.filter((x) => x.nameLabel === t.nameLabel), keyName = "trad:" + t.nameLabel + (same.length > 1 ? "#" + (same.indexOf(t) + 1) : "");
    const out = { id: "trad_" + t.n, nameLabel: t.nameLabel, type: t.type, height: t.height, modeKey: [r2(t.x), r2(t.z)] };
    if (nameLabel[keyName]) out.ownOne_name = nameLabel[keyName];
    return out;
  });
  const entityList = [], h = card._hass;
  if (h && h.states) {
    const st = h.states, fn = (id) => (st[id] && st[id].attributes && st[id].attributes.friendly_name) || id;
    card._lampInit();
    const lp = Object.assign({}, storage.sg_lampor_pos, storage.sg_utelampor_pos);
    for (const [ent, L] of card._lampM || []) {
      const p = L.meshes[0] ? L.meshes[0].position : { x: 0, z: 0 };
      entityList.push({ entity_id: ent, nameLabel: card._name(ent), category: "lamps", modeKey: [r2(L.c0.x + p.x), r2(L.c0.y), r2(L.c0.z + p.z)], place: lp[ent] ? "utsatt" : "modelRef" });
    }
    for (const [category, list] of [["lamps", card._lampFm], ["things", card._thingFm]]) for (const [ent, L] of list || []) entityList.push({ entity_id: ent, nameLabel: card._name(ent), category, modeKey: [r2(L.c0.x), r2(L.c0.y), r2(L.c0.z)], place: "items", items: L.nameLabel });
    if (d.zigbee) {
      const itemList = card._entSubset(), Z = d.zigbee, auto = card._zbAuto(itemList.map((x) => ({ id: x.id, area: x.area })));
      const ank = card._entAnchor(), pos = storage.sg_enheter_pos || {}, outdoor = new Set(Z.outdoor || []);
      let rad = 0;
      for (const x of itemList) {
        const a = ank[x.id], hj = H.ENT_HEIGHT[x.cat] || 1;
        let modeKey, place;
        if (a) { modeKey = [a.x, a.y, a.z]; place = card._entConn[x.id] === a.obj ? "tied" : "items"; }
        else if (auto[x.id]) { const m = card._zbToM(auto[x.id]); modeKey = [m[0], (outdoor.has(x.area) ? groundAt(d, m[0], m[1]) : 0) + hj, m[1]]; place = "region"; }
        else { modeKey = [1 + rad * 0.65, groundAt(d, 1 + rad * 0.65, 12.2) + hj, 12.2]; rad++; place = "rad"; }
        const p = pos[x.id];
        if (place !== "tied" && Array.isArray(p) && pair(p.slice(0, 2), -1000, 1000)) { modeKey = [p[0], place === "rad" || place === "region" ? (card._iRoom(p[0], p[1]) ? 0 : groundAt(d, p[0], p[1])) + hj : modeKey[1], p[1]]; place = "utsatt"; }
        const m = card._entMesh && card._entMesh.get(x.id), u = m && m.userData;
        if (u && u.p && place === "utsatt") modeKey = [m.position.x, m.position.y, m.position.z];
        const e = { entity_id: x.id, nameLabel: x.nameLabel, category: x.cat, modeKey: modeKey.map(r2), place };
        if (u && u.p && place === "utsatt") { e.placement = { modeKey: u.p.modeKey }; if (u.p.turnedOn) e.placement.turnedOn = u.p.turnedOn; if (Number.isFinite(u.p.aimDir)) e.placement.aimDir = Math.round(u.p.aimDir); }
        if (a) e.items = a.obj;
        if (x.area) e.region = (h.areas && h.areas[x.area] && h.areas[x.area].name) || x.area;
        entityList.push(e);
      }
    }
  }
  return {
    format: FORMAT, version: VERSION, created: new Date().toISOString(), source: card._sourceObj ? card._sourceObj.type : "ha", saved_i: card._config && card._config.storage === "local" ? "local" : "kallan",
    about: "The house's digital twin (sg-hus-3d). 'lagring' is the source of truth and the only thing read on import (merged per key). "
      + "'rum', 'foremal', 'trad' and 'entiteter' are derived from the model and the data source and are rewritten on every export. "
      + "location: knuten = attached to the object, utsatt = moved by hand, foremal = the object in the model, omrade = the area's zone, rad = not placed, modell = the model's position.",
    house: { nameLabel: card.houseName(), type: (card._data && card._data.type) === "apartment" ? "apartment" : "villa",
      ...((card._data && card._data.building) ? { stairways_up: card._data.building.tr } : {}), device: "m", axes: "x east, y up, z south (north = -z)", glb: card.fileName(`3d-${date()}.glb`),
      room_box: "[x0, z0, x1, z1] i meter (golvplan)", items_box: "{min, max} = [x, y, z] in metres, world position with the roof on" },
    room, items, tree, entityList, storage, unique: await unique(card, storage), not_with: NOT_WITH,
    sensor: await sensor(card),
  };
}

function loadDownward(obj, fileName) {
  const text = JSON.stringify(obj, null, 1);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = fileName;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return text.length;
}

export async function exportAll(card, button) {
  if (button.getAttribute("aria-busy") === "true") return;
  const text0 = button.textContent;
  button.setAttribute("aria-busy", "true"); button.textContent = "Preparing the twin file …";
  try {
    const t = await build(card);
    const n = loadDownward(t, card.fileName(`twin-${date()}.json`));
    card._message(say("The twin file is ready ({a} items, {b} entities, {c} kB).", { a: t.items.length, b: t.entityList.length, c: Math.max(1, Math.round(n / 1024)) }));
  } catch (e) {
    console.error("sg-hus-3d: tvillingfilen", e);
    card._message(say("Could not create the twin file: {a}. Try again.", { a: why(e) }));
  } finally {
    button.setAttribute("aria-busy", "false"); button.textContent = text0;
    clearTimeout(card._entWithT); card._entWithT = setTimeout(() => card._message(""), 5000);
  }
}

export async function deviceRooms(card, button) {
  const m = await import(new URL("./fn/device-rooms.js" + new URL(import.meta.url).search, import.meta.url).href);
  return m.show(card, button, { openUpDialog });
}

export async function restore(card, button) {
  const m = await import(new URL("./fn/restore.js" + new URL(import.meta.url).search, import.meta.url).href);
  return m.show(card, button, { openUpDialog: openReal, PART_NAME });
}

export function verify(text, present, card) {
  let t;
  try { t = JSON.parse(text); } catch (e) { return { error: "The file is not a JSON file (it cannot be read as JSON)." }; }
  if (!t || typeof t !== "object" || Array.isArray(t)) return { error: "The file is not a twin file." };
  t = translateData(t);
  if (t.format !== FORMAT) return { error: say("The file is not a twin file (format “{a}”, expected “{b}”).", { a: String(t.format ?? "–").slice(0, 40), b: FORMAT }) };
  if (!Number.isInteger(t.version) || t.version < 1) return { error: "The twin file has no valid version." };
  if (t.version > VERSION) return { error: say("The twin file is version {a}, the card understands version {b}. Refresh the card first.", { a: t.version, b: VERSION }) };
  if (!t.storage || typeof t.storage !== "object" || Array.isArray(t.storage)) return { error: "The twin file is missing the \"lagring\" part – nothing to load." };
  const unknownOnes = Object.keys(t.storage).filter((k) => !HOUSE_KEYS.includes(k));
  const parts = [];
  for (const k of HOUSE_KEYS) {
    if (!(k in t.storage)) continue;
    const v = t.storage[k], part = { keyName: k, nameLabel: PART_NAME[k], validOnes: Object.create(null), freshOnes: 0, beingChanged: 0, equal: 0, invalid: 0, reasons: new Set() };
    parts.push(part);
    if (!v || typeof v !== "object" || Array.isArray(v)) { part.invalid = 1; part.reasons.add("the part is not an object"); continue; }
    const now = (present && present[k]) || {};
    if (DOK[k]) {
      const n = DOK[k](v);
      if (k === "sg_ytor") { const away = Object.keys((v.surfaces && typeof v.surfaces === "object") ? v.surfaces : {}).length - Object.keys(n.surfaces).length; if (away > 0) { part.invalid = away; part.reasons.add("unknown surface or image"); } }
      if (k === "sg_ytor" && !Object.keys(n.surfaces).length) continue;
      part.validOnes = n;
      if (!Object.keys(now).length) part.freshOnes = 1; else if (JSON.stringify(DOK[k](now)) === JSON.stringify(n)) part.equal = 1; else part.beingChanged = 1;
      continue;
    }
    for (const [id, x] of Object.entries(v)) {
      const ok = valid(k, id, x, card);
      if (ok !== true) { part.invalid++; part.reasons.add(ok); continue; }
      const varde = k === "sg_namn" ? x.trim() : x;
      part.validOnes[id] = varde;
      if (!Object.prototype.hasOwnProperty.call(now, id)) part.freshOnes++;
      else if (JSON.stringify(now[id]) === JSON.stringify(varde)) part.equal++;
      else part.beingChanged++;
    }
  }
  const meta = { created: typeof t.created === "string" ? t.created.slice(0, 40) : "", source: typeof t.source === "string" ? t.source.slice(0, 20) : "", local: t.saved_i === "local", house: t.house && typeof t.house.nameLabel === "string" ? t.house.nameLabel.slice(0, 60) : "",
    type: t.house && t.house.type === "apartment" ? "apartment" : "villa" };
  return { meta, parts, unknownOnes };
}

function valid(k, id, x, card) {
  if (typeof id !== "string" || id.length > 200 || /^(__proto__|constructor|prototype)$/.test(id)) return "invalid id";
  switch (k) {
    case "sg_namn":
      if (!/^(trad|foremal):./.test(id)) return "unknown kind of name";
      if (typeof x !== "string" || !x.trim()) return "empty name";
      if (x.trim().length > 60) return "name longer than 60 characters";
      return true;
    case "sg_enheter_koppling":
      if (!ENT_RE.test(id)) return "invalid entity id";
      if (typeof x !== "string") return "the item is not a string";
      if (!card._isItems(x)) return "the item does not exist in the model";
      return true;
    case "sg_enheter_pos": case "sg_lampor_pos": case "sg_utelampor_pos":
      if (!ENT_RE.test(id)) return "invalid entity id";
      if (k === "sg_utelampor_pos" && Array.isArray(x) && x[2] && typeof x[2] === "object" && "form" in x[2]) return validLightString(x);
      return validPos(x, -1000, 1000);
    case "sg_dolda": return validHidden(id, x);
    case "sg_las": return validRead(id, x);
    case "sg_zigbee_pos":
      if (!/^[\w.:-]{1,100}$/.test(id)) return "invalid device id";
      return Array.isArray(x) && pair(x.slice(0, 2), 0, 100) && (x.length === 2 || (x.length === 3 && number(x[2], -100, 100))) ? true : "the state is not two numbers 0–100";
    case "sg_vrid":
      if (!/^(vaxt|zb|nat):[\w.:-]{1,100}$/.test(id)) return "invalid id";
      return number(x, 0, 360) ? true : "the angle is not a number 0–360";
    case "sg_vaxt_pos":
      if (!/^V\d{3,}$/.test(id)) return "incorrect plant id";
      return x === null || pair(x, -1000, 1000) ? true : "the position is not two numbers";
    case "sg_nat_pos":
      if (id === "_manual") return Array.isArray(x) && x.length <= 200 && x.every((m) => m && typeof m.id === "string" && /^[\w.:-]{1,100}$/.test(m.id) && typeof m.nameLabel === "string" && m.nameLabel.length <= 60) ? true : "invalid list of custom devices";
      if (!/^[\w.:-]{1,100}$/.test(id)) return "invalid device id";
      return Array.isArray(x) && x.length === 3 && x.every((t) => typeof t === "number" && isFinite(t) && Math.abs(t) <= 1000) ? true : "the position is not three numbers";
    case "sg_foremal": return validItems(id, x);
    case "sg_katalog": return validCatalogEntry(id, x);
    case "sg_mobelblock": return validBlock(id, x);
    case "sg_regler": return validRule(id, x);
    case "sg_lampmodell":
      if (!ENT_RE.test(id)) return "invalid entity id";
      if (!x || typeof x !== "object" || Array.isArray(x)) return "the lamp shape is not an object";
      if (x.fam !== undefined && !(typeof x.fam === "string" && /^[a-z]{2,20}$/.test(x.fam))) return "unknown lamp shape";
      if (x.nr !== undefined && !validNr(x.nr)) return "invalid model number";
      if (x.len !== undefined && !(Number.isFinite(x.len) && x.len >= 0.1 && x.len <= 50)) return "length is not 0.1–50 m";
      if (x.aimDir !== undefined && !(Number.isFinite(x.aimDir) && Math.abs(x.aimDir) <= 360)) return "the rotation is not −360–360";
      return true;
  }
  return "unknown part";
}

function strikeTogether(keyName, v, validOnes) {
  if (keyName === "sg_planritning") return { write: DOK[keyName].persist(validOnes) };
  if (keyName !== "sg_varme" || !Array.isArray(v.log) || !Array.isArray(validOnes.log)) return Object.assign(v, validOnes);
  const sett = new Set(), log = [...v.log, ...validOnes.log].filter((x) => { const k = x.t + "|" + x.text; if (sett.has(k)) return false; sett.add(k); return true; }).sort((a, b) => a.t - b.t);
  return Object.assign(v, validOnes, { log });
}

export function importAll(card, button) {
  if (!card.isAdmin()) { card._message("Only an administrator can change this."); setTimeout(() => card._message(""), 3000); return; }
  const rotation = card.shadowRoot;
  let inp = rotation.querySelector("input.tvfil");
  if (!inp) {
    inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json"; inp.className = "tvfil"; inp.hidden = true;
    inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; inp.value = ""; if (f) readFil(card, f, button); });
    rotation.append(inp);
  }
  inp.click();
}


/** MQTT mode: the file's entity_id → unique_id, so that the devices get the same names as in Home Assistant. */
export async function saveUnique(source, text) {
  if (!source || source.type !== "mqtt") return;
  try {
    const u = translateData(JSON.parse(text)).unique;
    if (u && typeof u === "object") await readAndWrite(source, "sg_unika", (v) => {
      for (const [e, x] of Object.entries(u).slice(0, 5000)) { const id = typeof x === "string" ? x : x && x.unique_id; if (ENT_RE.test(e) && typeof id === "string") v[e] = id.slice(0, 200); }
    });
  } catch (e) { console.warn("sg-hus-3d: device names", e); }
}

async function readFil(card, fil, button) {
  const esc = card._twinHelp().esc;
  const dlg = openReal(card, button, "Load twin file");
  dlg.content(`<p class="sam">${esc(say("Reading {a} …", { a: fil.name }))}</p>`, []);
  if (fil.size > MAX_SWAP) return dlg.content(`<p class="tvfel">${esc(say("The file is too large ({a} MB). A twin file may be at most 5 MB. Nothing has changed.", { a: (fil.size / 1048576).toFixed(1).replace(".", globalThis.sgD || ".") }))}</p>`, [["close", "Close"]]);
  let text, now;
  try { text = await fil.text(); } catch (e) { return dlg.content(`<p class="tvfel">Could not read the file. No changes were made.</p>`, [["close", "Close"]]); }
  try { now = await readStorage(card); } catch (e) { return dlg.content(`<p class="tvfel">${esc(say("The current state could not be read ({a}). Nothing has changed. Try again later.", { a: why(e) }))}</p>`, [["close", "Close"]]); }
  const res = verify(text, now, card);
  if (res.error) return dlg.content(`<p class="tvfel">${esc(say(res.error))} ${esc(say("Nothing has changed."))}</p>`, [["close", "Close"]]);
  const beingChanged = res.parts.filter((d) => d.freshOnes + d.beingChanged > 0);
  const rows = res.parts.filter((d) => d.freshOnes + d.beingChanged + d.equal + d.invalid > 0).map((d) => {
    const parts = [d.freshOnes && say("new: {n}", { n: d.freshOnes }), d.beingChanged && say("changed: {n}", { n: d.beingChanged }), d.equal && say("already the same: {n}", { n: d.equal }),
      d.invalid && say("not valid, skipped: {n} ({a})", { n: d.invalid, a: [...d.reasons].map((x) => say(x)).join(", ") })].filter(Boolean);
    return `<li><span class="tvdel">${esc(d.nameLabel)}:</span> ${esc(parts.join(" · "))}</li>`;
  }).join("");
  const sk = Date.parse(res.meta.created), created = isNaN(sk) ? "" : new Date(sk).toLocaleString(loc(), { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: cycle() });
  const meta = [res.meta.house, created && say("created {a}", { a: created }), res.meta.source && say("from {a}", { a: ({ ha: "Home Assistant", demo: "demo", mqtt: "MQTT" }[res.meta.source] || res.meta.source) + (res.meta.local ? ` ${say("(saved in a browser)")}` : "") })].filter(Boolean).join(", ");
  let h = `<p class="sam">${esc(fil.name)}${meta ? ` (${esc(meta)})` : ""}</p>`;
  h += rows ? `<ul class="tvlista">${rows}</ul>` : `<p class="sam">The file contains no parts the card recognises.</p>`;
  if (res.unknownOnes.length) h += `<p class="sam">${esc(say("Unknown parts are skipped: {a}", { a: res.unknownOnes.slice(0, 10).join(", ") + (res.unknownOnes.length > 10 ? " …" : "") }))}</p>`;
  if (!beingChanged.length) {
    await saveUnique(await card._source(), text);
    return dlg.content(h + `<p class="sam"><strong>Nothing to change</strong> – what can be loaded is already as it is now.</p>`, [["close", "Close"]]);
  }

  const plot = Object.values(now).every((v) => !v || !Object.keys(v).length);
  h += plot ? `<p class="sam">The house is empty here, so nothing needs to be set aside first.</p>`
    : `<p class="sam">What is not in the file stays. Before anything is written, the current state is downloaded as a backup (a twin file).</p>`;
  let R = null, moves = [];
  try {
    R = await import(new URL("./fn/restore.js" + new URL(import.meta.url).search, import.meta.url).href);
    moves = R.named(card, beingChanged.flatMap((d) => R.restoredMoves(card, d.keyName, now[d.keyName], strikeTogether(d.keyName, structuredClone(now[d.keyName] || {}), d.validOnes))
      .map((m) => (m.what === "back" && !(m.id in (now[m.key] || {})) ? { ...m, fresh: true } : m))));
    h += R.moveList(card, moves);
  } catch (e) { console.error("sg-hus-3d: what the file moves", e); moves = []; }   // the file can be loaded without the list
  const answer = dlg.content(h, [["cancel", "Cancel"], ["read", "Load"]]), dark = R ? R.light(card, dlg, moves) : () => {}, choice = await answer; dark();
  if (choice !== "read") return dlg.close();

  if (!plot) dlg.content(`<p class="sam">Downloading a backup of the current state …</p>`, []);
  if (!plot) try { loadDownward(await build(card), card.fileName(`twin-backup-${timestamp()}.json`)); }
  catch (e) { console.error("sg-hus-3d: backup", e); return dlg.content(`<p class="tvfel">${esc(say("Could not create the backup: {a}. Nothing has been changed.", { a: why(e) }))}</p>`, [["close", "Close"]]); }
  const source = await card._source(), completed = [], failed = [], collect = [];
  for (const d of beingChanged) {
    dlg.content(`<p class="sam">${esc(say("Writing {a} …", { a: say(d.nameLabel).toLowerCase() }))}</p>`, []);
    try { await readAndWrite(source, d.keyName, (v) => strikeTogether(d.keyName, v, d.validOnes), undefined, { display: card.displayName(), collect }); completed.push(d); }
    catch (e) { console.error("sg-hus-3d: import", d.keyName, e); failed.push(d); }
  }
  await (await SOURCE).saveCollected(source, collect, { display: card.displayName(), reason: "loaded file" });
  await saveUnique(source, text);
  dlg.content(`<p class="sam">Rebuilding the layers …</p>`, []);
  try { await card._twinRebuild(); } catch (e) { console.error("sg-hus-3d: ombyggnad efter import", e); }
  let s = "";
  if (completed.length) s += `<p class="sam"><strong>Loaded:</strong> ${esc(completed.map((d) => `${d.nameLabel} (${d.freshOnes + d.beingChanged})`).join(", "))}.</p>`;
  if (failed.length) s += `<p class="tvfel">${esc(say("Could not write: {a}. What has already been written remains.", { a: failed.map((d) => say(d.nameLabel)).join(", ") }))}</p>`;
  if (!plot) s += `<p class="sam">The backup is among your downloaded files.</p>`;
  dlg.content(s, [["close", "Close"]]);
}

/** The drawing with measures, floor by floor: the same box as the other exports. */
export async function drawing(card, button) { return (await import(new URL("./fn/plan-sheet-view.js" + new URL(import.meta.url).search, import.meta.url).href)).open(card, button, openUpDialog); }
/** A box that writes to the home: over the example home it works with the real one. */
export async function binder(card, button) { return (await import(new URL("./fn/home-binder-view.js" + new URL(import.meta.url).search, import.meta.url).href)).open(card, button, openUpDialog); }
function openReal(card, button, heading) { const d = openUpDialog(card, button, heading); card._example?.leave(); d.onClose(() => card._example?.enter()); return d; }
export function openUpDialog(card, button, heading) {
  const rotation = card.shadowRoot, frame = rotation.querySelector(".ram"), esc = card._twinHelp().esc;
  card._tvDialog?.close(); rotation.querySelector(".tvdialog")?.remove();
  const el = document.createElement("section");
  el.className = "tvdialog"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "tvrubrik");
  el.innerHTML = `<div class="ph"><h2 id="tvrubrik" tabindex="-1">${esc(heading)}</h2><button type="button" class="x" aria-label="Close" hidden>✕</button></div><div class="tvinne" role="status" aria-live="polite"></div><div class="tvknappar"></div><style>.tvdialog .tvknappar.tvknappar button.tvprim.tvprim{background:var(--sg-aktiv);color:var(--sg-aktiv-text);border-color:var(--sg-aktiv)}</style>`;   // the rule for all buttons of the design is stronger than the one for the main button
  frame.append(el);
  let reply = null; const closers = [];
  const close = () => { if (card._tvDialog?.close === close) card._tvDialog = null; el.remove(); for (const f of closers.splice(0)) f(); if (button && button.isConnected && !button.hidden) button.focus(); };
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); const b = el.querySelector('[data-tv="cancel"],[data-tv="close"]'); if (b) b.click(); return; }
    if (e.key !== "Tab") return;
    const f = [...el.querySelectorAll("button:not([hidden]),h2,select")]; if (!f.length) return;
    const i = f.indexOf(rotation.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  const x = el.querySelector(".x"); x.addEventListener("click", () => { const b = el.querySelector('[data-tv="cancel"],[data-tv="close"]'); if (b) b.click(); });
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-tv]"); if (!b) return; if (b.dataset.tv === "close") return close(); if (reply) { const s = reply; reply = null; s(b.dataset.tv); } });
  card._tvDialog = { close };
  el.querySelector("h2").focus();
  return {
    content(html, buttons) {
      el.querySelector(".tvinne").innerHTML = html;
      el.querySelector(".tvknappar").innerHTML = buttons.map(([v, t]) => `<button type="button" data-tv="${v}"${v === "read" ? ' class="tvprim"' : ""}>${esc(t)}</button>`).join("");
      x.hidden = !buttons.some(([v]) => v === "cancel" || v === "close"); el.setAttribute("aria-busy", String(!buttons.length));
      if (!el.contains(rotation.activeElement)) el.querySelector("h2").focus();
      return new Promise((ok) => { reply = ok; });
    },
    close, el,
    onClose(f) { closers.push(f); },   // however it is closed: by its buttons, from outside, or by the next dialog
  };
}
