// Tvillingfilen för sg-hus-3d (PLAN-3D fas 0.5.2–0.5.3): husets "digitala tvilling" som öppen JSON bredvid .glb-filen.
// Laddas först när någon trycker på "Ladda ner tvillingfilen" eller "Läs in tvillingfil…".
//
// Version 3 (F1, säkerhetskopian): lagring tar med alla husnycklar (även sg_kameror och sg_varme) och fältet unika = { entity_id: unique_id }
// för de entiteter lagringen nämner (så att en annan källa, t.ex. MQTT i F2a, kan hitta samma enhet). v1 och v2 läses oförändrade.
// Format "sg-twin" version 2 (#26 steg 1): lägen i meter får ett tredje fält [x, z, {lage, h, pa, rikt}] (se fn/placering.js).
// Version 1 ([x, z]) är en giltig delmängd av version 2: import av v1 fungerar oförändrad (migreringen är identitet), export är v2.
// Fälten (samma i v1 och v2):
//   { format, version, skapad, kalla, sparad_i, om, hus: {namn, enhet, axlar, glb}, rum, foremal, trad, entiteter, lagring, ej_med }
// - lagring = SANNINGEN: kortets lagringsnycklar som de ligger i källan (HA:s frontend system data). Bara den läses vid import.
// - rum / foremal / trad / entiteter = HÄRLETT ur modellen + källan, en beskrivning för andra program. Skrivs om vid varje export.
// Import (bara admin) slår ihop: filens värden skriver över samma nyckel, resten ligger kvar. Nuvarande läge laddas ner som backup först.
// samma URL (med ?v=) som kortets KALLA_MODUL → samma modul
const SOURCE = import(new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);
const { HOUSE_KEYS, KEYS, readAndWrite } = await SOURCE;

import { translateData } from "./fn/sv2en.js";
export const FORMAT = "sg-twin", VERSION = 3, MAX_SWAP = 5 * 1024 * 1024;
const PART_NAME = Object.fromEntries(HOUSE_KEYS.map((k) => [k, KEYS[k].nameLabel]));   // F1: namnen står i datakalla.js
const NOT_WITH = {
  sg_vaxter: "Växtregistret (namn, sorter, skötsel) – ägs av växtlistan och trädgårdskartan. Växternas lägen finns i lagring.sg_vaxt_pos.",
  sg_hus_skarmar: "Funktionsvalen per skärm – hör till skärmarna, inte huset.",
  settings: "Hushållets och skärmarnas val (Är allt OK, funktioner och profiler per skärm, utkast i Planera) – ligger kvar i källan.",
  condition: "Live-tillstånd (tänd/släckt, temperaturer, låst/olåst) och styrning – kräver en datakälla (HA).",
  geometry: "Själva 3D-modellen – finns i .glb-filen (hus.glb).",
};
const r2 = (v) => Math.round(v * 100) / 100;
const { validPos } = await import(new URL("./fn/placering.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validLightString } = await import(new URL("./fn/slingform.js" + new URL(import.meta.url).search, import.meta.url).href);
const { validItems } = await import(new URL("./fn/byggsats.js" + new URL(import.meta.url).search, import.meta.url).href), { validCatalogEntry } = await import(new URL("./fn/katalogfil.js" + new URL(import.meta.url).search, import.meta.url).href);   // #27
const { validNr } = await import(new URL("./fn/lampbygge.js" + new URL(import.meta.url).search, import.meta.url).href);   // LM-4
const { validRead } = await import(new URL("./fn/las.js" + new URL(import.meta.url).search, import.meta.url).href);   // R4a
const { validBlock } = await import(new URL("./fn/mobelblock.js" + new URL(import.meta.url).search, import.meta.url).href);   // I48
const { validRule } = await import(new URL("./fn/regelfalt.js" + new URL(import.meta.url).search, import.meta.url).href);   // N15-8
const { validHidden } = await import(new URL("./fn/dolda.js" + new URL(import.meta.url).search, import.meta.url).href);   // UX punkt 7
// hela dokument (inte en post per id): läses in som en enhet, tvättas med modulens egen normalisering och ersätter det som finns
const { planForm } = await import(new URL("./fn/planbygge-format.js" + new URL(import.meta.url).search, import.meta.url).href);
const { norm: normSurfaces } = await import(new URL("./fn/ytor.js" + new URL(import.meta.url).search, import.meta.url).href);
const { normal: normCameras } = await import(new URL("./fn/kamdata.js" + new URL(import.meta.url).search, import.meta.url).href);   // F1
const { normal: normHeat } = await import(new URL("./fn/varme.js" + new URL(import.meta.url).search, import.meta.url).href);   // F1
// F2a (GU6-F4): rum för enheterna utan HA – { rum: { id: { namn } }, enheter: { enhets-id: rum-id } }, okända rum bort
function normRegions(v) {
  const out = { room: {}, deviceList: {} }, room = v && typeof v.room === "object" && v.room ? v.room : {}, enh = v && typeof v.deviceList === "object" && v.deviceList ? v.deviceList : {};
  for (const [id, r] of Object.entries(room).slice(0, 200)) if (/^[a-z0-9_]{1,60}$/.test(id) && r && typeof r.nameLabel === "string" && r.nameLabel.trim()) out.room[id] = { nameLabel: r.nameLabel.trim().slice(0, 60) };
  for (const [id, r] of Object.entries(enh).slice(0, 2000)) if (/^[\w.:-]{1,120}$/.test(id) && typeof r === "string" && out.room[r]) out.deviceList[id] = r;
  return out;
}
const { normSystem } = await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href);   // PR-2b
const DOK = { sg_planritning: planForm, sg_ytor: normSurfaces, sg_kameror: normCameras, sg_varme: normHeat, sg_omraden: normRegions, sg_system: normSystem };
const ENT_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const number = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const pair = (v, min, max) => Array.isArray(v) && v.length === 2 && number(v[0], min, max) && number(v[1], min, max);
const date = () => new Date().toISOString().slice(0, 10);
const timestamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${date()}-${p(d.getHours())}${p(d.getMinutes())}`; };

// ---------- export ----------
// F1 (FA-5): entity_id → unique_id för entiteterna som lagringen nämner. Kräver entitetsregistret (admin i HA); saknas det blir fältet tomt.
async function unique(card, storage) {
  const ids = new Set();
  for (const k of ["sg_enheter_koppling", "sg_enheter_pos", "sg_lampor_pos", "sg_utelampor_pos", "sg_lampmodell"]) for (const id of Object.keys(storage[k] || {})) if (ENT_RE.test(id)) ids.add(id);
  for (const id of Object.keys(storage.sg_dolda || {})) { const e = id.split(":").slice(1).join(":"); if (ENT_RE.test(e)) ids.add(e); }
  if (!ids.size) return {};
  try {
    const h = card._hass, reg = h && h.mqtt ? Object.values(h.entities || {}) : h && h.callWS ? await h.callWS({ type: "config/entity_registry/list" }) : null, out = {};   // F2a: MQTT-källan har unique_id i sin vy
    for (const e of Array.isArray(reg) ? reg : []) if (e && ids.has(e.entity_id) && typeof e.unique_id === "string") out[e.entity_id] = { unique_id: e.unique_id.slice(0, 200), platform: String(e.platform || "").slice(0, 40) };
    return out;
  } catch (e) { return {}; }
}
// fjärrvärmecentralens inomhusgivare (Fas 3b): var den sitter är en del av huset – med som beskrivning (läses inte vid import)
async function sensor(card) {
  let v = null; try { v = await card._readOut("sg_varme"); } catch (e) {}
  const std = ((card._data.surroundings || {}).heat || {}).sensor || [];
  const l = v && Array.isArray(v.sensor) && v.sensor.length ? v.sensor : std;
  return l.filter((g) => g && Array.isArray(g.modeKey) && g.modeKey.length === 2 && g.modeKey.every(Number.isFinite)).map((g) => ({ nameLabel: g.nameLabel || "Givaren", room: g.room || null, modeKey: [r2(g.modeKey[0]), 1.6, r2(g.modeKey[1])] }));
}

export async function readStorage(card) {
  const out = {}, error = [];
  for (const k of HOUSE_KEYS) {
    try { const v = await card._readOut(k); out[k] = v && typeof v === "object" ? v : {}; } catch (e) { error.push(PART_NAME[k]); }
  }
  if (error.length === HOUSE_KEYS.length) throw new Error("källan (HA) svarar inte");
  if (error.length) throw new Error("kunde inte läsa " + error.map((n) => (/^Zigbee/.test(n) ? n : n.toLowerCase())).join(", "));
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
    for (const [ent, L] of card._lampFm || []) entityList.push({ entity_id: ent, nameLabel: card._name(ent), category: "lamps", modeKey: [r2(L.c0.x), r2(L.c0.y), r2(L.c0.z)], place: "items", items: L.nameLabel });   // LM-4
    if (d.zigbee) {
      const itemList = card._entSubset(), Z = d.zigbee, auto = card._zbAuto(itemList.map((x) => ({ id: x.id, area: x.area })));
      const ank = card._entAnchor(), pos = storage.sg_enheter_pos || {}, g0 = (d.mark && d.mark.level) || 0, outdoor = new Set(Z.outdoor || []);
      let rad = 0;
      for (const x of itemList) {
        const a = ank[x.id], hj = H.ENT_HEIGHT[x.cat] || 1;
        let modeKey, place;
        if (a) { modeKey = [a.x, a.y, a.z]; place = card._entConn[x.id] === a.obj ? "tied" : "items"; }
        else if (auto[x.id]) { const m = card._zbToM(auto[x.id]); modeKey = [m[0], (outdoor.has(x.area) ? g0 : 0) + hj, m[1]]; place = "region"; }
        else { modeKey = [1 + rad * 0.65, g0 + hj, 12.2]; rad++; place = "rad"; }
        const p = pos[x.id];
        if (place !== "tied" && Array.isArray(p) && pair(p.slice(0, 2), -1000, 1000)) { modeKey = [p[0], place === "rad" || place === "region" ? (card._iRoom(p[0], p[1]) ? 0 : g0) + hj : modeKey[1], p[1]]; place = "utsatt"; }
        const m = card._entMesh && card._entMesh.get(x.id), u = m && m.userData;   // #26 steg 2: symbolens riktiga läge (vägg, tak, öppning …)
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
    format: FORMAT, version: VERSION, created: new Date().toISOString(), source: card._sourceObj ? card._sourceObj.type : "ha", saved_i: card._config && card._config.storage === "local" ? "local" : "kallan",   // F1-G6: kalla = varifrån enheterna kommer, sparad_i = var lägena låg
    about: "Husets digitala tvilling (sg-hus-3d). 'lagring' är sanningen och det enda som läses vid import (slås ihop per nyckel). "
      + "'rum', 'foremal', 'trad' och 'entiteter' är härledda ur modellen och datakällan och skrivs om vid varje export. "
      + "plats: knuten = sitter på föremålet, utsatt = flyttad för hand, foremal = föremålet i modellen, omrade = områdets zon, rad = ej utsatt, modell = modellens läge.",
    house: { nameLabel: card.houseName(), type: (card._data && card._data.type) === "apartment" ? "apartment" : "villa",   // LG-1: valfritt fält, ingen ny version
      ...((card._data && card._data.building) ? { stairways_up: card._data.building.tr } : {}), device: "m", axes: "x öster, y upp, z söder (norr = -z)", glb: card.fileName(`3d-${date()}.glb`),
      room_box: "[x0, z0, x1, z1] i meter (golvplan)", items_box: "{min, max} = [x, y, z] i meter, världsläge med taket på" },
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
  button.setAttribute("aria-busy", "true"); button.textContent = "Förbereder tvillingfilen …";
  try {
    const t = await build(card);
    const n = loadDownward(t, card.fileName(`tvilling-${date()}.json`));
    card._message(`Tvillingfilen är klar (${t.items.length} föremål, ${t.entityList.length} enheter, ${Math.max(1, Math.round(n / 1024))} kB).`);
  } catch (e) {
    console.error("sg-hus-3d: tvillingfilen", e);
    card._message(`Kunde inte skapa tvillingfilen: ${e && e.message ? e.message : "okänt fel"}. Försök igen.`);
  } finally {
    button.setAttribute("aria-busy", "false"); button.textContent = text0;
    clearTimeout(card._entWithT); card._entWithT = setTimeout(() => card._message(""), 5000);
  }
}

// F2a-2: rum för enheterna utan HA – dialogen bor i fn/enhetsrum.js
export async function deviceRooms(card, button) {
  const m = await import(new URL("./fn/enhetsrum.js" + new URL(import.meta.url).search, import.meta.url).href);
  return m.show(card, button, { openUpDialog });
}

// F1: Ångra ändringar (återställningspunkter och papperskorgen) – dialogen bor i fn/aterstall.js
export async function restore(card, button) {
  const m = await import(new URL("./fn/aterstall.js" + new URL(import.meta.url).search, import.meta.url).href);
  return m.show(card, button, { openUpDialog, PART_NAME });
}

// ---------- kontroll av en inläst fil ----------
// -> { fel: "klartext" } eller { meta, delar: [{nyckel, namn, giltiga, nya, andras, lika, ogiltiga, orsaker}], okanda: [nycklar] }
export function verify(text, present, card) {
  let t;
  try { t = JSON.parse(text); } catch (e) { return { error: "Filen är inte en JSON-fil (den går inte att läsa som JSON)." }; }
  if (!t || typeof t !== "object" || Array.isArray(t)) return { error: "Filen är inte en tvillingfil." };
  t = translateData(t);   // filer sparade före EN-e
  if (t.format !== FORMAT) return { error: `Filen är inte en tvillingfil (format "${String(t.format ?? "missing").slice(0, 40)}", väntat "${FORMAT}").` };
  if (!Number.isInteger(t.version) || t.version < 1) return { error: "Tvillingfilen saknar giltig version." };
  if (t.version > VERSION) return { error: `Tvillingfilen är version ${t.version}, kortet förstår version ${VERSION}. Uppdatera kortet först.` };
  if (!t.storage || typeof t.storage !== "object" || Array.isArray(t.storage)) return { error: "Tvillingfilen saknar delen \"lagring\" – inget att läsa in." };
  const unknownOnes = Object.keys(t.storage).filter((k) => !HOUSE_KEYS.includes(k));
  const parts = [];
  for (const k of HOUSE_KEYS) {
    if (!(k in t.storage)) continue;
    const v = t.storage[k], part = { keyName: k, nameLabel: PART_NAME[k], validOnes: Object.create(null), freshOnes: 0, beingChanged: 0, equal: 0, invalid: 0, reasons: new Set() };
    parts.push(part);
    if (!v || typeof v !== "object" || Array.isArray(v)) { part.invalid = 1; part.reasons.add("delen är inte ett objekt"); continue; }
    const now = (present && present[k]) || {};
    if (DOK[k]) {
      const n = DOK[k](v);
      if (k === "sg_ytor") { const away = Object.keys((v.surfaces && typeof v.surfaces === "object") ? v.surfaces : {}).length - Object.keys(n.surfaces).length; if (away > 0) { part.invalid = away; part.reasons.add("okänd yta eller bild"); } }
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
    type: t.house && t.house.type === "apartment" ? "apartment" : "villa" };   // vitlista (jfr GU6-F3): bara kända värden
  return { meta, parts, unknownOnes };
}

// true eller en kort orsak (räknas i sammanfattningen)
function valid(k, id, x, card) {
  if (typeof id !== "string" || id.length > 200 || /^(__proto__|constructor|prototype)$/.test(id)) return "felaktigt id";
  switch (k) {
    case "sg_namn":
      if (!/^(trad|foremal):./.test(id)) return "okänd sorts namn";
      if (typeof x !== "string" || !x.trim()) return "tomt namn";
      if (x.trim().length > 60) return "namn längre än 60 tecken";
      return true;
    case "sg_enheter_koppling":
      if (!ENT_RE.test(id)) return "felaktigt entitets-id";
      if (typeof x !== "string") return "föremålet är inte en text";
      if (!card._isItems(x)) return "föremålet finns inte i modellen";
      return true;
    case "sg_enheter_pos": case "sg_lampor_pos": case "sg_utelampor_pos":
      if (!ENT_RE.test(id)) return "felaktigt entitets-id";
      if (k === "sg_utelampor_pos" && Array.isArray(x) && x[2] && typeof x[2] === "object" && "form" in x[2]) return validLightString(x);   // L-2: slinga med egen form
      return validPos(x, -1000, 1000);
    case "sg_dolda": return validHidden(id, x);
    case "sg_las": return validRead(id, x);
    case "sg_zigbee_pos":
      if (!/^[\w.:-]{1,100}$/.test(id)) return "felaktigt enhets-id";
      return pair(x, 0, 100) ? true : "läget är inte två tal 0–100";
    case "sg_vrid":
      if (!/^(vaxt|zb|nat):[\w.:-]{1,100}$/.test(id)) return "felaktigt id";
      return number(x, 0, 360) ? true : "vinkeln är inte ett tal 0–360";
    case "sg_vaxt_pos":
      if (!/^V\d{3,}$/.test(id)) return "felaktigt växt-id";
      return x === null || pair(x, -1000, 1000) ? true : "läget är inte två tal";
    case "sg_nat_pos":
      if (id === "_manual") return Array.isArray(x) && x.length <= 200 && x.every((m) => m && typeof m.id === "string" && /^[\w.:-]{1,100}$/.test(m.id) && typeof m.nameLabel === "string" && m.nameLabel.length <= 60) ? true : "felaktig lista över egna enheter";
      if (!/^[\w.:-]{1,100}$/.test(id)) return "felaktigt enhets-id";
      return Array.isArray(x) && x.length === 3 && x.every((t) => typeof t === "number" && isFinite(t) && Math.abs(t) <= 1000) ? true : "läget är inte tre tal";
    case "sg_foremal": return validItems(id, x);
    case "sg_katalog": return validCatalogEntry(id, x);
    case "sg_mobelblock": return validBlock(id, x);   // I48
    case "sg_regler": return validRule(id, x);   // N15-8
    case "sg_lampmodell":   // 29b2: { fam, len, rikt }
      if (!ENT_RE.test(id)) return "felaktigt entitets-id";
      if (!x || typeof x !== "object" || Array.isArray(x)) return "lampformen är inte ett objekt";
      if (x.fam !== undefined && !(typeof x.fam === "string" && /^[a-z]{2,20}$/.test(x.fam))) return "okänd lampform";
      if (x.nr !== undefined && !validNr(x.nr)) return "felaktigt modellnummer";
      if (x.len !== undefined && !(Number.isFinite(x.len) && x.len >= 0.1 && x.len <= 50)) return "längden är inte 0,1–50 m";
      if (x.aimDir !== undefined && !(Number.isFinite(x.aimDir) && Math.abs(x.aimDir) <= 360)) return "vridningen är inte −360–360";
      return true;
  }
  return "okänd del";
}

// sammanslagning per nyckel; sg_varme: justeringsloggen slås ihop (inget i den nuvarande loggen försvinner), resten ersätts
function strikeTogether(keyName, v, validOnes) {
  if (keyName === "sg_planritning") return { write: DOK[keyName].persist(validOnes) };   // hela dokumentet byts (v1 och v2 får inte blandas)
  if (keyName !== "sg_varme" || !Array.isArray(v.log) || !Array.isArray(validOnes.log)) return Object.assign(v, validOnes);
  const sett = new Set(), log = [...v.log, ...validOnes.log].filter((x) => { const k = x.t + "|" + x.text; if (sett.has(k)) return false; sett.add(k); return true; }).sort((a, b) => a.t - b.t);
  return Object.assign(v, validOnes, { log });
}

// ---------- import (bara admin): välj fil → kontroll → sammanfattning → backup → slå ihop → bygg om ----------
export function importAll(card, button) {
  if (!card.isAdmin()) { card._message("Bara admin kan läsa in en tvillingfil."); setTimeout(() => card._message(""), 3000); return; }
  const rotation = card.shadowRoot;
  let inp = rotation.querySelector("input.tvfil");
  if (!inp) {
    inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json"; inp.className = "tvfil"; inp.hidden = true;
    inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; inp.value = ""; if (f) readFil(card, f, button); });
    rotation.append(inp);
  }
  inp.click();
}

// F3: wannappens startval "Fil" lämnar över den valda filen hit (samma kontroll, förhandsvisning och dialog som Verktyg → Läs in).
export function readInFil(card, fil, button) {
  if (!card.isAdmin()) { card._message("Bara admin kan läsa in en tvillingfil."); setTimeout(() => card._message(""), 3000); return Promise.resolve(); }
  return readFil(card, fil, button);
}

async function readFil(card, fil, button) {
  const esc = card._twinHelp().esc;
  const dlg = openUpDialog(card, button, "Läs in tvillingfil");
  dlg.content(`<p class="sam">Läser ${esc(fil.name)} …</p>`, []);
  if (fil.size > MAX_SWAP) return dlg.content(`<p class="tvfel">Filen är för stor (${(fil.size / 1048576).toFixed(1).replace(".", ",")} MB). En tvillingfil får vara högst 5 MB. Inget har ändrats.</p>`, [["close", "Stäng"]]);
  let text, now;
  try { text = await fil.text(); } catch (e) { return dlg.content(`<p class="tvfel">Kunde inte läsa filen. Inget har ändrats.</p>`, [["close", "Stäng"]]); }
  try { now = await readStorage(card); } catch (e) { return dlg.content(`<p class="tvfel">Nuvarande läge gick inte att läsa (${esc(e.message)}). Inget har ändrats. Försök igen senare.</p>`, [["close", "Stäng"]]); }
  const res = verify(text, now, card);
  if (res.error) return dlg.content(`<p class="tvfel">${esc(res.error)} Inget har ändrats.</p>`, [["close", "Stäng"]]);
  const beingChanged = res.parts.filter((d) => d.freshOnes + d.beingChanged > 0);
  const rows = res.parts.filter((d) => d.freshOnes + d.beingChanged + d.equal + d.invalid > 0).map((d) => {
    const parts = [d.freshOnes && `${d.freshOnes} ${d.freshOnes === 1 ? "ny" : "nya"}`, d.beingChanged && `${d.beingChanged} ändras`, d.equal && `${d.equal} redan lika`,
      d.invalid && `${d.invalid} ${d.invalid === 1 ? "felaktig" : "felaktiga"} hoppas över (${[...d.reasons].join(", ")})`].filter(Boolean);
    return `<li><span class="tvdel">${esc(d.nameLabel)}:</span> ${esc(parts.join(" · "))}</li>`;
  }).join("");
  const sk = Date.parse(res.meta.created), created = isNaN(sk) ? "" : new Date(sk).toLocaleString("sv-SE", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const meta = [res.meta.house, created && "skapad " + created, res.meta.source && "från " + ({ ha: "Home Assistant", demo: "demo", mqtt: "MQTT" }[res.meta.source] || res.meta.source) + (res.meta.local ? " (sparat i en webbläsare)" : "")].filter(Boolean).join(", ");
  let h = `<p class="sam">${esc(fil.name)}${meta ? ` (${esc(meta)})` : ""}</p>`;
  h += rows ? `<ul class="tvlista">${rows}</ul>` : `<p class="sam">Filen innehåller inga delar som kortet känner till.</p>`;
  if (res.unknownOnes.length) h += `<p class="sam">Ej kända delar hoppas över: ${esc(res.unknownOnes.slice(0, 10).join(", "))}${res.unknownOnes.length > 10 ? " …" : ""}</p>`;
  if (!beingChanged.length) {
    await saveUnique(await card._source(), text);   // F2a-3: filens namnkoppling sparas även när inget annat ändras
    return dlg.content(h + `<p class="sam"><strong>Inget att ändra</strong> – det som går att läsa in är redan som nu.</p>`, [["close", "Stäng"]]);
  }
  // F3: tomt hus (första gången i wannappen) – ingen backup att ladda ner, det skulle bara ge en tom fil bland hämtade filer
  const plot = Object.values(now).every((v) => !v || !Object.keys(v).length);
  h += plot ? `<p class="sam">Huset är tomt här, så inget behöver sparas undan först.</p>`
    : `<p class="sam">Det som inte finns i filen ligger kvar. Innan något skrivs laddas nuvarande läge ner som backup (en tvillingfil).</p>`;
  const choice = await dlg.content(h, [["cancel", "Avbryt"], ["read", "Läs in"]]);
  if (choice !== "read") return dlg.close();
  // backup först – går den inte att skapa skrivs inget
  if (!plot) dlg.content(`<p class="sam">Laddar ner backup av nuvarande läge …</p>`, []);
  if (!plot) try { loadDownward(await build(card), card.fileName(`tvilling-backup-${timestamp()}.json`)); }
  catch (e) { console.error("sg-hus-3d: backup", e); return dlg.content(`<p class="tvfel">Kunde inte skapa backupen: ${esc(e.message || "okänt fel")}. Inget har ändrats.</p>`, [["close", "Stäng"]]); }
  const source = await card._source(), completed = [], failed = [], collect = [];   // F1: en återställningspunkt för hela inläsningen
  for (const d of beingChanged) {
    dlg.content(`<p class="sam">Skriver ${esc(d.nameLabel.toLowerCase())} …</p>`, []);
    try { await readAndWrite(source, d.keyName, (v) => strikeTogether(d.keyName, v, d.validOnes), undefined, { display: card.displayName(), collect }); completed.push(d); }
    catch (e) { console.error("sg-hus-3d: import", d.keyName, e); failed.push(d); }
  }
  await (await SOURCE).saveCollected(source, collect, { display: card.displayName(), reason: "inläst fil" });
  await saveUnique(source, text);
  dlg.content(`<p class="sam">Bygger om lagren …</p>`, []);
  try { await card._twinRebuild(); } catch (e) { console.error("sg-hus-3d: ombyggnad efter import", e); }
  let s = "";
  if (completed.length) s += `<p class="sam"><strong>Inläst:</strong> ${esc(completed.map((d) => `${d.nameLabel} (${d.freshOnes + d.beingChanged})`).join(", "))}.</p>`;
  if (failed.length) s += `<p class="tvfel">Kunde inte skriva: ${esc(failed.map((d) => d.nameLabel).join(", "))}. Det som redan skrivits står kvar${plot ? "" : "; backupen finns i dina hämtade filer"}.</p>`;
  if (!plot) s += `<p class="sam">Backupen ligger bland dina hämtade filer.</p>`;
  dlg.content(s, [["close", "Stäng"]]);
}

// Dialog i kortets mörka panelstil: role=dialog, rubriken får fokus, Esc = Avbryt/Stäng, Tab stannar i dialogen, fokus tillbaka till knappen.
export function openUpDialog(card, button, heading) {
  const rotation = card.shadowRoot, frame = rotation.querySelector(".ram"), esc = card._twinHelp().esc;
  rotation.querySelector(".tvdialog")?.remove();
  const el = document.createElement("section");
  el.className = "tvdialog"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "tvrubrik");
  el.innerHTML = `<div class="ph"><h2 id="tvrubrik" tabindex="-1">${esc(heading)}</h2><button type="button" class="x" aria-label="Stäng" hidden>✕</button></div><div class="tvinne" role="status" aria-live="polite"></div><div class="tvknappar"></div>`;
  frame.append(el);
  let reply = null;
  const close = () => { card._tvDialog = null; el.remove(); if (button && button.isConnected && !button.hidden) button.focus(); };
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); const b = el.querySelector('[data-tv="cancel"],[data-tv="close"]'); if (b) b.click(); return; }
    if (e.key !== "Tab") return;
    const f = [...el.querySelectorAll("button:not([hidden]),h2,select")]; if (!f.length) return;
    const i = f.indexOf(rotation.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  const x = el.querySelector(".x"); x.addEventListener("click", () => { const b = el.querySelector('[data-tv="cancel"],[data-tv="close"]'); if (b) b.click(); });   // ✕ = Avbryt/Stäng, finns bara när de finns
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
    close,
  };
}
