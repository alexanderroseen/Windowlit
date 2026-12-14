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
export const NYCKLAR = {
  sg_namn: { klass: "hus", namn: "Egna namn" }, sg_enheter_koppling: { klass: "hus", namn: "Sensorer på föremål" },
  sg_enheter_pos: { klass: "hus", namn: "Symbolernas lägen" }, sg_lampor_pos: { klass: "hus", namn: "Lampor" },
  sg_utelampor_pos: { klass: "hus", namn: "Slingor och listor utomhus" }, sg_zigbee_pos: { klass: "hus", namn: "Zigbee-enheter" },
  sg_vaxt_pos: { klass: "hus", namn: "Växternas lägen" }, sg_buss: { klass: "hus", namn: "Bussens väg och hållplats" }, sg_vrid: { klass: "hus", namn: "Vinklar för växter, Zigbee och nät" }, sg_klipp_bort: { klass: "hus", namn: "Borttagna undantag i klippkartan" }, sg_nat_pos: { klass: "hus", namn: "Nätverksenheternas lägen" },
  sg_ytor: { klass: "hus", namn: "Egna ytor (bilderna i HA:s mediamapp följer inte med)" }, sg_planritning: { klass: "hus", namn: "Ritat hus (planritningen)" },
  sg_foremal: { klass: "hus", namn: "Föremål som lagts till, bytts ut eller dolts" }, sg_katalog: { klass: "hus", namn: "Egna föremål i katalogen" }, sg_mobelblock: { klass: "hus", namn: "Möbelblock (I48)" }, sg_regler: { klass: "hus", namn: "Visa bara när / Lever efter (N15-8)" },
  sg_lampmodell: { klass: "hus", namn: "Lampornas form, längd och vridning" }, sg_lamp_ljus: { klass: "hus", namn: "Lampornas ljus i lumen (N9 L1)" }, sg_riktvarden: { klass: "hus", namn: "Riktvärden för lagret Ljusnivå (N9 L5)" }, sg_dolda: { klass: "hus", namn: "Dolt i 3D (lampor, symboler, Zigbee-enheter)" },
  sg_las: { klass: "hus", namn: "Låsta lägen" }, sg_kameror: { klass: "hus", namn: "Kamerornas lägen och riktning" },
  sg_varme: { klass: "hus", namn: "Värme (värmekällor, mål, givare och justeringsloggen)" },
  sg_vila_vy: { klass: "hus", namn: "Skärmsläckarens vinkel" },   // SL-10: fn/vilotavla.js
  sg_dorrtyp: { klass: "hus", namn: "Dörrgivarnas plats (ytterdörr, innerdörr, fönster)" },   // AX-1: fn/dorrtyp.js
  sg_rorstyr: { klass: "hus", namn: "Vilka lampor rörelseautomationerna styr (härlett)" },   // AX-2a: fn/rorstyr.js
  sg_omraden: { klass: "hus", namn: "Rum för enheterna (utan Home Assistant)" },
  sg_system: { klass: "hus", namn: "System i hemmet (energi, värme …) som bekräftats i listan" },   // PR-2b (SYS-2): fn/system.js   // F2a (GU6-F4): { rum: { id: { namn } }, enheter: { enhets-id: rum-id } }
  sg_oversikt: { klass: "installning", namn: "Är allt OK – vad som räknas" }, sg_hus_skarmar: { klass: "installning", namn: "Funktioner och profiler per skärm" },
  sg_utkast: { klass: "installning", namn: "Utkast i Planera" }, sg_monster_dolda: { klass: "installning", namn: "Dolda mönster" },
  sg_redtips: { klass: "installning", namn: "Tips som visats" }, sg_bildlage: { klass: "installning", namn: "Bildläget" },
  sg_aterstallning: { klass: "system", namn: "Återställningspunkter och papperskorg" }, sg_version: { klass: "system" }, sg_ladda_om: { klass: "system" },
  sg_zigbee_natt: { klass: "system", namn: "Zigbee-nätets karta (cache)" },
  sg_unika: { klass: "system", namn: "Enheternas namn i HA (entity_id → unique_id), för MQTT-läget" },   // F2a (FA-5): skrivs av tvillingimporten i MQTT-läge
};
export const LOKALA = ["sg_nat_val", "sg_ak_vy", "sg_r3_bredvid", "sg_r3_tillval", "sg_app_losen", "sg_app_val", "sg_design", "sg_vader", "sg_skelett", "sg_vaknat", "sg_tips_stangd", "sg_paminn", "sg_fraga_forst", "sg_ga", "sg_hus_kvalitet", "sg_hus_lager", "sg_hus_skarm_egna", "sg_hus_skarm_id", "sg_hus_skarm_typ",
  "sg_hus_skarm_vy", "sg_hus_skarmar_cache", "sg_hus_solbana", "sg_hus_tema", "sg_hus_vaxter", "sg_hus_verktyg_oppen", "sg_larm_sett", "sg_mina_vanliga",
  "sg_panel_dold", "sg_rum_senast", "sg_version_omladdad"];
export const HUS_NYCKLAR = Object.keys(NYCKLAR).filter((k) => NYCKLAR[k].klass === "hus");

export function haKalla(hamtaHass) {
  let natP = null;   // pågående hämtning av nätverkskartan
  const h = () => {
    const x = hamtaHass();
    if (!x || !x.callWS) throw new Error("HA är inte anslutet");
    return x;
  };
  return {
    typ: "ha",
    get hass() { return hamtaHass(); },
    async lasa(nyckel) {
      return HL.las(h(), nyckel);
    },
    async skriva(nyckel, varde) {
      if (/^sg_demo_/.test(nyckel)) throw new Error("HA-källan skriver aldrig demodata");
      await HL.skriv(h(), nyckel, varde);
    },
    kanSkriva() { const x = hamtaHass(); return !!(x && x.user && x.user.is_admin); },
    // Zigbee2MQTT:s nätverkskarta (fas 4c) via HA:s MQTT: prenumerera på svaret, be om kartan. Kräver admin. ~1 min.
    natkarta(bas = "zigbee2mqtt", tidsgrans = 180000) {
      if (natP) return natP;
      const x = h();
      if (!x.connection) return Promise.reject(new Error("HA är inte anslutet"));
      natP = new Promise((klar, fel) => {
        let av = null, slut = false;
        const stad = (f, v) => { if (slut) return; slut = true; clearTimeout(t); if (av) av(); natP = null; f(v); };
        const t = setTimeout(() => stad(fel, new Error("ingen kontakt inom tidsgränsen")), tidsgrans);
        x.connection.subscribeMessage((e) => {
          try { const p = JSON.parse(e.payload); if (p.status === "ok" && p.data && p.data.value) stad(klar, p.data.value); else stad(fel, new Error(p.error || "fel svar")); }
          catch (err) { stad(fel, err); }
        }, { type: "mqtt/subscribe", topic: bas + "/bridge/response/networkmap" })
          .then((u) => { if (slut) u(); else av = u; return x.callService("mqtt", "publish", { topic: bas + "/bridge/request/networkmap", payload: JSON.stringify({ type: "raw", routes: false }) }); })
          .catch((err) => stad(fel, err));
      });
      return natP;
    },
    folj(nyckel, cb) {
      const x = hamtaHass();
      return x && x.connection ? HL.folj(x, nyckel, cb) : () => {};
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
export class Krock extends Error { constructor(nu) { super("ändrat på en annan skärm"); this.krock = true; this.nu = nu; } }
const ko = new Map();
const klon = (v) => (v === undefined || v === null ? null : JSON.parse(JSON.stringify(v)));
const LAS_MS = 20000, PUNKT_MS = 10000;
function medLas(namn, f) {
  if (typeof navigator === "undefined" || !navigator.locks) return f();
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), LAS_MS);
  return navigator.locks.request(namn, { signal: ac.signal }, (l) => { clearTimeout(t); return f(l); })
    .catch((e) => { clearTimeout(t); if (e && e.name === "AbortError") throw new Error("En annan flik sparar just nu. Försök igen om en stund."); throw e; });
}
const medTid = (p, ms) => Promise.race([p, new Promise((_, fel) => setTimeout(() => fel(new Error("tidsgräns")), ms))]);
export function lasOchSkriv(kalla, nyckel, andra, form = (v) => v || {}, meta = {}) {
  meta = meta || {};
  let punkt = null;
  const gor = async () => {
    const v = form(await kalla.lasa(nyckel)), fore = HUS_NYCKLAR.includes(nyckel) ? klon(v) : undefined;
    const r = andra(v), ut = r && typeof r === "object" && "skriv" in r ? r.skriv : v;
    if (ut) { await kalla.skriva(nyckel, ut); if (fore !== undefined) punkt = { nyckel, fore, efter: klon(ut) }; }
    return ut || v;
  };
  const kor = async () => {
    const res = await medLas("sg-lagring:" + nyckel, gor);
    if (punkt && JSON.stringify(punkt.fore) !== JSON.stringify(punkt.efter)) {
      if (Array.isArray(meta.samla)) meta.samla.push(punkt);
      else try { await medTid(sparaPunkt(kalla, [punkt], meta), PUNKT_MS); } catch (e) { console.warn("sg-hus-3d: återställningspunkten kunde inte sparas", e); }
    }
    return res;
  };
  const p = (ko.get(nyckel) || Promise.resolve()).then(kor, kor); ko.set(nyckel, p);
  return p;
}

// ---------- återställningspunkter och papperskorg (F1, NP-2.5a; beslut F-B1: i källan, delas mellan skärmar) ----------
// sg_aterstallning = { punkter: [{ id, t, skarm, nyckel, fore, beskr: {nya, andrade, borta, poster}, orsak?, delar? }] (nyast först, högst 20),
//                      korg: [{ id, t, skarm, nyckel, post, varde, manuell? }] (borttagna poster, 30 dagar) }.
// delar = [{ nyckel, fore, beskr }] när en punkt omfattar flera nycklar (inläst fil, återställning av en sådan punkt).
// Tak 1 MB för allt (punkter + korg): äldsta korgposterna utöver 50 bort först, sedan äldsta punkterna.
// Två skärmar kan spara samtidigt (HA har ingen version): efter skrivningen läses punkten tillbaka och skrivs om (högst 3 gånger).
export const PUNKT_NYCKEL = "sg_aterstallning", MAX_PUNKTER = 20, PUNKT_TAK = 1000000, KORG_MS = 30 * 86400e3;
const DOKUMENT = ["sg_planritning", "sg_ytor", "sg_kameror", "sg_varme", "sg_omraden", "sg_system"];   // hela dokument: ingen papperskorg per post
const arKarta = (v) => v && typeof v === "object" && !Array.isArray(v);
export function skillnad(fore, efter) {
  const a = arKarta(fore) ? fore : {}, b = arKarta(efter) ? efter : {}, ut = { nya: [], andrade: [], borta: [] };
  for (const k of Object.keys(b)) if (!(k in a)) ut.nya.push(k); else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) ut.andrade.push(k);
  for (const k of Object.keys(a)) if (!(k in b)) ut.borta.push(k);
  return ut;
}
export function normPunkter(v) {
  const ut = { punkter: [], korg: [] }, nu = Date.now();
  if (!arKarta(v)) return ut;
  if (Array.isArray(v.punkter)) ut.punkter = v.punkter.filter((p) => p && typeof p.id === "string" && Number.isFinite(p.t) && HUS_NYCKLAR.includes(p.nyckel)
    && (!p.delar || (Array.isArray(p.delar) && p.delar.every((d) => d && HUS_NYCKLAR.includes(d.nyckel))))).slice(0, MAX_PUNKTER);
  if (Array.isArray(v.korg)) ut.korg = v.korg.filter((x) => x && typeof x.id === "string" && Number.isFinite(x.t) && nu - x.t < KORG_MS && HUS_NYCKLAR.includes(x.nyckel) && typeof x.post === "string");
  return ut;
}
const nyttId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const beskriv = (d) => ({ nya: d.nya.length, andrade: d.andrade.length, borta: d.borta.length, poster: [...d.andrade, ...d.nya, ...d.borta].filter((k) => !k.startsWith("_")).slice(0, 8) });
// andringar = [{ nyckel, fore, efter }] → en punkt (flera nycklar → delar)
async function sparaPunkt(kalla, andringar, meta) {
  const t = Date.now(), skarm = String(meta.skarm || "okänd skärm").slice(0, 40), id = nyttId();
  const p = { id, t, skarm, nyckel: andringar[0].nyckel };
  if (andringar.length === 1) { p.fore = andringar[0].fore; p.beskr = beskriv(skillnad(andringar[0].fore, andringar[0].efter)); }
  else { p.delar = andringar.map((a) => ({ nyckel: a.nyckel, fore: a.fore, beskr: beskriv(skillnad(a.fore, a.efter)) })); p.fore = true; p.beskr = { nya: 0, andrade: 0, borta: 0, poster: [] }; }
  if (meta.orsak) p.orsak = String(meta.orsak).slice(0, 40);
  const korg = [];
  for (const a of andringar) {
    if (DOKUMENT.includes(a.nyckel) || !arKarta(a.fore)) continue;
    for (const k of skillnad(a.fore, a.efter).borta) {
      if (k.startsWith("_")) continue;
      const x = { id: nyttId(), t, skarm, nyckel: a.nyckel, post: k, varde: a.fore[k] };
      if (a.nyckel === "sg_nat_pos" && Array.isArray(a.fore._manuell)) { const m = a.fore._manuell.find((y) => y && y.id === k); if (m) x.manuell = m; }   // egna nätverksobjekt: namnet följer med
      korg.push(x);
    }
  }
  for (let forsok = 0; forsok < 3; forsok++) {
    await lasOchSkriv(kalla, PUNKT_NYCKEL, (v) => {
      if (v.punkter.some((x) => x.id === id)) return { skriv: null };
      v.punkter.unshift(klon(p)); v.punkter = v.punkter.slice(0, MAX_PUNKTER);
      v.korg = [...korg.filter((x) => !v.korg.some((y) => y.id === x.id)), ...v.korg].slice(0, 200);
      while (JSON.stringify(v).length > PUNKT_TAK && v.korg.length > 50) v.korg.pop();
      while (JSON.stringify(v).length > PUNKT_TAK && v.punkter.length > 1) v.punkter.pop();
      if (JSON.stringify(v).length > PUNKT_TAK) { v.punkter[0].fore = null; delete v.punkter[0].delar; }   // för stor: säger vad som hände men går inte att återställa
    }, normPunkter);
    const nu = await lasPunkter(kalla);   // en annan skärm kan ha skrivit samtidigt (HA: senaste skrivning vinner)
    if (nu.punkter.some((x) => x.id === id)) return;
  }
  throw new Error("återställningspunkten skrevs över av en annan skärm");
}
export async function sparaSamlad(kalla, samla, meta = {}) {
  if (samla.length) try { await medTid(sparaPunkt(kalla, samla, meta), PUNKT_MS); } catch (e) { console.warn("sg-hus-3d: återställningspunkten kunde inte sparas", e); }
}
export async function lasPunkter(kalla) { return normPunkter(await kalla.lasa(PUNKT_NYCKEL)); }
// tillbaka till läget före punkten – blir själv en punkt, så att den går att ångra
export async function aterstallPunkt(kalla, punkt, meta = {}) {
  if (!punkt || punkt.fore === null || punkt.fore === undefined) throw new Error("Punkten är för stor för att kunna återställas.");
  const delar = punkt.delar || [{ nyckel: punkt.nyckel, fore: punkt.fore }], samla = [], m = Object.assign({}, meta, { orsak: "återställning", samla });
  for (const d of delar) await lasOchSkriv(kalla, d.nyckel, () => ({ skriv: klon(d.fore) || {} }), undefined, m);
  await sparaSamlad(kalla, samla, Object.assign({}, meta, { orsak: "återställning" }));
}
export async function aterstallKorg(kalla, postId, meta = {}) {
  const x = (await lasPunkter(kalla)).korg.find((k) => k.id === postId);
  if (!x) throw new Error("Finns inte längre i papperskorgen.");
  await lasOchSkriv(kalla, x.nyckel, (d) => {
    if (Object.prototype.hasOwnProperty.call(d, x.post)) throw new Error("Den finns redan igen (skapad på nytt efter borttagningen). Inget har ändrats.");
    d[x.post] = klon(x.varde);
    if (x.manuell && x.nyckel === "sg_nat_pos") { d._manuell = Array.isArray(d._manuell) ? d._manuell : []; if (!d._manuell.some((y) => y && y.id === x.post)) d._manuell.push(klon(x.manuell)); }
  }, undefined, Object.assign({}, meta, { orsak: "papperskorgen" }));
  await lasOchSkriv(kalla, PUNKT_NYCKEL, (d) => { d.korg = d.korg.filter((k) => k.id !== postId && !(k.nyckel === x.nyckel && k.post === x.post)); }, normPunkter);
}

// ---------- Lokal lagring (F1, FA-2): IndexedDB i den här webbläsaren, version per post (GU6-F1/F2) ----------
// För wannappen utan HA (F3) och kortet med konfig `lagring: lokal`. Samma gränssnitt som källornas lagring (lasa/skriva/folj/kanSkriva)
// plus version(nyckel) → { post: heltal } och nycklar(). Posten i databasen = { varde, ver: { id: n }, av: { id: skärm } }; ver räknas
// upp per post som ändras (inte väggklocka). Andra flikar i samma webbläsare får besked via BroadcastChannel.
export function lokalLagring(namn = "sg-hus", skarm = "") {
  let dbP = null;
  const sk = () => String(typeof skarm === "function" ? skarm() : skarm);   // skärmens namn kan ändras efter start
  const db = () => (dbP ||= new Promise((ok, fel) => {
    const r = indexedDB.open(namn, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("lagring");
    r.onsuccess = () => ok(r.result); r.onerror = () => fel(r.error || new Error("Lokal lagring gick inte att öppna"));
  }));
  const las = async (nyckel) => { const d = await db(); return new Promise((ok, fel) => { const r = d.transaction("lagring").objectStore("lagring").get(nyckel); r.onsuccess = () => ok(r.result || null); r.onerror = () => fel(r.error); }); };
  const kanal = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("sg-lagring:" + namn) : null;
  const foljare = new Map();
  const meddela = (nyckel, v) => { for (const cb of foljare.get(nyckel) || []) setTimeout(() => cb(klon(v)), 0); };
  if (kanal) kanal.onmessage = (e) => { if (e.data && e.data.nyckel) meddela(e.data.nyckel, e.data.varde); };
  const L = {
    typ: "lokal",
    async lasa(nyckel) { const p = await las(nyckel); return p ? klon(p.varde) : null; },
    async skriva(nyckel, varde) {
      const d = await db();
      await new Promise((ok, fel) => {
        const t = d.transaction("lagring", "readwrite"), s = t.objectStore("lagring"), r = s.get(nyckel);
        r.onsuccess = () => {
          const g = r.result || { varde: null, ver: {}, av: {} }, ver = Object.assign({}, g.ver), av = Object.assign({}, g.av);
          const df = skillnad(g.varde, varde);
          for (const k of [...df.nya, ...df.andrade, ...df.borta]) { ver[k] = (ver[k] || 0) + 1; av[k] = sk(); }
          if (!arKarta(varde) || !arKarta(g.varde)) { ver[""] = (ver[""] || 0) + 1; av[""] = sk(); }   // hela dokumentet
          s.put({ varde: klon(varde), ver, av }, nyckel);
        };
        t.oncomplete = () => ok(); t.onerror = t.onabort = () => fel(t.error || new Error("Lokal lagring nekade (full?)"));
      });
      meddela(nyckel, varde); if (kanal) kanal.postMessage({ nyckel, varde: klon(varde) });
    },
    async version(nyckel) { const p = await las(nyckel); return p ? Object.assign({}, p.ver) : {}; },
    async nycklar() { const d = await db(); return new Promise((ok, fel) => { const r = d.transaction("lagring").objectStore("lagring").getAllKeys(); r.onsuccess = () => ok(r.result || []); r.onerror = () => fel(r.error); }); },
    kanSkriva: () => true,
    folj(nyckel, cb) {
      if (!foljare.has(nyckel)) foljare.set(nyckel, new Set());
      foljare.get(nyckel).add(cb); L.lasa(nyckel).then(cb, () => {});
      return () => { const s = foljare.get(nyckel); if (s) s.delete(cb); };
    },
  };
  return L;
}
// FA-1: en tillståndskälla med en annan lagring (demo- eller MQTT-tillstånd + Lokal lagring). Kortet ser fortfarande en källa.
export function medLagring(kalla, lagring) {
  const ut = Object.create(kalla);   // allt annat (hass, natkarta, typ …) ärvs från källan
  return Object.assign(ut, { lagring, lasa: (n) => lagring.lasa(n), skriva: (n, v) => lagring.skriva(n, v), folj: (n, cb) => lagring.folj(n, cb), kanSkriva: () => lagring.kanSkriva() });
}
