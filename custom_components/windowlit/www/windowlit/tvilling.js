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
const KALLA = import(new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href);
const { HUS_NYCKLAR, NYCKLAR, lasOchSkriv } = await KALLA;

export const FORMAT = "sg-twin", VERSION = 3, MAX_BYTE = 5 * 1024 * 1024;
const DELNAMN = Object.fromEntries(HUS_NYCKLAR.map((k) => [k, NYCKLAR[k].namn]));   // F1: namnen står i datakalla.js
const EJ_MED = {
  sg_vaxter: "Växtregistret (namn, sorter, skötsel) – ägs av växtlistan och trädgårdskartan. Växternas lägen finns i lagring.sg_vaxt_pos.",
  sg_hus_skarmar: "Funktionsvalen per skärm – hör till skärmarna, inte huset.",
  installningar: "Hushållets och skärmarnas val (Är allt OK, funktioner och profiler per skärm, utkast i Planera) – ligger kvar i källan.",
  tillstand: "Live-tillstånd (tänd/släckt, temperaturer, låst/olåst) och styrning – kräver en datakälla (HA).",
  geometri: "Själva 3D-modellen – finns i .glb-filen (hus.glb).",
};
const r2 = (v) => Math.round(v * 100) / 100;
const { giltigPos } = await import(new URL("./fn/placering.js" + new URL(import.meta.url).search, import.meta.url).href);
const { giltigSlinga } = await import(new URL("./fn/slingform.js" + new URL(import.meta.url).search, import.meta.url).href);
const { giltigForemal, giltigKatalogpost } = await import(new URL("./fn/byggsats.js" + new URL(import.meta.url).search, import.meta.url).href);   // #27
const { giltigtNr } = await import(new URL("./fn/lampbygge.js" + new URL(import.meta.url).search, import.meta.url).href);   // LM-4
const { giltigtLas } = await import(new URL("./fn/las.js" + new URL(import.meta.url).search, import.meta.url).href);   // R4a
const { giltigtBlock } = await import(new URL("./fn/mobelblock.js" + new URL(import.meta.url).search, import.meta.url).href);   // I48
const { giltigRegel } = await import(new URL("./fn/regelfalt.js" + new URL(import.meta.url).search, import.meta.url).href);   // N15-8
const { giltigDold } = await import(new URL("./fn/dolda.js" + new URL(import.meta.url).search, import.meta.url).href);   // UX punkt 7
// hela dokument (inte en post per id): läses in som en enhet, tvättas med modulens egen normalisering och ersätter det som finns
const { normPlan } = await import(new URL("./fn/planbygge.js" + new URL(import.meta.url).search, import.meta.url).href);
const { norm: normYtor } = await import(new URL("./fn/ytor.js" + new URL(import.meta.url).search, import.meta.url).href);
const { normal: normKameror } = await import(new URL("./fn/kamdata.js" + new URL(import.meta.url).search, import.meta.url).href);   // F1
const { normal: normVarme } = await import(new URL("./fn/varme.js" + new URL(import.meta.url).search, import.meta.url).href);   // F1
// F2a (GU6-F4): rum för enheterna utan HA – { rum: { id: { namn } }, enheter: { enhets-id: rum-id } }, okända rum bort
function normOmraden(v) {
  const ut = { rum: {}, enheter: {} }, rum = v && typeof v.rum === "object" && v.rum ? v.rum : {}, enh = v && typeof v.enheter === "object" && v.enheter ? v.enheter : {};
  for (const [id, r] of Object.entries(rum).slice(0, 200)) if (/^[a-z0-9_]{1,60}$/.test(id) && r && typeof r.namn === "string" && r.namn.trim()) ut.rum[id] = { namn: r.namn.trim().slice(0, 60) };
  for (const [id, r] of Object.entries(enh).slice(0, 2000)) if (/^[\w.:-]{1,120}$/.test(id) && typeof r === "string" && ut.rum[r]) ut.enheter[id] = r;
  return ut;
}
const { normSystem } = await import(new URL("./fn/system.js" + new URL(import.meta.url).search, import.meta.url).href);   // PR-2b
const DOK = { sg_planritning: normPlan, sg_ytor: normYtor, sg_kameror: normKameror, sg_varme: normVarme, sg_omraden: normOmraden, sg_system: normSystem };
const ENT_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const tal = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
const par = (v, min, max) => Array.isArray(v) && v.length === 2 && tal(v[0], min, max) && tal(v[1], min, max);
const datum = () => new Date().toISOString().slice(0, 10);
const tidstampel = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return `${datum()}-${p(d.getHours())}${p(d.getMinutes())}`; };

// ---------- export ----------
// F1 (FA-5): entity_id → unique_id för entiteterna som lagringen nämner. Kräver entitetsregistret (admin i HA); saknas det blir fältet tomt.
async function unika(kort, lagring) {
  const ids = new Set();
  for (const k of ["sg_enheter_koppling", "sg_enheter_pos", "sg_lampor_pos", "sg_utelampor_pos", "sg_lampmodell"]) for (const id of Object.keys(lagring[k] || {})) if (ENT_RE.test(id)) ids.add(id);
  for (const id of Object.keys(lagring.sg_dolda || {})) { const e = id.split(":").slice(1).join(":"); if (ENT_RE.test(e)) ids.add(e); }
  if (!ids.size) return {};
  try {
    const h = kort._hass, reg = h && h.mqtt ? Object.values(h.entities || {}) : h && h.callWS ? await h.callWS({ type: "config/entity_registry/list" }) : null, ut = {};   // F2a: MQTT-källan har unique_id i sin vy
    for (const e of Array.isArray(reg) ? reg : []) if (e && ids.has(e.entity_id) && typeof e.unique_id === "string") ut[e.entity_id] = { unique_id: e.unique_id.slice(0, 200), platform: String(e.platform || "").slice(0, 40) };
    return ut;
  } catch (e) { return {}; }
}
// fjärrvärmecentralens inomhusgivare (Fas 3b): var den sitter är en del av huset – med som beskrivning (läses inte vid import)
async function givare(kort) {
  let v = null; try { v = await kort._lasa("sg_varme"); } catch (e) {}
  const std = ((kort._data.omgivning || {}).varme || {}).givare || [];
  const l = v && Array.isArray(v.givare) && v.givare.length ? v.givare : std;
  return l.filter((g) => g && Array.isArray(g.lage) && g.lage.length === 2 && g.lage.every(Number.isFinite)).map((g) => ({ namn: g.namn || "Givaren", rum: g.rum || null, lage: [r2(g.lage[0]), 1.6, r2(g.lage[1])] }));
}

export async function lasLagring(kort) {
  const ut = {}, fel = [];
  for (const k of HUS_NYCKLAR) {
    try { const v = await kort._lasa(k); ut[k] = v && typeof v === "object" ? v : {}; } catch (e) { fel.push(DELNAMN[k]); }
  }
  if (fel.length === HUS_NYCKLAR.length) throw new Error("källan (HA) svarar inte");
  if (fel.length) throw new Error("kunde inte läsa " + fel.map((n) => (/^Zigbee/.test(n) ? n : n.toLowerCase())).join(", "));
  return ut;
}

export async function bygg(kort) {
  const d = kort._data, H = kort._tvillingHjalp(), lagring = await lasLagring(kort);
  const namn = lagring.sg_namn || {};
  kort._entKopp = lagring.sg_enheter_koppling || {};
  kort._scen.updateMatrixWorld(true);
  const box = (b) => ({ min: [r2(b.min.x), r2(b.min.y), r2(b.min.z)], max: [r2(b.max.x), r2(b.max.y), r2(b.max.z)] });
  const grupp = {};
  for (const g of d.rumgrupper || []) for (const r of g.rum) grupp[r] = g.id;
  const rum = (d.rum || []).map((r) => ({ id: r.id, namn: r.namn, grupp: grupp[r.id] || null, box: r.box }));
  const foremal = [];
  for (const n of [...new Set([...Object.keys(kort._meshPerNamn), ...kort._objBox().keys()])].sort()) {
    if (!kort._arForemal(n)) continue;
    const b = kort._foremalBox(n); if (!b) continue;
    const f = { id: n, namn: H.foremalStd(n), box: box(b) };
    if (namn["foremal:" + n]) f.eget_namn = namn["foremal:" + n];
    foremal.push(f);
  }
  const trad = (d.trad || []).map((t) => {
    const samma = d.trad.filter((x) => x.namn === t.namn), nyckel = "trad:" + t.namn + (samma.length > 1 ? "#" + (samma.indexOf(t) + 1) : "");
    const ut = { id: "trad_" + t.n, namn: t.namn, typ: t.typ, hojd: t.hojd, lage: [r2(t.x), r2(t.z)] };
    if (namn[nyckel]) ut.eget_namn = namn[nyckel];
    return ut;
  });
  const entiteter = [], h = kort._hass;
  if (h && h.states) {
    const st = h.states, fn = (id) => (st[id] && st[id].attributes && st[id].attributes.friendly_name) || id;
    kort._lampInit();
    const lp = Object.assign({}, lagring.sg_lampor_pos, lagring.sg_utelampor_pos);
    for (const [ent, L] of kort._lampM || []) {
      const p = L.meshes[0] ? L.meshes[0].position : { x: 0, z: 0 };
      entiteter.push({ entity_id: ent, namn: kort._namn(ent), kategori: "lampor", lage: [r2(L.c0.x + p.x), r2(L.c0.y), r2(L.c0.z + p.z)], plats: lp[ent] ? "utsatt" : "modell" });
    }
    for (const [ent, L] of kort._lampFm || []) entiteter.push({ entity_id: ent, namn: kort._namn(ent), kategori: "lampor", lage: [r2(L.c0.x), r2(L.c0.y), r2(L.c0.z)], plats: "foremal", foremal: L.namn });   // LM-4
    if (d.zigbee) {
      const lista = kort._entUrval(), Z = d.zigbee, auto = kort._zbAuto(lista.map((x) => ({ id: x.id, area: x.area })));
      const ank = kort._entAnkare(), pos = lagring.sg_enheter_pos || {}, g0 = (d.mark && d.mark.niva) || 0, ute = new Set(Z.ute || []);
      let rad = 0;
      for (const x of lista) {
        const a = ank[x.id], hj = H.ENT_HOJD[x.kat] || 1;
        let lage, plats;
        if (a) { lage = [a.x, a.y, a.z]; plats = kort._entKopp[x.id] === a.obj ? "knuten" : "foremal"; }
        else if (auto[x.id]) { const m = kort._zbTillM(auto[x.id]); lage = [m[0], (ute.has(x.area) ? g0 : 0) + hj, m[1]]; plats = "omrade"; }
        else { lage = [1 + rad * 0.65, g0 + hj, 12.2]; rad++; plats = "rad"; }
        const p = pos[x.id];
        if (plats !== "knuten" && Array.isArray(p) && par(p.slice(0, 2), -1000, 1000)) { lage = [p[0], plats === "rad" || plats === "omrade" ? (kort._iRum(p[0], p[1]) ? 0 : g0) + hj : lage[1], p[1]]; plats = "utsatt"; }
        const m = kort._entMesh && kort._entMesh.get(x.id), u = m && m.userData;   // #26 steg 2: symbolens riktiga läge (vägg, tak, öppning …)
        if (u && u.p && plats === "utsatt") lage = [m.position.x, m.position.y, m.position.z];
        const e = { entity_id: x.id, namn: x.namn, kategori: x.kat, lage: lage.map(r2), plats };
        if (u && u.p && plats === "utsatt") { e.placering = { lage: u.p.lage }; if (u.p.pa) e.placering.pa = u.p.pa; if (Number.isFinite(u.p.rikt)) e.placering.rikt = Math.round(u.p.rikt); }
        if (a) e.foremal = a.obj;
        if (x.area) e.omrade = (h.areas && h.areas[x.area] && h.areas[x.area].name) || x.area;
        entiteter.push(e);
      }
    }
  }
  return {
    format: FORMAT, version: VERSION, skapad: new Date().toISOString(), kalla: kort._kallaObj ? kort._kallaObj.typ : "ha", sparad_i: kort._config && kort._config.lagring === "lokal" ? "lokal" : "kallan",   // F1-G6: kalla = varifrån enheterna kommer, sparad_i = var lägena låg
    om: "Husets digitala tvilling (sg-hus-3d). 'lagring' är sanningen och det enda som läses vid import (slås ihop per nyckel). "
      + "'rum', 'foremal', 'trad' och 'entiteter' är härledda ur modellen och datakällan och skrivs om vid varje export. "
      + "plats: knuten = sitter på föremålet, utsatt = flyttad för hand, foremal = föremålet i modellen, omrade = områdets zon, rad = ej utsatt, modell = modellens läge.",
    hus: { namn: kort.husNamn(), typ: (kort._data && kort._data.typ) === "lagenhet" ? "lagenhet" : "villa",   // LG-1: valfritt fält, ingen ny version
      ...((kort._data && kort._data.byggnad) ? { trappor_upp: kort._data.byggnad.tr } : {}), enhet: "m", axlar: "x öster, y upp, z söder (norr = -z)", glb: kort.filnamn(`3d-${datum()}.glb`),
      rum_box: "[x0, z0, x1, z1] i meter (golvplan)", foremal_box: "{min, max} = [x, y, z] i meter, världsläge med taket på" },
    rum, foremal, trad, entiteter, lagring, unika: await unika(kort, lagring), ej_med: EJ_MED,
    givare: await givare(kort),
  };
}

function laddaNer(obj, filnamn) {
  const text = JSON.stringify(obj, null, 1);
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const a = document.createElement("a"); a.href = url; a.download = filnamn;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  return text.length;
}

export async function exportera(kort, knapp) {
  if (knapp.getAttribute("aria-busy") === "true") return;
  const text0 = knapp.textContent;
  knapp.setAttribute("aria-busy", "true"); knapp.textContent = "Förbereder tvillingfilen …";
  try {
    const t = await bygg(kort);
    const n = laddaNer(t, kort.filnamn(`tvilling-${datum()}.json`));
    kort._meddelande(`Tvillingfilen är klar (${t.foremal.length} föremål, ${t.entiteter.length} enheter, ${Math.max(1, Math.round(n / 1024))} kB).`);
  } catch (e) {
    console.error("sg-hus-3d: tvillingfilen", e);
    kort._meddelande(`Kunde inte skapa tvillingfilen: ${e && e.message ? e.message : "okänt fel"}. Försök igen.`);
  } finally {
    knapp.setAttribute("aria-busy", "false"); knapp.textContent = text0;
    clearTimeout(kort._entMedT); kort._entMedT = setTimeout(() => kort._meddelande(""), 5000);
  }
}

// F1: Ångra ändringar (återställningspunkter och papperskorgen) – dialogen bor i fn/aterstall.js
export async function aterstall(kort, knapp) {
  const m = await import(new URL("./fn/aterstall.js" + new URL(import.meta.url).search, import.meta.url).href);
  return m.visa(kort, knapp, { oppnaDialog, DELNAMN });
}

// ---------- kontroll av en inläst fil ----------
// -> { fel: "klartext" } eller { meta, delar: [{nyckel, namn, giltiga, nya, andras, lika, ogiltiga, orsaker}], okanda: [nycklar] }
export function kontrollera(text, nuvarande, kort) {
  let t;
  try { t = JSON.parse(text); } catch (e) { return { fel: "Filen är inte en JSON-fil (den går inte att läsa som JSON)." }; }
  if (!t || typeof t !== "object" || Array.isArray(t)) return { fel: "Filen är inte en tvillingfil." };
  if (t.format !== FORMAT) return { fel: `Filen är inte en tvillingfil (format "${String(t.format ?? "saknas").slice(0, 40)}", väntat "${FORMAT}").` };
  if (!Number.isInteger(t.version) || t.version < 1) return { fel: "Tvillingfilen saknar giltig version." };
  if (t.version > VERSION) return { fel: `Tvillingfilen är version ${t.version}, kortet förstår version ${VERSION}. Uppdatera kortet först.` };
  if (!t.lagring || typeof t.lagring !== "object" || Array.isArray(t.lagring)) return { fel: "Tvillingfilen saknar delen \"lagring\" – inget att läsa in." };
  const okanda = Object.keys(t.lagring).filter((k) => !HUS_NYCKLAR.includes(k));
  const delar = [];
  for (const k of HUS_NYCKLAR) {
    if (!(k in t.lagring)) continue;
    const v = t.lagring[k], del = { nyckel: k, namn: DELNAMN[k], giltiga: Object.create(null), nya: 0, andras: 0, lika: 0, ogiltiga: 0, orsaker: new Set() };
    delar.push(del);
    if (!v || typeof v !== "object" || Array.isArray(v)) { del.ogiltiga = 1; del.orsaker.add("delen är inte ett objekt"); continue; }
    const nu = (nuvarande && nuvarande[k]) || {};
    if (DOK[k]) {
      const n = DOK[k](v);
      if (k === "sg_ytor") { const bort = Object.keys((v.ytor && typeof v.ytor === "object") ? v.ytor : {}).length - Object.keys(n.ytor).length; if (bort > 0) { del.ogiltiga = bort; del.orsaker.add("okänd yta eller bild"); } }
      if (k === "sg_ytor" && !Object.keys(n.ytor).length) continue;
      del.giltiga = n;
      if (!Object.keys(nu).length) del.nya = 1; else if (JSON.stringify(DOK[k](nu)) === JSON.stringify(n)) del.lika = 1; else del.andras = 1;
      continue;
    }
    for (const [id, x] of Object.entries(v)) {
      const ok = giltig(k, id, x, kort);
      if (ok !== true) { del.ogiltiga++; del.orsaker.add(ok); continue; }
      const varde = k === "sg_namn" ? x.trim() : x;
      del.giltiga[id] = varde;
      if (!Object.prototype.hasOwnProperty.call(nu, id)) del.nya++;
      else if (JSON.stringify(nu[id]) === JSON.stringify(varde)) del.lika++;
      else del.andras++;
    }
  }
  const meta = { skapad: typeof t.skapad === "string" ? t.skapad.slice(0, 40) : "", kalla: typeof t.kalla === "string" ? t.kalla.slice(0, 20) : "", lokal: t.sparad_i === "lokal", hus: t.hus && typeof t.hus.namn === "string" ? t.hus.namn.slice(0, 60) : "",
    typ: t.hus && t.hus.typ === "lagenhet" ? "lagenhet" : "villa" };   // vitlista (jfr GU6-F3): bara kända värden
  return { meta, delar, okanda };
}

// true eller en kort orsak (räknas i sammanfattningen)
function giltig(k, id, x, kort) {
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
      if (!kort._arForemal(x)) return "föremålet finns inte i modellen";
      return true;
    case "sg_enheter_pos": case "sg_lampor_pos": case "sg_utelampor_pos":
      if (!ENT_RE.test(id)) return "felaktigt entitets-id";
      if (k === "sg_utelampor_pos" && Array.isArray(x) && x[2] && typeof x[2] === "object" && "form" in x[2]) return giltigSlinga(x);   // L-2: slinga med egen form
      return giltigPos(x, -1000, 1000);
    case "sg_dolda": return giltigDold(id, x);
    case "sg_las": return giltigtLas(id, x);
    case "sg_zigbee_pos":
      if (!/^[\w.:-]{1,100}$/.test(id)) return "felaktigt enhets-id";
      return par(x, 0, 100) ? true : "läget är inte två tal 0–100";
    case "sg_vrid":
      if (!/^(vaxt|zb|nat):[\w.:-]{1,100}$/.test(id)) return "felaktigt id";
      return tal(x, 0, 360) ? true : "vinkeln är inte ett tal 0–360";
    case "sg_vaxt_pos":
      if (!/^V\d{3,}$/.test(id)) return "felaktigt växt-id";
      return x === null || par(x, -1000, 1000) ? true : "läget är inte två tal";
    case "sg_nat_pos":
      if (id === "_manuell") return Array.isArray(x) && x.length <= 200 && x.every((m) => m && typeof m.id === "string" && /^[\w.:-]{1,100}$/.test(m.id) && typeof m.namn === "string" && m.namn.length <= 60) ? true : "felaktig lista över egna enheter";
      if (!/^[\w.:-]{1,100}$/.test(id)) return "felaktigt enhets-id";
      return Array.isArray(x) && x.length === 3 && x.every((t) => typeof t === "number" && isFinite(t) && Math.abs(t) <= 1000) ? true : "läget är inte tre tal";
    case "sg_foremal": return giltigForemal(id, x);
    case "sg_katalog": return giltigKatalogpost(id, x);
    case "sg_mobelblock": return giltigtBlock(id, x);   // I48
    case "sg_regler": return giltigRegel(id, x);   // N15-8
    case "sg_lampmodell":   // 29b2: { fam, len, rikt }
      if (!ENT_RE.test(id)) return "felaktigt entitets-id";
      if (!x || typeof x !== "object" || Array.isArray(x)) return "lampformen är inte ett objekt";
      if (x.fam !== undefined && !(typeof x.fam === "string" && /^[a-z]{2,20}$/.test(x.fam))) return "okänd lampform";
      if (x.nr !== undefined && !giltigtNr(x.nr)) return "felaktigt modellnummer";
      if (x.len !== undefined && !(Number.isFinite(x.len) && x.len >= 0.1 && x.len <= 50)) return "längden är inte 0,1–50 m";
      if (x.rikt !== undefined && !(Number.isFinite(x.rikt) && Math.abs(x.rikt) <= 360)) return "vridningen är inte −360–360";
      return true;
  }
  return "okänd del";
}

// sammanslagning per nyckel; sg_varme: justeringsloggen slås ihop (inget i den nuvarande loggen försvinner), resten ersätts
function slaIhop(nyckel, v, giltiga) {
  if (nyckel !== "sg_varme" || !Array.isArray(v.logg) || !Array.isArray(giltiga.logg)) return Object.assign(v, giltiga);
  const sett = new Set(), logg = [...v.logg, ...giltiga.logg].filter((x) => { const k = x.t + "|" + x.text; if (sett.has(k)) return false; sett.add(k); return true; }).sort((a, b) => a.t - b.t);
  return Object.assign(v, giltiga, { logg });
}

// ---------- import (bara admin): välj fil → kontroll → sammanfattning → backup → slå ihop → bygg om ----------
export function importera(kort, knapp) {
  if (!kort.arAdmin()) { kort._meddelande("Bara admin kan läsa in en tvillingfil."); setTimeout(() => kort._meddelande(""), 3000); return; }
  const rot = kort.shadowRoot;
  let inp = rot.querySelector("input.tvfil");
  if (!inp) {
    inp = document.createElement("input"); inp.type = "file"; inp.accept = ".json,application/json"; inp.className = "tvfil"; inp.hidden = true;
    inp.addEventListener("change", () => { const f = inp.files && inp.files[0]; inp.value = ""; if (f) lasFil(kort, f, knapp); });
    rot.append(inp);
  }
  inp.click();
}

// F3: wannappens startval "Fil" lämnar över den valda filen hit (samma kontroll, förhandsvisning och dialog som Verktyg → Läs in).
export function lasInFil(kort, fil, knapp) {
  if (!kort.arAdmin()) { kort._meddelande("Bara admin kan läsa in en tvillingfil."); setTimeout(() => kort._meddelande(""), 3000); return Promise.resolve(); }
  return lasFil(kort, fil, knapp);
}

async function lasFil(kort, fil, knapp) {
  const esc = kort._tvillingHjalp().esc;
  const dlg = oppnaDialog(kort, knapp, "Läs in tvillingfil");
  dlg.innehall(`<p class="sam">Läser ${esc(fil.name)} …</p>`, []);
  if (fil.size > MAX_BYTE) return dlg.innehall(`<p class="tvfel">Filen är för stor (${(fil.size / 1048576).toFixed(1).replace(".", ",")} MB). En tvillingfil får vara högst 5 MB. Inget har ändrats.</p>`, [["stang", "Stäng"]]);
  let text, nu;
  try { text = await fil.text(); } catch (e) { return dlg.innehall(`<p class="tvfel">Kunde inte läsa filen. Inget har ändrats.</p>`, [["stang", "Stäng"]]); }
  try { nu = await lasLagring(kort); } catch (e) { return dlg.innehall(`<p class="tvfel">Nuvarande läge gick inte att läsa (${esc(e.message)}). Inget har ändrats. Försök igen senare.</p>`, [["stang", "Stäng"]]); }
  const res = kontrollera(text, nu, kort);
  if (res.fel) return dlg.innehall(`<p class="tvfel">${esc(res.fel)} Inget har ändrats.</p>`, [["stang", "Stäng"]]);
  const andras = res.delar.filter((d) => d.nya + d.andras > 0);
  const rader = res.delar.filter((d) => d.nya + d.andras + d.lika + d.ogiltiga > 0).map((d) => {
    const delar = [d.nya && `${d.nya} ${d.nya === 1 ? "ny" : "nya"}`, d.andras && `${d.andras} ändras`, d.lika && `${d.lika} redan lika`,
      d.ogiltiga && `${d.ogiltiga} ${d.ogiltiga === 1 ? "felaktig" : "felaktiga"} hoppas över (${[...d.orsaker].join(", ")})`].filter(Boolean);
    return `<li><span class="tvdel">${esc(d.namn)}:</span> ${esc(delar.join(" · "))}</li>`;
  }).join("");
  const sk = Date.parse(res.meta.skapad), skapad = isNaN(sk) ? "" : new Date(sk).toLocaleString("sv-SE", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const meta = [res.meta.hus, skapad && "skapad " + skapad, res.meta.kalla && "från " + ({ ha: "Home Assistant", demo: "demo", mqtt: "MQTT" }[res.meta.kalla] || res.meta.kalla) + (res.meta.lokal ? " (sparat i en webbläsare)" : "")].filter(Boolean).join(", ");
  let h = `<p class="sam">${esc(fil.name)}${meta ? ` (${esc(meta)})` : ""}</p>`;
  h += rader ? `<ul class="tvlista">${rader}</ul>` : `<p class="sam">Filen innehåller inga delar som kortet känner till.</p>`;
  if (res.okanda.length) h += `<p class="sam">Ej kända delar hoppas över: ${esc(res.okanda.slice(0, 10).join(", "))}${res.okanda.length > 10 ? " …" : ""}</p>`;
  if (!andras.length) return dlg.innehall(h + `<p class="sam"><strong>Inget att ändra</strong> – det som går att läsa in är redan som nu.</p>`, [["stang", "Stäng"]]);
  // F3: tomt hus (första gången i wannappen) – ingen backup att ladda ner, det skulle bara ge en tom fil bland hämtade filer
  const tomt = Object.values(nu).every((v) => !v || !Object.keys(v).length);
  h += tomt ? `<p class="sam">Huset är tomt här, så inget behöver sparas undan först.</p>`
    : `<p class="sam">Det som inte finns i filen ligger kvar. Innan något skrivs laddas nuvarande läge ner som backup (en tvillingfil).</p>`;
  const val = await dlg.innehall(h, [["avbryt", "Avbryt"], ["las", "Läs in"]]);
  if (val !== "las") return dlg.stang();
  // backup först – går den inte att skapa skrivs inget
  if (!tomt) dlg.innehall(`<p class="sam">Laddar ner backup av nuvarande läge …</p>`, []);
  if (!tomt) try { laddaNer(await bygg(kort), kort.filnamn(`tvilling-backup-${tidstampel()}.json`)); }
  catch (e) { console.error("sg-hus-3d: backup", e); return dlg.innehall(`<p class="tvfel">Kunde inte skapa backupen: ${esc(e.message || "okänt fel")}. Inget har ändrats.</p>`, [["stang", "Stäng"]]); }
  const kalla = await kort._kalla(), klara = [], misslyckade = [], samla = [];   // F1: en återställningspunkt för hela inläsningen
  for (const d of andras) {
    dlg.innehall(`<p class="sam">Skriver ${esc(d.namn.toLowerCase())} …</p>`, []);
    try { await lasOchSkriv(kalla, d.nyckel, (v) => slaIhop(d.nyckel, v, d.giltiga), undefined, { skarm: kort.skarmNamn(), samla }); klara.push(d); }
    catch (e) { console.error("sg-hus-3d: import", d.nyckel, e); misslyckade.push(d); }
  }
  await (await KALLA).sparaSamlad(kalla, samla, { skarm: kort.skarmNamn(), orsak: "inläst fil" });
  // F2a (FA-5): i MQTT-läge sparas filens entity_id → unique_id, så att MQTT-källan ger enheterna samma namn som i HA och lägena gäller
  if (kalla.typ === "mqtt") try {
    const u = JSON.parse(text).unika;
    if (u && typeof u === "object") await lasOchSkriv(kalla, "sg_unika", (v) => {
      for (const [e, x] of Object.entries(u).slice(0, 5000)) { const id = typeof x === "string" ? x : x && x.unique_id; if (ENT_RE.test(e) && typeof id === "string") v[e] = id.slice(0, 200); }
    });
  } catch (e) { console.warn("sg-hus-3d: unika", e); }
  dlg.innehall(`<p class="sam">Bygger om lagren …</p>`, []);
  try { await kort._tvillingOmbygg(); } catch (e) { console.error("sg-hus-3d: ombyggnad efter import", e); }
  let s = "";
  if (klara.length) s += `<p class="sam"><strong>Inläst:</strong> ${esc(klara.map((d) => `${d.namn} (${d.nya + d.andras})`).join(", "))}.</p>`;
  if (misslyckade.length) s += `<p class="tvfel">Kunde inte skriva: ${esc(misslyckade.map((d) => d.namn).join(", "))}. Det som redan skrivits står kvar${tomt ? "" : "; backupen finns i dina hämtade filer"}.</p>`;
  if (!tomt) s += `<p class="sam">Backupen ligger bland dina hämtade filer.</p>`;
  dlg.innehall(s, [["stang", "Stäng"]]);
}

// Dialog i kortets mörka panelstil: role=dialog, rubriken får fokus, Esc = Avbryt/Stäng, Tab stannar i dialogen, fokus tillbaka till knappen.
export function oppnaDialog(kort, knapp, rubrik) {
  const rot = kort.shadowRoot, ram = rot.querySelector(".ram"), esc = kort._tvillingHjalp().esc;
  rot.querySelector(".tvdialog")?.remove();
  const el = document.createElement("section");
  el.className = "tvdialog"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "tvrubrik");
  el.innerHTML = `<div class="ph"><h2 id="tvrubrik" tabindex="-1">${esc(rubrik)}</h2><button type="button" class="x" aria-label="Stäng" hidden>✕</button></div><div class="tvinne" role="status" aria-live="polite"></div><div class="tvknappar"></div>`;
  ram.append(el);
  let svar = null;
  const stang = () => { kort._tvDialog = null; el.remove(); if (knapp && knapp.isConnected && !knapp.hidden) knapp.focus(); };
  el.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); const b = el.querySelector('[data-tv="avbryt"],[data-tv="stang"]'); if (b) b.click(); return; }
    if (e.key !== "Tab") return;
    const f = [...el.querySelectorAll("button:not([hidden]),h2")]; if (!f.length) return;
    const i = f.indexOf(rot.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  });
  const x = el.querySelector(".x"); x.addEventListener("click", () => { const b = el.querySelector('[data-tv="avbryt"],[data-tv="stang"]'); if (b) b.click(); });   // ✕ = Avbryt/Stäng, finns bara när de finns
  el.addEventListener("click", (e) => { const b = e.target.closest("button[data-tv]"); if (!b) return; if (b.dataset.tv === "stang") return stang(); if (svar) { const s = svar; svar = null; s(b.dataset.tv); } });
  kort._tvDialog = { stang };
  el.querySelector("h2").focus();
  return {
    innehall(html, knappar) {
      el.querySelector(".tvinne").innerHTML = html;
      el.querySelector(".tvknappar").innerHTML = knappar.map(([v, t]) => `<button type="button" data-tv="${v}"${v === "las" ? ' class="tvprim"' : ""}>${esc(t)}</button>`).join("");
      x.hidden = !knappar.some(([v]) => v === "avbryt" || v === "stang"); el.setAttribute("aria-busy", String(!knappar.length));
      if (!el.contains(rot.activeElement)) el.querySelector("h2").focus();
      return new Promise((ok) => { svar = ok; });
    },
    stang,
  };
}
