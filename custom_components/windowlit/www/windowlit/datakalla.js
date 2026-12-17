// Adapterlagret "datakalla" för sg-hus-3d (PLAN-3D fas 0.5). HA är en datakälla bland andra, inte grunden.
import * as HL from "./fn/halager.js";   // HX-1: windowlit-integrationen eller system data
// En källa är ett objekt:
//   { typ: "ha" | "demo" | "mqtt",   (mqtt: datakalla/mqtt.js, F2a)
//     hass,                     // hass-formad vy: states, entities, devices, areas, user, callWS, callService, connection
//     lasa(nyckel),             // -> värdet (eller null). Kastar om källan inte svarar.
//     skriva(nyckel, värde),    // kastar om källan nekar (t.ex. inte admin) eller inte svarar
//     kanSkriva(),              // true för admin
//     folj(nyckel, cb) }        // -> funktion som avslutar; cb(värde) vid varje ändring
// Kortet går via källan för all lagring (frontend system data). Resten av koden läser ännu `hass` (55 ställen) och flyttas
// över när den ändå röras (princip 5). Demo-källan finns i datakalla/demo.js och laddas bara när den behövs.

// Alla lagringsnycklar (F1, GRANSKNING-F FA-3). En källa: lint (scripts/lint_3dkort.py) kräver att varje "sg_…" i koden står här.
// klass: hus = huset (tvillingfilen/säkerhetskopian tar med dem, återställningspunkter) · installning = hushållets/skärmarnas val i
// källan (inte i kopian) · system = kortets egna (cache, versioner, återställning). LOKALA = bara den här webbläsaren (localStorage).
export const KEYS = {
  sg_namn: { cls: "house", nameLabel: "Egna namn" }, sg_enheter_koppling: { cls: "house", nameLabel: "Sensorer på föremål" },
  sg_enheter_pos: { cls: "house", nameLabel: "Symbolernas lägen" }, sg_lampor_pos: { cls: "house", nameLabel: "Lampor" },
  sg_utelampor_pos: { cls: "house", nameLabel: "Slingor och listor utomhus" }, sg_lampfolj: { cls: "house", nameLabel: "Lampor som följer växter" }, sg_zigbee_pos: { cls: "house", nameLabel: "Zigbee-enheter" },
  sg_vaxt_pos: { cls: "house", nameLabel: "Växternas lägen" }, sg_buss: { cls: "house", nameLabel: "Bussens väg och hållplats" }, sg_vrid: { cls: "house", nameLabel: "Vinklar för växter, Zigbee och nät" }, sg_klipp_bort: { cls: "house", nameLabel: "Borttagna undantag i klippkartan" }, sg_nat_pos: { cls: "house", nameLabel: "Nätverksenheternas lägen" },
  sg_ytor: { cls: "house", nameLabel: "Egna ytor (bilderna i HA:s mediamapp följer inte med)" }, sg_planritning: { cls: "house", nameLabel: "Ritat hus (planritningen)" },
  sg_foremal: { cls: "house", nameLabel: "Föremål som lagts till, bytts ut eller dolts" }, sg_katalog: { cls: "house", nameLabel: "Egna föremål i katalogen" }, sg_mobelblock: { cls: "house", nameLabel: "Möbelblock (I48)" }, sg_regler: { cls: "house", nameLabel: "Visa bara när / Lever efter (N15-8)" },
  sg_lampmodell: { cls: "house", nameLabel: "Lampornas form, längd och vridning" }, sg_lamp_ljus: { cls: "house", nameLabel: "Lampornas ljus i lumen (N9 L1)" }, sg_riktvarden: { cls: "house", nameLabel: "Riktvärden för lagret Ljusnivå (N9 L5)" }, sg_dolda: { cls: "house", nameLabel: "Dolt i 3D (lampor, symboler, Zigbee-enheter)" },
  sg_las: { cls: "house", nameLabel: "Låsta lägen" }, sg_grannskap: { cls: "system", nameLabel: "Grannskap ur OpenStreetMap (hämtas igen vid behov)" }, sg_kameror: { cls: "house", nameLabel: "Kamerornas lägen och riktning" },
  sg_varme: { cls: "house", nameLabel: "Värme (värmekällor, mål, givare och justeringsloggen)" },
  sg_skarmslackare: { cls: "house", nameLabel: "Skärmsläckarens val" },
  sg_vila_vy: { cls: "house", nameLabel: "Skärmsläckarens vinkel" },   // SL-10: fn/vilotavla.js
  sg_dorrtyp: { cls: "house", nameLabel: "Dörrgivarnas plats (ytterdörr, innerdörr, fönster)" },   // AX-1: fn/dorrtyp.js
  sg_rorstyr: { cls: "house", nameLabel: "Vilka lampor rörelseautomationerna styr (härlett)" },   // AX-2a: fn/rorstyr.js
  sg_omraden: { cls: "house", nameLabel: "Rum för enheterna (utan Home Assistant)" },
  sg_system: { cls: "house", nameLabel: "System i hemmet (energi, värme …) som bekräftats i listan" },   // PR-2b (SYS-2): fn/system.js   // F2a (GU6-F4): { rum: { id: { namn } }, enheter: { enhets-id: rum-id } }
  sg_hus_lista: { cls: "installning", nameLabel: "Husen (flera hus, t.ex. sommarstuga)" }, sg_oversikt: { cls: "installning", nameLabel: "Är allt OK – vad som räknas" }, sg_hus_skarmar: { cls: "installning", nameLabel: "Funktioner och profiler per skärm" },
  sg_utkast: { cls: "installning", nameLabel: "Utkast i Planera" }, sg_monster_dolda: { cls: "installning", nameLabel: "Dolda mönster" },
  sg_redtips: { cls: "installning", nameLabel: "Tips som visats" }, sg_bildlage: { cls: "installning", nameLabel: "Bildläget" },
  sg_aterstallning: { cls: "system", nameLabel: "Återställningspunkter och papperskorg" }, sg_version: { cls: "system" }, sg_ladda_om: { cls: "system" },
  sg_zigbee_natt: { cls: "system", nameLabel: "Zigbee-nätets karta (cache)" },
  sg_unika: { cls: "system", nameLabel: "Enheternas namn i HA (entity_id → unique_id), för MQTT-läget" },   // F2a (FA-5): skrivs av tvillingimporten i MQTT-läge
};
export const LOCAL = ["sg_nat_val", "sg_ak_vy", "sg_r3_bredvid", "sg_r3_tillval", "sg_app_losen", "sg_app_val", "sg_design", "sg_vader", "sg_skelett", "sg_vaknat", "sg_tips_stangd", "sg_paminn", "sg_fraga_forst", "sg_ga", "sg_hus_kvalitet", "sg_hus_lager", "sg_hus_skarm_egna", "sg_hus_skarm_id", "sg_hus_skarm_typ",
  "sg_hus_skarm_vy", "sg_hus_skarmar_cache", "sg_hus_solbana", "sg_hus_sprak", "sg_hus_tema", "sg_hus_vaxter", "sg_hus_verktyg_oppen", "sg_koll_oppna", "sg_larm_sett", "sg_mina_vanliga",
  "sg_panel_dold", "sg_rum_senast", "sg_version_omladdad", "sg_glfel_omladdad", "sg_ljuslage", "sg_hus_id"];
export const HOUSE_KEYS = Object.keys(KEYS).filter((k) => KEYS[k].cls === "house");
// flera hus (FLERA-HUS): aktivt hus per skärm (localStorage sg_hus_id); husets nycklar får suffix __<id>, huvudhuset ("") ingen
export const isActiveHouse = () => { try { return /^[a-z0-9]{1,12}$/.test(localStorage.sg_hus_id) ? localStorage.sg_hus_id : ""; } catch (e) { return ""; } };
export const houseKey = (k, id = isActiveHouse()) => (id && HOUSE_KEYS.includes(k) ? k + "__" + id : k);

export function haSource(retrieveHass) {
  let networkP = null;   // pågående hämtning av nätverkskartan
  const h = () => {
    const x = retrieveHass();
    if (!x || !x.callWS) throw new Error("HA är inte anslutet");
    return x;
  };
  return {
    type: "ha",
    get hass() { return retrieveHass(); },
    async readOut(keyName) {
      return HL.read(h(), houseKey(keyName));
    },
    async writeTo(keyName, varde) {
      if (/^sg_demo_/.test(keyName)) throw new Error("HA-källan skriver aldrig demodata");
      await HL.write(h(), houseKey(keyName), varde);
    },
    canWriteTo() { const x = retrieveHass(); return !!(x && x.user && x.user.is_admin); },
    // Zigbee2MQTT:s nätverkskarta (fas 4c) via HA:s MQTT: prenumerera på svaret, be om kartan. Kräver admin. ~1 min.
    networkMap(base = "zigbee2mqtt", timeLimit = 180000) {
      if (networkP) return networkP;
      const x = h();
      if (!x.connection) return Promise.reject(new Error("HA är inte anslutet"));
      networkP = new Promise((done, error) => {
        let of = null, end = false;
        const tidy = (f, v) => { if (end) return; end = true; clearTimeout(t); if (of) of(); networkP = null; f(v); };
        const t = setTimeout(() => tidy(error, new Error("ingen kontakt inom tidsgränsen")), timeLimit);
        x.connection.subscribeMessage((e) => {
          try { const p = JSON.parse(e.payload); if (p.status === "ok" && p.data && p.data.value) tidy(done, p.data.value); else tidy(error, new Error(p.error || "fel svar")); }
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

// Krockvakten (U3): ALL sparning av sg_*-data går hit (kortet: k._andra). Läs om → ändra → skriv, i kö per nyckel så att två snabba
// sparningar på samma skärm inte skriver över varandra. Går läsningen inte kastas felet och inget skrivs.
// andra(värde) ändrar bara det användaren ändrade, på plats. Den kan svara { skriv: objekt } (skriv det i stället) eller { skriv: null }
// (skriv inget), eller kasta new Krock(värde) när samma sak har ändrats på en annan skärm. form(värde) tvingar formen före ändringen.
// Inget revisionsnummer i värdet: samma nycklar läses av husbygget, 2D-kartorna och äldre versioner av kortet. Jämför innehållet.
// F1: flera flikar i samma webbläsare turas om via Web Locks (väntar högst 20 s på en annan flik, sedan ett begripligt fel).
// Ändras en husnyckel sparas en återställningspunkt (sg_aterstallning) EFTER att nyckelns lås släppts, med tidsgräns, så att en
// hängande punkt aldrig stoppar själva sparningen. meta = { skarm, orsak?, samla? } – samla = [] samlar ändringarna i stället för en
// punkt per nyckel (tvillingimporten: en punkt för hela inläsningen, se sparaSamlad).
export class Collision extends Error { constructor(now) { super("ändrat på en annan skärm"); this.collision = true; this.now = now; } }
const ko = new Map();
const clone = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const READ_MS = 20000, POINT_MS = 10000;
function withRead(nameLabel, f) {
  if (typeof navigator === "undefined" || !navigator.locks) return f();
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), READ_MS);
  return navigator.locks.request(nameLabel, { signal: ac.signal }, (l) => { clearTimeout(t); return f(l); })
    .catch((e) => { clearTimeout(t); if (e && e.name === "AbortError") throw new Error("En annan flik sparar just nu. Försök igen om en stund."); throw e; });
}
const withTime = (p, ms) => Promise.race([p, new Promise((_, error) => setTimeout(() => error(new Error("tidsgräns")), ms))]);
export function readAndWrite(source, keyName, others, form = (v) => v || {}, meta = {}) {
  meta = meta || {};
  let point = null;
  const doIt = async () => {
    const v = form(await source.readOut(keyName)), before = HOUSE_KEYS.includes(keyName) ? clone(v) : undefined;
    const r = others(v), persist = form.persist || ((x) => x);   // form.lagra: lagringsformatet skiljer sig (husritningen v2)
    let out = r && typeof r === "object" && "write" in r ? r.write : v;
    if (out) out = persist(out);
    if (out) { await source.writeTo(keyName, out); if (before !== undefined) point = { keyName, before: persist(before), after: clone(out) }; }
    return out || v;
  };
  const run = async () => {
    const res = await withRead("sg-lagring:" + keyName, doIt);
    if (point && JSON.stringify(point.before) !== JSON.stringify(point.after)) {
      if (Array.isArray(meta.collect)) meta.collect.push(point);
      else try { await withTime(savePoint(source, [point], meta), POINT_MS); } catch (e) { console.warn("sg-hus-3d: återställningspunkten kunde inte sparas", e); }
    }
    return res;
  };
  const p = (ko.get(keyName) || Promise.resolve()).then(run, run); ko.set(keyName, p);
  return p;
}

// ---------- återställningspunkter och papperskorg (F1, NP-2.5a; beslut F-B1: i källan, delas mellan skärmar) ----------
// sg_aterstallning = { punkter: [{ id, t, skarm, nyckel, fore, beskr: {nya, andrade, borta, poster}, orsak?, delar? }] (nyast först, högst 20),
//                      korg: [{ id, t, skarm, nyckel, post, varde, manuell? }] (borttagna poster, 30 dagar) }.
// delar = [{ nyckel, fore, beskr }] när en punkt omfattar flera nycklar (inläst fil, återställning av en sådan punkt).
// Tak 1 MB för allt (punkter + korg): äldsta korgposterna utöver 50 bort först, sedan äldsta punkterna.
// Två skärmar kan spara samtidigt (HA har ingen version): efter skrivningen läses punkten tillbaka och skrivs om (högst 3 gånger).
export const POINT_KEY = "sg_aterstallning", MAX_POINTS = 20, POINT_ROOF = 1000000, BASKET_MS = 30 * 86400e3;
const DOC_FILE = ["sg_planritning", "sg_ytor", "sg_kameror", "sg_varme", "sg_omraden", "sg_system"];   // hela dokument: ingen papperskorg per post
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
// andringar = [{ nyckel, fore, efter }] → en punkt (flera nycklar → delar)
async function savePoint(source, changes, meta) {
  const t = Date.now(), display = String(meta.display || "okänd skärm").slice(0, 40), id = newItemId();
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
      if (a.keyName === "sg_nat_pos" && Array.isArray(a.before._manual)) { const m = a.before._manual.find((y) => y && y.id === k); if (m) x.manual = m; }   // egna nätverksobjekt: namnet följer med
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
      if (JSON.stringify(v).length > POINT_ROOF) { v.points[0].before = null; delete v.points[0].parts; }   // för stor: säger vad som hände men går inte att återställa
    }, normPoints);
    const now = await readPoints(source);   // en annan skärm kan ha skrivit samtidigt (HA: senaste skrivning vinner)
    if (now.points.some((x) => x.id === id)) return;
  }
  throw new Error("återställningspunkten skrevs över av en annan skärm");
}
export async function saveCollected(source, collect, meta = {}) {
  if (collect.length) try { await withTime(savePoint(source, collect, meta), POINT_MS); } catch (e) { console.warn("sg-hus-3d: återställningspunkten kunde inte sparas", e); }
}
export async function readPoints(source) { return normPoints(await source.readOut(POINT_KEY)); }
// tillbaka till läget före punkten – blir själv en punkt, så att den går att ångra
export async function restorePoint(source, point, meta = {}) {
  if (!point || point.before === null || point.before === undefined) throw new Error("Punkten är för stor för att kunna återställas.");
  const parts = point.parts || [{ keyName: point.keyName, before: point.before }], collect = [], m = Object.assign({}, meta, { reason: "återställning", collect });
  for (const d of parts) await readAndWrite(source, d.keyName, () => ({ write: clone(d.before) || {} }), undefined, m);
  await saveCollected(source, collect, Object.assign({}, meta, { reason: "återställning" }));
}
export async function restoreBasket(source, entryId, meta = {}) {
  const x = (await readPoints(source)).basket.find((k) => k.id === entryId);
  if (!x) throw new Error("Finns inte längre i papperskorgen.");
  await readAndWrite(source, x.keyName, (d) => {
    if (Object.prototype.hasOwnProperty.call(d, x.entry)) throw new Error("Den finns redan igen (skapad på nytt efter borttagningen). Inget har ändrats.");
    d[x.entry] = clone(x.varde);
    if (x.manual && x.keyName === "sg_nat_pos") { d._manual = Array.isArray(d._manual) ? d._manual : []; if (!d._manual.some((y) => y && y.id === x.entry)) d._manual.push(clone(x.manual)); }
  }, undefined, Object.assign({}, meta, { reason: "papperskorgen" }));
  await readAndWrite(source, POINT_KEY, (d) => { d.basket = d.basket.filter((k) => k.id !== entryId && !(k.keyName === x.keyName && k.entry === x.entry)); }, normPoints);
}

// ---------- Lokal lagring (F1, FA-2): IndexedDB i den här webbläsaren, version per post (GU6-F1/F2) ----------
// För wannappen utan HA (F3) och kortet med konfig `lagring: lokal`. Samma gränssnitt som källornas lagring (lasa/skriva/folj/kanSkriva)
// plus version(nyckel) → { post: heltal } och nycklar(). Posten i databasen = { varde, ver: { id: n }, av: { id: skärm } }; ver räknas
// upp per post som ändras (inte väggklocka). Andra flikar i samma webbläsare får besked via BroadcastChannel.
export function localStore(nameLabel = "sg-hus", display = "") {
  let dbP = null;
  const sk = () => String(typeof display === "function" ? display() : display);   // skärmens namn kan ändras efter start
  const db = () => (dbP ||= new Promise((ok, error) => {
    const r = indexedDB.open(nameLabel, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("lagring");
    r.onsuccess = () => ok(r.result); r.onerror = () => error(r.error || new Error("Lokal lagring gick inte att öppna"));
  }));
  const read = async (keyName) => { const d = await db(); return new Promise((ok, error) => { const r = d.transaction("lagring").objectStore("lagring").get(keyName); r.onsuccess = () => ok(r.result || null); r.onerror = () => error(r.error); }); };
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("sg-lagring:" + nameLabel) : null;
  const follower = new Map();
  const notify = (keyName, v) => { for (const cb of follower.get(keyName) || []) setTimeout(() => cb(clone(v)), 0); };
  if (channel) channel.onmessage = (e) => { const key = e.data?.nyckel ?? e.data?.keyName; if (key) notify(key, e.data.varde); };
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
          if (!isMap(varde) || !isMap(g.varde)) { ver[""] = (ver[""] || 0) + 1; of[""] = sk(); }   // hela dokumentet
          s.put({ varde: clone(varde), ver, av: of }, keyName);
        };
        t.oncomplete = () => ok(); t.onerror = t.onabort = () => error(t.error || new Error("Lokal lagring nekade (full?)"));
      });
      notify(keyName, varde); if (channel) channel.postMessage({ nyckel: keyName, keyName, varde: clone(varde) });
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
// FA-1: en tillståndskälla med en annan lagring (demo- eller MQTT-tillstånd + Lokal lagring). Kortet ser fortfarande en källa.
export function withStorage(source, storage) {
  const out = Object.create(source);   // allt annat (hass, natkarta, typ …) ärvs från källan
  return Object.assign(out, { storage, readOut: (n) => storage.readOut(n), writeTo: (n, v) => storage.writeTo(n, v), follow: (n, cb) => storage.follow(n, cb), canWriteTo: () => storage.canWriteTo() });
}
