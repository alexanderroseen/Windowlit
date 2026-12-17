import { adaptConfig, adaptSource, moduleFile, translateData } from "./fn/sv2en.js";
// originalhuset: sg-hus-3d. En levande miniatyr (diorama) av villan i 3D med ljus, dag/natt och snö ur Home Assistant.
// Vanilla web component, three.js ligger lokalt bredvid filen. Modellen (hus.json) skapas av hus/sg_hus.py.
//
// Konfig:  type: custom:sg-hus-3d
//          quality: auto | low | medium | high | ultra   (auto: dator med eget grafikkort = ultra, annars high; platta = medium; telefon = low; sänks ett steg vid < 30 bilder/s)
//          lage: vila | vagg                       (skärmsläckare / väggpanel; panel: vagg fungerar också)
//          start: utomhus | inomhus                (standard utomhus)
//          aspect: "16/10"                         (kortets proportioner på bred skärm)
//          animera: true                           (false = inga animationer, som reducerad rörelse)
//          zigbee: true                            (öppnar med Zigbee-lagret på)
//          chips: true                             (rumsknappar under 3D-ytan, standard på)
//          klippsasong: [4, 10]                    (gräsklipparens säsong, månader; utanför visas den som "i vinterförvaring")
//
// Steg 2: tryck på rum (panel med temperatur och lampor), rumsknappar, hover, utelampor, garageportar, bil,
// öppna fönster/dörrar (magnetsensorer) och olåst ytterdörr.
import * as THREE from "./three.module.min.js";
import { OrbitControls } from "./OrbitControls.js";
import { EffectComposer } from "./EffectComposer.js";
import { RenderPass } from "./RenderPass.js";
import { UnrealBloomPass } from "./UnrealBloomPass.js";
import { OutputPass } from "./OutputPass.js";
import { plantModelRef } from "./vaxt3d.js";
// GENOMGANG #16: Zigbee-enheterna, lamporna och enhetssymbolerna ligger i egna moduler (metoderna läggs på klassen nedan)
import * as zigbee3d from "./fn/zigbee3d.js";
import * as lamps3d from "./fn/lampor3d.js";
import * as edit from "./fn/redigera.js";
import * as fineTune from "./fn/finjustera.js";
import * as choose from "./fn/valj.js";
import * as doorHandle from "./fn/handtag.js";
import * as read from "./fn/las.js";
import * as several from "./fn/flera.js";
import * as pointAt from "./fn/pek.js";
import * as plantStatics from "./fn/vaxtstatik.js";   // FX-g: alla växter alltid synliga
import * as turn from "./fn/vrid.js";   // FX-c: vinkel för växter, Zigbee och nät
import * as editTips from "./fn/redtips.js";
import * as origin from "./fn/ursprung.js";
import * as lightString from "./fn/slinga.js";   // L-2: sätt ut ljusslingor
import * as lampGround from "./fn/lampmark.js";   // L-1: _markeraLampa, markeringen följer slingan
import * as devices3d from "./fn/enheter3d.js";
import * as hiddenOnes from "./fn/dolda.js";   // UX punkt 7: Dölj i 3D (sg_dolda) + Ta bort växt från kartan
import { ORDER_CSS, ovAdd, arrange, ovOpenUp } from "./fn/ordning.js";   // UX U1: rumsknapparna först, Just nu/Verktyg
import { STYLE_VAR, STYLE_PARTS, CARD_CSS, assignTheme, closeQuestions } from "./fn/stil.js";
import { DESIGN2_CSS, assignDesign } from "./fn/design2.js";
import { UI_CSS, mountSegment } from "./fn/ui/ui.js";
import { icon, phHtml } from "./fn/ikoner.js";   // PR-3 (PRODUKT-I55): ✕ som ikon   // PR-3: komponenterna (bakom flaggan)
import { Scen, designOn } from "./fn/scen.js";
import { Motion, MOTION_CSS, easeOut, CAMERA_MS } from "./fn/rorelse.js";
import { IdleCard, REST_CSS, idleMode, idleCover, idleCoverAway } from "./fn/vilokort.js";   // PR-7 vilokortet (lage: vila, bakom flaggan)   // PR-6 Rörelse (bakom flaggan)   // PR-5 Scenen: himmel, miniatyrön, fokus (bakom flaggan)
import { ControlPanel } from "./fn/ui/styrpanel.js";   // PR-3: Styr som berättelse (bakom flaggan)   // PR-2: ny grund bakom designflaggan (data-design="2")
import { StatusRow, IO_ICON } from "./fn/lagesrad.js";
import { Control, HOLD_MS, MOTION_PX } from "./fn/styr.js";   // U5: all styrning
import { Alarm } from "./fn/larm.js";   // U7: larmbannern
import { Common } from "./fn/vanliga.js";   // U5c: Hela huset, Mina vanliga, Fråga först
import { QuickMenu } from "./fn/snabbmeny.js";   // U5b: håll, ⋯, högerklick
import { ScheduleSheet } from "./fn/planeraark.js";   // U6c: Planera i arket
import { mountProfileView } from "./fn/profilvy.js";   // U6f
import { Settings } from "./fn/installningar.js";   // U6e
import { CheckSheet, ExploreSheet, LayerChips } from "./fn/lageark.js";   // U6d
import { LayerPanel } from "./fn/lager.js";   // NAV N2
import { SearchPanel } from "./fn/sok.js";   // NAV N3
import { Laptop } from "./fn/laptop.js";   // LV-1
import { Mode, registerTheCard } from "./fn/lage.js";   // U6a: ett verktyg i taget
import { Panel } from "./fn/panel.js";   // U6a: ark / sidopanel / dialog   // U4 Stilgrund: variabler, ljust/mörkt, radkomponent
import { moveModeInit } from "./fn/flyttlage.js";   // N4 (DESIGN-NAV §2d): Flyttläget för lampor, växter, Zigbee och symboler (tog över fn/placera.js)
import { ENT_HEIGHT, outsideOfMowSeason, entCondition } from "./fn/enheter3d.js";
import { buildBody } from "./fn/utekropp.js";   // LM-1/LM-2: utelampornas kroppar (slingor, spotar, marklampor, lister), syns även släckta
import { layerOn, templates, FM_KEY, furnitureOf } from "./fn/byggsats.js";   // #27: föremål (sg_foremal) som lager ovanpå modellen
import { panelMain } from "./fn/panelhuvud.js";   // 2026-12-08: fast rubrik, höjd Halv/Hög, stäng vid lägesbyte
import { followLanguage, lang, t as tr, assign } from "./fn/sprak.js";   // HX-3b: engelska efter HA-språket (ordlistan lat-laddad)
import { PLAN_KEY, normPlan, readPlan, planIsUsed, buildHouseEverything, roomChanges, roomTempFromHA } from "./fn/planbygge.js";   // GENOMGANG #6 husritaren

// hus.json ärver resursens ?v= så att en ny version inte fastnar i webbläsarens cache (höj v vid varje uppladdning)
// växtlagret: på localhost (testsidan) ligger vaxter.json i ../vaxter/, i HA under /local/windowlit/plants/
const PLANT_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URL("../vaxter/vaxter.json", import.meta.url).href : "/windowlit_static/windowlit/plants/vaxter.json";
// växtregistret (HA sg_vaxter + sg_vaxt_pos) läses via samma modul som trädgårdskartan; ärver resursens ?v=
const NEIGHBOUR = /^granne_/;   // hus.json: objekt som är grannens (bygg.py), ritas bara med Grannskapet
const AUTO_LOAD_PLANTS = false;
const PLANT_MODULE = new URL("./fn/vaxtregister.js" + new URL(import.meta.url).search, import.meta.url).href;
const PLANT_LS = "sg_hus_vaxter";
const FN_MODULE = new URL("./funktioner.js" + new URL(import.meta.url).search, import.meta.url).href;   // funktionsval per skärm (PLAN-3D fas 0)
// adapterlagret (PLAN-3D fas 0.5): all lagring går via källan; demo-källan och tvillingfilen laddas bara när de behövs
const SOURCE_MODULE = new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href;
const DEMO_MODULE = new URL("./datakalla/demo.js" + new URL(import.meta.url).search, import.meta.url).href;
const MQTT_MODULE = new URL("./datakalla/mqtt.js" + new URL(import.meta.url).search, import.meta.url).href;   // F2a: bara i MQTT-läge
const SOURCE_ROW_MODULE = new URL("./fn/kallarad.js" + new URL(import.meta.url).search, import.meta.url).href;
const VERSION_MODULE = new URL("./fn/version.js" + new URL(import.meta.url).search, import.meta.url).href;   // "Det finns en ny version" (U3)
const TWIN_MODULE = new URL("./tvilling.js" + new URL(import.meta.url).search, import.meta.url).href;
const REAL_MODULE = new URL("./fn/realism.js" + new URL(import.meta.url).search, import.meta.url).href;   // Ultra-nivån (PLAN-3D fas 7a)
const LS_QUALITY = "sg_hus_kvalitet";   // bildkvalitet vald på den här webbläsaren (kugghjulspanelen)
let sourceLibP = null;
const PLANT_CAT = { "Fruktträd": "#a3302a", "Prydnadsträd": "#2d6a3e", "Bärbuskar": "#4b3a8f", "Prydnadsbuskar": "#8a3a6e", "Blommor": "#a04a00", "Övriga växter": "#3d5a2a" };
for (const k in PLANT_CAT) PLANT_CAT[k] = [null, PLANT_CAT[k]];   // samma form som kartans KAT (ikon, färg)
// lampornas armaturer: ett eget (sammanslaget) nät per armatur, så att den kan följa lampan när den flyttas
const ARM_RE = /^(takarm_|kronan_|armatur_|mobel_(bordslampa|vagglampa|golvlampa)|forrad_vagglampa|lekstuga_vagglampa)/;
const armFamily = (n) => n.replace(/_(arm|hylsa|sladd|ror|kupa|band|ring|mitt|knopp|lob|skena|pinne|spot|fot|kropp|skarv|glas|lock|kant|pelare|skarm|faste|stang|tak|spira)(_.*)?$/, "");
const ENT_CONN = "sg_enheter_koppling";   // {entitet: objektnamn}: sensorn sitter på föremålet (ägaren 2026-12-05)
const ITEMS_NOT = /^(vagg|golv|tak|mark|lampa|armatur|takarm|kronan|sockel|trad|tuja|dack|insynsskydd|spalje|stigplatta|bil|veranda|altantak|zb_|ent_)/;
const WORD = { tallCabinet: "högskåp", upperCabinet: "överskåp", wallCabinet: "väggskåp", barCabinet: "barskåp", beerStore: "ölförråd", fuseBox: "elskåp", shoeCabinet: "skoskåp", drawers: "lådor", cloakroom: "klädkammare", clothesRack: "klädställning", crib: "spjälsäng", headboard: "sänggavel", armchair: "fåtölj", hammock: "hängmatta", treadmill: "löpband", plantItem: "växt", alokasia: "alokasia", laundry: "tvätt", ho: "ho", door: "dörr", windowPane: "fönster", windowSill: "fönsterbräda", tv: "TV", bench: "bänk", dresser: "byrå", countertop: "bänkskiva", shelf: "shelf", cabinet: "skåp", coffeeTable: "coffeeTable", bed: "säng", bedsideTable: "bedsideTable", mailbox: "brevlåda", shed: "förråd", kitchen: "kök", outdoorKitchen: "utekök", drawer: "låda", planter: "odlingslåda",
  bed: "säng", laundry: "tvätt", crib: "spjälsäng", dresser: "byrå", shelf: "shelf", freeze: "freeze", fridge: "kylskåp", outdoor: "outdoor", left: "vänster", right: "höger", cabinet: "skåp", drawer_: "låda" };
const NAME_KEY = "sg_namn";   // egna namn satta av admin: {"trad:<modellens namn>": "Lönnen", "foremal:<objekt>": "Frysen"} (ägaren 2026-12-05)
let NAME = {};
const PLOT_ITEM = /^(dack_|insynsskydd|spalje|stigplatta|tuja)/;
let FM_NAME = {};   // #27: namnen på föremål som lagts till i kortet (sg_foremal)
function itemsName(n) {   // "garageport_vanster" -> "Garageport vänster", "fonster_91_1431" -> "Fönster"
  if (NAME["foremal:" + n]) return NAME["foremal:" + n];
  if (FM_NAME[n]) return FM_NAME[n];
  if (n === "ytterdorr") return "Ytterdörren";
  if (n === "mailbox") return "Brevlådan";
  if (n === "navimow_station") return "Navimows laddstation";
  if (n === "navimow_klippare") return "Navimow (klipparen)";
  if (n === "hotTub" || n === "spabad_vatten") return "Spabadet";
  const word = n.replace(/^(dack_altan_)?mobel_/, "").split("_").filter((w) => !/^\d+$/.test(w)).map((w) => WORD[w] || w);
  const t = word.join(" ") || n;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// husbygget har ritat in en ändrad slinga: p0 är modellens egna punkter, och kortet lägger själv på det sparade (fn/slinga.js)
const modelOwnLightStrings = (d) => { for (const u of (d && d.outdoorLamps) || []) if (u.p0) { u.p = u.p0; delete u.p0; } return d; };
const MODEL_REF_URL = new URL("./hus.json" + new URL(import.meta.url).search, import.meta.url).href;
// WL-FL: `model:` i kortets inställningar pekar på en egen husmodell (t.ex. /local/…/hus.json), annars hus.json bredvid kortet.
export const modelUrl = (c) => (typeof (c && c.model) === "string" && /^(\/|https?:\/\/)/.test(c.model.trim()) ? new URL(c.model.trim(), location.href).href : MODEL_REF_URL);

const VXF = "Slå på lagret Växter – namn och info och Flytta växter (admin), eller dra i trädgårdskartan";   // hjälptexten om att flytta växter (två ställen)
const MOVE = 7.5;          // hur högt taket lyfts i inomhusläget (m)
const WALL_INDOOR = 0.5;      // väggarnas höjdskala i inomhusläget
const ANIM_MS = 700;
const EXPORT_NOT = new Set(["sol_skiva", "sol_bana", "bussen", "allt_ok", "vader_sno", "vader_regn", "vader_utetemperatur", "vader_mane", "vader_sol", "vader_drivor", "vader_yr", "buss_skylt", "wifitackning"]);   // översiktens tillfälliga delar följer inte med i .glb
const OV_ORDER = ["barnvakt", "goodnight", "everythingOk", "atHome", "bus", "cameras", "find", "ga", "robots", "weather", "climate", "energy", "sensors", "time", "pattern", "season", "planera", "designer", "sun", "bildlage"];   // översiktsremsans ordning (PLAN-3D fas 1): svar före verktyg (GENOMGANG #1)
const MIDDLE = new THREE.Vector3(10.4, 1.2, -0.6);   // husets mitt (x öst, z söder)
// genvägar utomhus: namn, x (öst), z (söder) i meter, avstånd
const PLACES = [["Uteköket", -7.4, -6.3, 20], ["Altanen", 9, -2.5, 18], ["Uppfarten", 20.5, -3, 20], ["Framsidan", 6.3, 9.7, 22],
  ["Gungan", -4.3, 8.5, 18], ["Lekstugan", -9, 3, 18], ["Förrådet", 4.3, -17.3, 20]];
const CAMERA_START = new THREE.Vector3(-19, 22, 33);
const MAX_POINT_LIGHTS = 8;
const LONG_PRESS_MS = 600;
const forward = (m, s = 1) => { m.polygonOffset = true; m.polygonOffsetFactor = -2 * s; m.polygonOffsetUnits = -4 * s; return m; };   // ytor tätt över en annan

const LEVEL = {
  low: { prMax: 1.5, tex: 2048, shadows: false, bloom: false, point: 0 },
  medium: { prMax: 2, tex: 2048, shadows: false, bloom: false, point: 0 },
  high: { prMax: 2, tex: 4096, shadows: true, bloom: true, point: MAX_POINT_LIGHTS },
  ultra: { prMax: 2, tex: 4096, shadows: true, bloom: true, point: MAX_POINT_LIGHTS, pbr: true },   // fas 7a: fysikbaserat, AO, himmelsljus
};
const QUALITY_NAME = { auto: "Auto", low: "Låg", medium: "Medel", high: "Hög", ultra: "Ultra" };

const modelRequests = new Map();   // En sida kan visa både hus.json och flera olika demoritningar.
function retrieve(url) {
  if (modelRequests.has(url)) return modelRequests.get(url);
  const request = new Promise((ok, error) => {
    // file:// (lokal testsida) går inte med fetch, så där används XHR
    if (location.protocol === "file:") {
      const x = new XMLHttpRequest();
      x.open("GET", url); x.responseType = "text";
      x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { error(e); } };
      x.onerror = () => error(new Error("xhr"));
      x.send();
    } else {
      fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json().then(translateData); }).then(ok, error);
    }
  }).catch((e) => { modelRequests.delete(url); throw e; });
  modelRequests.set(url, request);
  return request;
}

function determineQuality(q) {
  if (!q || q === "auto") { try { const v = localStorage.getItem(LS_QUALITY); if (v && v in LEVEL) q = v; } catch (e) {} }   // YAML går före webbläsarens val
  if (q === "low" || q === "high" || q === "ultra") return q;
  if (q === "medium" || q === "average") return "medium";
  const ua = navigator.userAgent || "";
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const telefon = /iPhone|iPod|Android.*Mobile|Mobile.*Android/.test(ua);
  const pointAt = navigator.maxTouchPoints > 1 || (matchMedia && matchMedia("(pointer:coarse)").matches);
  if (telefon) return "low";
  if (ipad || (pointAt && Math.min(screen.width, screen.height) < 1100)) return "medium";
  if ((navigator.hardwareConcurrency || 8) <= 4) return "medium";
  // dator med ≥ 8 kärnor och eget grafikkort: Ultra (Vision: PC:n kör allt). Inbyggd grafik (Iris Xe gav 7 bilder/s i Ultra, 29 i Hög): Hög
  return (navigator.hardwareConcurrency || 8) >= 8 && !pointAt && !builtInGraphics() ? "ultra" : "high";
}

// Är grafiken inbyggd i processorn? Läses en gång ur WebGL (okänt = inte inbyggd, då får bildtaktsvakten i _ram avgöra).
let _gpuBuiltIn;
function builtInGraphics() {
  if (_gpuBuiltIn !== undefined) return _gpuBuiltIn;
  _gpuBuiltIn = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl"), x = gl && gl.getExtension("WEBGL_debug_renderer_info");
    const nameLabel = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "";
    _gpuBuiltIn = /Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d+ Graphics|SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Apple GPU|Apple M\d(?! (Pro|Max|Ultra))/i.test(nameLabel) && !/Arc|NVIDIA|GeForce|Radeon RX|Radeon Pro/i.test(nameLabel);
    const l = gl && gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext();
  } catch (e) {}
  return _gpuBuiltIn;
}
const AUTO_STEP = { ultra: "high", high: "medium" };   // bildtaktsvakten går ned ett steg i taget, aldrig under Medel
const AUTO_MIN_FPS = 30;
const LEVEL_ORDER = ["low", "medium", "high", "ultra"];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const soft = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpF = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const NIGHT_SNOW = new THREE.Color(0x34406a), FROST = new THREE.Color(0xd3dde8);   // FROST: rimfrost, N14 fn/vaderlager.js   // snö i månljus
// Årstid (PLAN-3D fas 3c): typdag per årstid (Luleå: våren kommer i maj, hösten färgar i september)
const SEASON = { var: { m: 5, d: 15, nameLabel: "vår" }, summer: { m: 6, d: 21, nameLabel: "sommar" }, host: { m: 9, d: 15, nameLabel: "höst" }, winter: { m: 12, d: 21, nameLabel: "vinter" } };
// gräsets färg per månad (sRGB, jämförs med modellens gräs #7fbf6e) och lövträdens (null = modellens gröna)
const GRASS_MONTH = [0x9a9a72, 0x9a9a72, 0x9a9a72, 0xa3a070, 0xa3cf74, 0x86c86a, 0x7fbf6e, 0x86bb66, 0x9cb562, 0xb8b06e, 0xa8a578, 0x9a9a72];
const LOV_MONTH = [0x84705e, 0x84705e, 0x84705e, 0x84705e, 0xa8d483, null, null, null, 0xd9a23c, 0xb0703a, 0x84705e, 0x84705e];   // vinter: kala grenar (gråbrunt)
function seasonTone(outOf, goal) {   // modellens färg flyttad i nyans, mättnad och ljushet lika mycket som gräset flyttats från #7fbf6e
  const b = {}, t = {}, u = {};
  new THREE.Color(0x7fbf6e).getHSL(b, THREE.SRGBColorSpace); new THREE.Color(goal).getHSL(t, THREE.SRGBColorSpace); outOf.getHSL(u, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(((u.h + t.h - b.h) % 1 + 1) % 1, Math.min(1, u.s * t.s / b.s), Math.min(0.95, Math.max(0.05, u.l + (t.l - b.l) * 0.6)), THREE.SRGBColorSpace);
}
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// triangellistor (index) -> platta arrayer med en normal per triangel (platt skuggning)
function flat(d) {
  const p = d.p, ix = d.i, n = ix.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => { const j = ix[t + k] * 3; return [p[j] / 100, p[j + 1] / 100, p[j + 2] / 100]; });
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2];
    const wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, fresh = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, fresh, nz);
    if (l < 1e-9) { nx = 0; fresh = 1; nz = 0; } else { nx /= l; fresh /= l; nz /= l; }
    for (let k = 0; k < 3; k++) {
      const o = (t + k) * 3;
      pos[o] = v[k][0]; pos[o + 1] = v[k][1]; pos[o + 2] = v[k][2];
      nor[o] = nx; nor[o + 1] = fresh; nor[o + 2] = nz;
    }
  }
  return { pos, nor };
}

function geometry(itemList) {
  let n = 0;
  for (const a of itemList) n += a.pos.length;
  const pos = new Float32Array(n), nor = new Float32Array(n);
  let o = 0;
  for (const a of itemList) { pos.set(a.pos, o); nor.set(a.nor, o); o += a.pos.length; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Lampornas riktiga färg – samma regler som hus/ljusfarg.py (skärmsläckaren): rgb_color, annars kelvin,
// annars varmvit 2700 K; bara 'on' räknas. Ljusstyrkeviktad blandning; rumsglöd dämpas 50 % mot varmvitt
// med luminanstak. Avrundat (steg 16 / 0,2) så att små ändringar inte ger omritning.
const WARM = [255, 167, 87], WINDOW_WARM = [255, 210, 122], LUM_CAP = 215;
const avr = (v) => Math.min(255, Math.round(v / 16) * 16);
function kelvinRgb(k) {
  const h = k / 100, k255 = (v) => Math.max(0, Math.min(255, v));
  return [255, k255(99.47 * Math.log(h) - 161.12), h > 20 ? k255(138.52 * Math.log(h - 10) - 305.04) : 0];
}
// LJ-GV: Govees vitscen "Illumination" är starkt varmvitt, men HA får ingen effekt utan bara en blek cyan färg. Lampor som har scenen
// i sin effektlista och står på just den färgen ritas så som de faktiskt lyser.
function whiteScene(a) {
  const [r, g, b] = a.rgb_color || [];
  return a.color_mode === "rgb" && r >= 205 && r <= 225 && g >= 244 && b >= 225 && b <= 248 && (a.effect_list || []).includes("Illumination");
}
function lampColor(states, ents, std = WARM) {
  let r = 0, g = 0, b = 0, w = 0, m = 0;
  for (const e of ents) {
    const x = states && states[e];
    if (!x || x.state !== "on") continue;
    const a = x.attributes || {};
    const white = whiteScene(a);
    const c = white ? kelvinRgb(3000) : a.rgb_color || (a.color_temp_kelvin ? kelvinRgb(a.color_temp_kelvin) : std);
    const br = !white && a.brightness != null ? clamp(a.brightness / 255, 0.004, 1) : 1;   // utan värde (bara på/av) = full; 0 när den är tänd = svagast
    r += br * c[0]; g += br * c[1]; b += br * c[2]; w += br; m = Math.max(m, br);
  }
  return w ? { c: [r / w, g / w, b / w], br: Math.max(0.05, Math.round(Math.sqrt(m) * 20) / 20) } : null;   // br upplevd styrka (roten): 1 % ≈ 0,1, 50 % ≈ 0,7
}
// golvet i ett tänt rum (U2): lampornas egen färg. Bara vitt ljus dras mot varmgult, annars syns det inte mot ett ljust golv.
function floorTone(f) {
  if (!f) return toHex(WINDOW_WARM);
  const mx = Math.max(...f.c, 1), bl = 0.6 * (1 - (mx - Math.min(...f.c)) / mx);
  return toHex(f.c.map((v, i) => (v * 255 / mx) * (1 - bl) + WARM[i] * bl));
}
const toHex = (c) => (avr(c[0]) << 16) | (avr(c[1]) << 8) | avr(c[2]);
function glowColor(f) {   // fönster och punktljus i ett rum
  if (!f) return toHex(WINDOW_WARM);
  const c = f.c.map((v, i) => (v + WINDOW_WARM[i]) / 2);
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = Math.min(LUM_CAP / l, 1);
  return toHex(c.map((v) => v * k));
}

function glowTexture(r, g, b) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.4, `rgba(${r},${g},${b},0.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


class SgHouse3d extends HTMLElement {
  setConfig(c) {
    c = adaptConfig(c);
    this._config = Object.assign({ quality: "auto", start: "utomhus", aspect: "16/10", chips: true }, c || {});
    if (this._config.dataSource === "demo" && !this._sourceObj && !this._demoLoading) this._demoLoading = this._demoStart();
    if (this._config.dataSource === "mqtt" && !this._sourceObj && !this._demoLoading) this._demoLoading = this._mqttStart();   // F2a
    if (this.shadowRoot) {
      this.shadowRoot.querySelector(".ram").style.aspectRatio = this._config.aspect;
      this.shadowRoot.querySelector(".chips").hidden = this._config.chips === false;
    }
  }
  // ---------- datakälla (PLAN-3D fas 0.5) ----------
  // Utan konfig: HA ger `hass` som vanligt (HA-källan). `datakalla: demo` (+ ev. `demo: {gast, hafel}`): kortet laddar demo-källan
  // själv och körs helt utan HA. sattKalla(k) används av test- och fristående sidan som skapar källan själva.
  assignSource(k) {
    if (this._sourceOf) this._sourceOf();
    this._sourceObj = k;
    this._sourceOf = k && k.listen ? k.listen((h) => { this.hass = h; }) : null;
    if (k && k.hass) this.hass = k.hass;
  }
  _demohus() {   // HX-2a demo.hus: namn i demohus/
    const c = this._config, h = c.dataSource == "demo" && c.demo && c.demo.house;
    const ALIAS = { "flat-2-rooms": "lagenhet-2rok", "flat-two-levels": "lagenhet-etage", "villa-1-storey": "villa-1plan" };   // English ids; the old ones still work
    return h && /^[a-z0-9-]{1,40}$/.test(h) ? (ALIAS[h] || h) : null;
  }
  async _demoStart() {
    try {
      const { demoSource } = await import(DEMO_MODULE);
      const o = this._config.demo || {}, dh = this._demohus();
      const plan = dh ? await retrieve(MODEL_REF_URL.replace("/hus.json", `/demohus/${dh}.json`)) : null;
      this.assignSource(await demoSource({ guest: !!o.guest, haError: !!o.haError, plan, planName: dh, language: o.language || lang() }));   // HX-3b: demohuset på HA:s språk
    } catch (e) { console.error("sg-hus-3d: demo-källan", e); this._demoLoading = null; this._with && this._message("Kunde inte starta demo-källan. Ladda om sidan."); }
  }
  // F2a: MQTT-källan (datakalla/mqtt.js) – konfig mqtt: { url, anvandare?, losen?, bas?, hus? }. Lösenordet ligger bara i konfigen/minnet (F-S3).
  async _mqttStart() {
    try {
      const { mqttSource } = await import(MQTT_MODULE);
      this.assignSource(mqttSource(Object.assign({ display: () => this.displayName() }, this._config.mqtt || {})));
    } catch (e) { console.error("sg-hus-3d: MQTT-källan", e); this._demoLoading = null; this._with && this._message("Kunde inte starta MQTT-källan. Ladda om sidan."); }
  }
  async _source() { return adaptSource(await this._sourceRaw()); }
  async _sourceRaw() {
    const L = this._sourceObj && !(this._config && this._config.storage === "local") ? null : await (sourceLibP ||= import(SOURCE_MODULE));
    if (this._sourceObj) { if (L && !this._sourceObj.storage) this._sourceObj = L.withStorage(this._sourceObj, L.localStore("sg-hus", () => this.displayName())); return this._sourceObj; }
    const K = (this._haK ||= L.haSource(() => this._hassLive || this._hass));   // lagringen går alltid mot riktiga HA, även under tidsresan
    return this._config && this._config.storage === "local" ? (this._haKL ||= L.withStorage(K, L.localStore("sg-hus", () => this.displayName()))) : K;   // F1: konfig lagring: lokal
  }
  _sourceRowShow(l) {
    if (this._sourceRow) return this._sourceRow.update(l);
    this._sourceRowLatest = l;
    if (!this._sourceRowP) this._sourceRowP = import(SOURCE_ROW_MODULE).then((m) => { this._sourceRow = new m.SourceRow(this); this._sourceRow.update(this._sourceRowLatest); })
      .catch((e) => { console.error("sg-hus-3d: källans rad", e); this._sourceRowP = null; });
  }
  async _readOut(keyName) { return (await this._source()).readOut(keyName); }
  // all sparning: läs om → ändra → skriv (krockvakten i datakalla.js)
  async _others(keyName, others, form) { const K = await this._source(); return (await (sourceLibP ||= import(SOURCE_MODULE))).readAndWrite(K, keyName, others, form, { display: this.displayName() }); }
  // F1: skärmen i återställningspunkterna – "Platta", "Dator" … (namnet om admin gett skärmen ett)
  displayName() { const F = this._fn, S = F && F.display; if (!S) return "okänd skärm"; const x = ((F.data && F.data.displays) || {})[S.id] || {}; return String(x.nameLabel || ({ telefon: "Telefon", tile: "Platta", computer: "Dator" })[S.type] || "Skärm"); }
  async _writeTo(keyName, varde) { return (await this._source()).writeTo(keyName, varde); }

  // reducerad rörelse (eller config animera: false, för testsidan) = alla animationer hoppas över
  // klockan som lagren räknar med: vald tid under Tidsresa, annars nu
  _now() { return this._timeT != null ? this._timeT : Date.now(); }
  _newCanvas() { const fresh = this._canvas.cloneNode(false); this._canvas.replaceWith(fresh); this._canvas = fresh; }   // ny canvas = ny kontext (fanns i fem kopior)
  _beam(e) {   // N13-7c: strålen från kameran genom pekarens punkt (fanns i fem kopior)
    const r = this._canvas.getBoundingClientRect();
    this._ray = this._ray || new THREE.Raycaster();
    this._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this._cam);
  }
  // ritar om med vyn för vald tid (eller nu, när _tidFilter tagits bort)
  _timeRedraw() { if (this._hassLive) this.hass = this._hassLive; }
  _withoutMotion() { return this._config.animera === false || reducedMotion(); }
  // samma tillståndsord som Visa:-lagret (fn/robotar.js använder den här, en källa)
  _robotCondition(st) { return entCondition("robot", st, { winter: outsideOfMowSeason(this._config.mowSeason, this._seasonDate()) }); }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, rows: 6, min_columns: 6, min_rows: 4 }; }
  static getStubConfig() { return { quality: "auto", chips: true, animera: true }; }
  static async getConfigForm() { return (await import("./fn/redigerare.js")).house3dForm(); }   // GUI-1h

  set hass(h) {
    // med en egen källa (demo) räknas bara källans vy – HA:s hass (om kortet ändå ligger i HA) ignoreras
    if (this._sourceObj ? h !== this._sourceObj.hass : this._config && (this._config.dataSource === "demo" && !(h && h.demo) || this._config.dataSource === "mqtt")) return;
    this._hassLive = h;
    { const lg = lang(h); if (this.getAttribute("lang") !== lg) this.setAttribute("lang", lg); }   // HX-3e: skärmläsaren läser kortet på HA:s språk
    if (!this._enF && this.shadowRoot) { this._enF = 1; followLanguage(h, this.shadowRoot).then((ok) => { if (ok && this._hassLive) { this._sig = null; this.hass = this._hassLive; } }); }   // HX-3b (+HX-3a-F2: vilan/Behöver dig ritas om)
    if (this._timeFilter) h = this._timeFilter(h);   // Tidsresa (fn/tid.js, PLAN-3D fas 2): en hass-formad vy av läget vid vald tid – alla lager följer med
    if (this._control && !(h && h.timeTravel != null)) h = this._control.over(h);   // U5: väntade lägen syns direkt
    if (this._tryOut) h = this._tryOut.over(h);   // N15-25b: Prova i Inred (fn/provaljus.js), bara i 3D
    this._hass = h;
    assignTheme(this, h, this._config);   // U4: följer HA:s ljusa/mörka läge (YAML tema:)
    assignDesign(this, this._config);   // PR-2: designflaggan (design: 2 / ?sg_design=2)
    if (this._card) this._card.classList.toggle("demo", !!(h && h.demo));
    if (h && h.sourceMode || this._sourceRow) this._sourceRowShow(h && h.sourceMode);   // F2a: källans läge (fn/kallarad.js)
    const lf = this.shadowRoot && this.shadowRoot.querySelector(".lpf");
    if (lf) lf.hidden = !(this._fnLpf && this.isAdmin());
    if (this._alarm) this._alarm.update();   // före modellen och funktionerna (fn/vila.js läser listan): larmet syns även om 3D inte laddar
    if (this._fn) { if (!this._fnRetrieved) { this._fnRetrieved = true; this._fn.retrieve(); } this._fn.update(h); }
    if (this._scen && !this._lampLast) this._lampRead();
    if (!this._verOf && this.isConnected && this.shadowRoot) {
      const p = this._verOf = import(VERSION_MODULE).then((m) => (this._verOf === p ? m.guards(this) : null)).catch((e) => { console.warn("sg-hus-3d: versionsvakten", e); return null; });
    }
    if (!this._modelRefData) return;
    this._entHass();
    if (this._control) this._control.afterHass();
    const sig = this._signatur();
    if (sig === this._sig) return;
    this._sig = sig;
    this._apply();
  }

  connectedCallback() {
    if (!this._config) this.setConfig({});
    if (!this._linkListening) { this._linkListening = () => this._flyFromLink(); }
    window.addEventListener("hashchange", this._linkListening); window.addEventListener("location-changed", this._linkListening);
    if (!this.shadowRoot) this._build();
    if (this._rest?.back?.()) return;   // SL-16 (fn/vilopark.js): scenen står kvar
    if (designOn(this) && idleMode(this._config)) idleCover(this);
    if (this._canvasEnd === this._canvas && this._canvas) { this._newCanvas(); }   // samma kort sätts tillbaka: kontexten släpptes i _stopp
    this._start();
  }

  disconnectedCallback() {
    if (this._linkListening) { window.removeEventListener("hashchange", this._linkListening); window.removeEventListener("location-changed", this._linkListening); }
    if (this._running && this._scen && this._rest?.park?.(() => this._teardown())) return;   // SL-16
    this._teardown();
  }

  _teardown() {
    closeQuestions(this.shadowRoot); if (this._setting) this._setting.close(true); if (this._mode) this._mode.connect();   // U6a: ingen fråga eller lägesbyte hänger kvar
    this._stop(); this._plantStopFollow();
    if (this._verOf) this._verOf.then((of) => of && of()); this._verOf = null;
    if (this._hiddenOnesOf) this._hiddenOnesOf(); this._hiddenOnesOf = undefined; this._readClose();   // fn/dolda.js: startas om vid nästa anslutning
  }

  // ---------- gränssnitt ----------
  _build() {
    const s = this.attachShadow({ mode: "open" });
    s.innerHTML = `<style>${STYLE_VAR}${CARD_CSS}${STYLE_PARTS}${ORDER_CSS}${DESIGN2_CSS}${UI_CSS}${MOTION_CSS}${REST_CSS}</style>
    <div class="kort">
      <div class="ram" style="aspect-ratio:${this._config.aspect}">
        <canvas tabindex="0" role="img" aria-label="Huset i 3D. Laddar."></canvas>
        <div class="topp">
          <div class="rad" role="group" aria-label="Visning">
            <button type="button" class="io" data-sg="inne-ute" aria-label="Visar ute. Byt till inne">${IO_ICON}<span>Ute</span></button><button type="button" class="io v2d" data-sg="2d" aria-pressed="false" aria-label="Visa som ritning i 2D">2D</button>
          </div>
          <button type="button" class="vxk" data-sg="plants" aria-pressed="false" hidden>Växter</button>
          <button type="button" class="vxf" data-sg="flytta-vaxter" aria-pressed="false" hidden>Flytta växter</button>
          <button type="button" class="zbk" data-sg="zigbee" aria-pressed="false" hidden>Zigbee-enheter</button>
          <button type="button" class="zbf" data-sg="flytta-zigbee" aria-pressed="false" hidden>Flytta enheter</button>
          <button type="button" class="lpf" data-sg="flytta-lampor" aria-pressed="false" hidden>Flytta lampor</button>
          <button type="button" class="natk" data-sg="network" aria-expanded="false" aria-controls="natval" hidden>Nät</button>
          <div class="natval" id="natval" role="group" aria-label="Visa nätet" hidden><button type="button" data-nat="wifi" data-sg="nat-wifi" aria-pressed="false">Wi-Fi-nät</button><button type="button" data-nat="zigbee" data-sg="nat-zigbee" aria-pressed="false" hidden>Zigbee-nät</button><button type="button" data-nat="cover" data-sg="nat-tackning" aria-pressed="false" hidden>Täckning</button><button type="button" data-nat="move" data-sg="nat-flytt" aria-pressed="false" hidden>Flytta noder</button></div>
        </div>
        <div class="hoger">
          <button type="button" class="sgk sg-bildknapp" data-sg="search" aria-label="Sök" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9"/></svg><span>Sök</span></button>
          <button type="button" class="lgk sg-bildknapp" data-sg="layer" aria-label="Lager" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7zm-7.6 8.2L12 14l7.6-3.8L22 11.5l-10 5-10-5zm0 4.5L12 18.5l7.6-3.8L22 16l-10 5-10-5z"/></svg><span>Lager</span></button>
          <button type="button" class="fnk sg-bildknapp" data-sg="settings" aria-label="Inställningar" aria-expanded="false" title="Inställningar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.37-2.65A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.5.5 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.5.5 0 0 0-.12.64l2 3.46a.5.5 0 0 0 .61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.04.24.25.42.49.42h4c.24 0 .45-.18.49-.42l.37-2.65a7 7 0 0 0 1.69-.98l2.49 1.01a.5.5 0 0 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64z"/></svg></button>
          <button type="button" class="hem sg-bildknapp" data-sg="restore" aria-label="Återställ vy" title="Återställ vy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg><span>Återställ vy</span></button>
        </div>
        <button type="button" class="tbk" data-sg="returnTo" hidden aria-label="Tillbaka till vyn före inflygningen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>Tillbaka</button>
        <section class="panel" hidden aria-label="Rum"></section>
        <div class="angra" hidden><span class="angratxt"></span><button type="button" class="ang" aria-keyshortcuts="Control+Z">Ångra</button><button type="button" class="gom" aria-keyshortcuts="Control+Y" hidden>Gör om</button></div>
        <p class="dolt nav-sr" aria-live="polite"></p>
        <div class="med" role="status" aria-live="polite"><span>Laddar huset…</span><button type="button" class="med-x" aria-label="Stäng meddelandet">${icon("x")}</button></div>
      </div>
      <nav class="chips" aria-label="Rum" ${this._config.chips === false ? "hidden" : ""}></nav>
      <section class="oversikt" hidden aria-label="Överblick"></section>
      <div class="chips lager" hidden role="group" aria-label="Visa på kartan (flera kan väljas)"><span class="lbl" aria-hidden="true">Visa:</span></div>
      <details class="entlista" hidden><summary>Lista</summary><ul></ul></details>
      <nav class="chips platser" hidden aria-label="Flyg till en plats utomhus"></nav>
      <div class="verktyg"><button type="button" class="export" data-sg="glb" hidden>Ladda ner 3D-modellen (.glb)</button><button type="button" class="verkt tvrum" data-sg="rum-enheter" hidden>Rum för enheterna…</button><button type="button" class="verkt tvexp" data-sg="tvilling-ut" hidden>Ladda ner tvillingfilen (.json)</button><button type="button" class="verkt tvimp" data-sg="tvilling-in" hidden>Läs in tvillingfil…</button><button type="button" class="verkt tvang" data-sg="restore" hidden>Ångra ändringar…</button></div>
      <p class="tips" hidden>Dra flyttar vyn. Högerdrag eller Ctrl-drag (på skärm: två fingrar) vrider och lutar. Nyp eller rulla zoomar mot pekaren. Dubbeltryck (dubbelklick) zoomar till det du pekar på – Tillbaka tar dig till vyn före. Tangentbord: pilar flyttar, Ctrl+pilar vrider, + och − zoomar, Backsteg = tillbaka.</p>
    </div>`;
    s.querySelector(".io").addEventListener("click", () => this.show(this._displayMode === 1 ? "utomhus" : "inomhus"));
    s.querySelector(".v2d").addEventListener("click", () => this._lat && this._lat("ritning2d", "drawing2d"));   // VY2D-1   // U6b: ett växlande chip
    {   // panelen börjar under knappraden även när den bryts på flera rader (Zigbee, Nät …)
      const peak = s.querySelector(".topp"), frame = s.querySelector(".ram");
      if (self.ResizeObserver) { const hg = s.querySelector(".hoger"), ro = new ResizeObserver(() => { frame.style.setProperty("--topph", peak.offsetTop + peak.offsetHeight + "px"); frame.style.setProperty("--hb", hg.offsetWidth + 28 + "px"); }); ro.observe(peak), ro.observe(hg) }   // HX-3b-F3: ej under .hoger
    }
    s.querySelector(".hem").addEventListener("click", () => { this._returnToClear(); this._restoreView(); });
    s.querySelector(".tbk").addEventListener("click", () => this._returnTo());
    this._readInit(s); this._multiInit(s);   // lås, Delete, krock (fn/las.js)
    this._origInit(s);   // tillbaka till automatiskt läge (fn/ursprung.js)
    this._slingInit(s); this._chooseInit(s);   // välj, avmarkera, vrid och snäpp (fn/valj.js)
    this._finInit(s);   // steglängd och mått till väggarna (fn/finjustera.js)
    this._redInit(s);   // Ångra och Gör om: knappar och tangenter (fn/redigera.js)
    s.querySelector(".fnk").addEventListener("click", () => (this._setting.open ? this._setting.close() : this._setting.openUp()));
    s.querySelector(".export").addEventListener("click", () => this._exportAll());
    s.querySelector(".tvrum").addEventListener("click", (e) => this._twin("deviceRooms", e.currentTarget));
    s.querySelector(".tvexp").addEventListener("click", (e) => this._twin("exportAll", e.currentTarget));
    s.querySelector(".tvimp").addEventListener("click", (e) => this._twin("importAll", e.currentTarget));
    s.querySelector(".tvang").addEventListener("click", (e) => this._twin("restore", e.currentTarget));   // F1
    s.querySelector(".vxk").addEventListener("click", () => this._plants(!this._plantOn));
    s.querySelector(".vxf").addEventListener("click", () => this._plantMoveMode(!this._plantMove));
    s.querySelector(".zbk").addEventListener("click", () => this._zigbee(!this._zbOn));
    s.querySelector(".zbf").addEventListener("click", () => this._zbMoveMode(!this._zbMove));
    s.querySelector(".lpf").addEventListener("click", () => this._lampMoveMode(!this._lampMove));
    moveModeInit(this, s);
    this._card = s.querySelector(".kort");
    this._canvas = s.querySelector("canvas");
    this._frame_el = s.querySelector(".ram");
    this._with = s.querySelector(".med");
    this._with.querySelector(".med-x").addEventListener("click", () => { this._with.hidden = true; this._canvas.focus({ preventScroll: true }); });   // PR-3 (PRODUKT-15): rutan över bilden går att stänga (flaggan)
    this._panel = s.querySelector(".panel"); panelMain(this);
    this._mode = new Mode(this); registerTheCard(this._mode, this);   // U6a (fn/lage.js)
    this._alarm = new Alarm(this); this._alarm.mount(s);
    this._control = new Control(this); this._control.mount(s);   // U5 (fn/styr.js)
    this._menu = new QuickMenu(this); this._menu.mount(s);
    this._sheet = new Panel(this); this._sheet.mount();   // U6a (fn/panel.js)
    this._setting = new Settings(this, { lsQuality: LS_QUALITY, qualityName: QUALITY_NAME }); this._setting.mount(s);   // U6e (fn/installningar.js)
    mountProfileView(this, s);   // U6f
    this._chipsEl = s.querySelector(".chips:not(.platser):not(.lager)");
    this._statusRow = new StatusRow(this); this._statusRow.mount(s); mountSegment(this._statusRow.lr);
    this._controlPanel = new ControlPanel(this); this._controlPanel.mount(s);   // PR-3: före rumsraden   // U6b (fn/lagesrad.js): lägesraden, rumsraden, rummets ark
    this._common = new Common(this); this._common.mount(s);   // efter lägesraden: raden står mellan rummen och arket
    this._schedule = new ScheduleSheet(this); this._schedule.mount(s);   // U6c (fn/planeraark.js)
    this._check = new CheckSheet(this); this._check.mount(s); this._explore = new ExploreSheet(this); this._explore.mount(s);   // U6d (fn/lageark.js)
    this._modesSheet = { planera: this._schedule, koll: this._check, utforska: this._explore };
    this._layerChips = new LayerChips(this); this._layerChips.mount(s);
    this._searchPanel = new SearchPanel(this); this._searchPanel.mount(s);   // NAV N3
    this._layerPanel = new LayerPanel(this); this._layerPanel.mount(s);
    this._laptop = new Laptop(this); this._laptop.mount(s);
    this._entChipsBuild();
    const pl = s.querySelector(".platser");
    for (const [nameLabel, x, z, d] of PLACES) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = nameLabel;
      b.addEventListener("click", () => this._flyTo(x, z, d));
      pl.appendChild(b);
    }
    this._panel.addEventListener("click", (e) => this._panelClick(e));
    this._panel.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "nnamn") { e.preventDefault(); this._nameSave(e.target.value); } });
    this._panel.addEventListener("change", (e) => { if (e.target.dataset.act === "ekopp" && this._entSelected) this._entConnect(this._entSelected, e.target.value || null); });
    this._panel.addEventListener("pointerdown", (e) => this._longPressStart(e));
    for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) this._panel.addEventListener(ev, () => this._longPressStop());
    s.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (this._fnOpen) return;   // panelen Inställningar tar Esc själv (fn/panel.js)
      if (this._entChoosing) { const id = this._entChoosing; this._entChoosing = null; this._message(""); this._showEnt(id, "Avbrutet."); return; }
      if (this._selected || (this._robotLayer && this._robotLayer.selected)) this._closePanel(true);
    });
  }

  _message(t) {
    this._with.hidden = !t;
    if (t && this._fnOpen) this._setting.status(t);   // syns även i panelen
    this._with.firstElementChild.textContent = this._withT = t || "";   // HX-3b: _medT = texten som visades (kan översättas i DOM)   // töm live-regionen så att skärmläsare inte hittar "Laddar huset…" efter start (GENOMGANG #10)
  }
  // synliga fel (GENOMGANG #10): i stället för tysta catch. Alltid i konsolen; admin ser en diskret rad sist i översikten.
  _error(what, e) {
    console.warn("sg-hus-3d: " + what, e);
    const l = this._errorLog = this._errorLog || [];
    l.unshift({ what, txt: (e && (e.message || e.code)) || String(e || ""), t: new Date() }); l.length = Math.min(l.length, 20);
    if (!this.isAdmin() || !this.shadowRoot || !this.shadowRoot.querySelector(".oversikt")) return;
    const r = this._ovRow("error"); r.classList.add("varn");
    if (!r.firstChild) {
      r.innerHTML = '<span class="ovt" role="status"></span><button type="button" data-act="felbort">Dölj</button><details class="ovlista"><summary>Visa vad</summary><ul></ul></details>';
      r.addEventListener("click", (x) => { if (x.target.closest("[data-act=felbort]")) { this._errorLog = []; this._ovTakeAway("error"); } });
    }
    const kl = (d) => d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    r.querySelector(".ovt").innerHTML = `<b>${l.length === 1 ? "En sak" : l.length + " saker"} gick inte att läsa in</b> <span class="ovs">· senast ${esc(l[0].what)} ${kl(l[0].t)} (syns bara för admin)</span>`;
    r.querySelector("ul").innerHTML = l.map((f) => `<li class="ovs">${kl(f.t)} · ${esc(f.what)}: ${esc(f.txt)}</li>`).join("");
  }

  // ---------- livscykel ----------
  async _start() {
    if (this._running) return;
    this._running = true;
    const id = this._startId = (this._startId || 0) + 1;   // ett nytt _stopp/_start under en await gör den här starten ogiltig
    const lat = this._lat = (f, a) => import(new URL(`./fn/${moduleFile(f)}.js` + new URL(import.meta.url).search, import.meta.url).href).then((m) => (m[a] || m[{ ritning2d: "drawing2d", glFel: "glError" }[a]])(this), (e) => console.error("sg-hus-3d:", f, e));   // lat-laddat, bara med inställningen
    this._displayMode = this._displayMode || (this._config.start === "inomhus" ? 1 : 0);
    this._e = this._displayMode;
    try { assignDesign(this, this._config); this._touch6 = designOn(this) ? new Motion(this) : null; if (this._touch6) this._touch6.skeleton(); } catch (e) { console.error("sg-hus-3d: rörelse", e); this._touch6 = null; }   // PR-6: skelettet före hämtningen      // 0 = utomhus (tak på), 1 = inomhus (tak lyft)
    try {
      this._data = await this._modelRefChoice(this._demohus() ? null : await retrieve(modelUrl(this._config)).then(modelOwnLightStrings, (e) => { if (e.message != 404) throw e; this._withoutHouse = 1; return null; }));   // beta: ny installation utan hus.json
      if (!this._data) throw 0;
      if (this._isLgh() && !this._lghStarted) { this._lghStarted = true; this._displayMode = this._e = 1; }   // LG-3: lägenheten startar alltid med sänkta väggar (Ute/Inne betyder inget utan tak och tomt)
    } catch (e) {
      this._running = false;
      idleCoverAway(this);
      this._message("Kunde inte ladda husmodellen. Ladda om sidan.");
      return;
    }
    if (id !== this._startId) return;
    if (!this.isConnected) { this._running = false; return; }
    try {
      this._initGL();
      if (this._level.pbr) {
        let mod = null;
        try { mod = await import(REAL_MODULE); } catch (e) { console.error("sg-hus-3d: ultra", e); }
        if (id !== this._startId) return;
        try { if (!mod) throw new Error("realism.js saknas"); this._real = mod.create(this); this._real.renderEngine(); }
        catch (e) { console.error("sg-hus-3d: ultra", e); this._real = null; this._q = "high"; this._level = LEVEL.high; this.setAttribute("data-kvalitet", "high"); }
      }
      if (!this.isConnected) { this._running = false; if (this._renderer) { this._renderer.dispose(); this._renderer = null; } return; }
    } catch (e) {
      console.error("sg-hus-3d:", e);
      this._running = false;
      idleCoverAway(this); this._glE = e; lat("glfel", "glFel");
      return;
    }
    try { this._buildScen(this._data); }
    catch (e) { if (!this._real) { idleCoverAway(this); this._message("Kunde inte rita huset. Ladda om sidan."); throw e; } console.error("sg-hus-3d: ultra", e); this._ultraError(); return; }
    try { this._scen5 = designOn(this) ? new Scen(this) : null; if (this._scen5) this._scen5.build(this._data); } catch (e) { console.error("sg-hus-3d: scen", e); this._scen5 = null; }   // PR-5: fel här får aldrig stoppa kortet
    this._buildChips();
    this._modelRefData = this._data;
    this._message(this._data.exampleHouse && this.isAdmin() ? "Inget eget hus än – detta är ett exempelhus. Rita ditt: Planera → Rita huset." : "");
    this._sig = null;
    if (this._hass) { this._sig = this._signatur(); }
    this._first = true;
    this._apply();
    this._first = false;
    this._assignDisplayMode(this._e, false);
    this._listen();
    this._plantListen();
    this._buildTvMusic();
    this._newerDone = true; this._newerLamps(); if (this._hass && !this._lampLast) this._lampRead();   // vänta inte på nästa händelse: en flytt innan dess skrev över det sparade
    this._alwaysStart();
    this._hiddenOnesStart(); this._readStart();   // fn/dolda.js, fn/las.js
    this._seasonalApply(); this._seasonColors();
    await this._fnStart();   // funktionerna (Växter, Zigbee, Visa: …) startas av sina moduler, bara de som är på
    if (!this._scen) return;
    this._size();
    this._drawNow();
    this.dispatchEvent(new CustomEvent("sg-hus-klar"));
    if (this._touch6) this._touch6.wakeUp().catch((e) => console.error("sg-hus-3d: rörelse", e));   // PR-6 Uppvaknandet
    try { this._rest = designOn(this) && idleMode(this._config) ? new IdleCard(this) : null; if (this._rest) this._rest.start(); } catch (e) { console.error("sg-hus-3d: vilokortet", e); idleCoverAway(this); this._rest = null; }   // PR-7: fel här får aldrig stoppa kortet
    if (this._config.panel === "wall" || this._config.modeKey === "wall" || /[?&]panel=vagg/.test(location.search)) lat("vaggpanel", "wall");
    if (/[?&]fran=snabb/.test(location.search + location.hash)) lat("returnTo", "returnTo");   // SK-14
    this._flyFromLink();
  }
  // notis → plats (GENOMGANG #14): "#sg-hus?flyg=<entity>" (eller ?flyg= i adressen) flyger dit och markerar. Samma länk hanteras en gång.
  _flyFromLink() {
    if (!this._scen) return;
    const l = window.location, q = (l.hash.split("?")[1] || "") + "&" + l.search.slice(1);
    const sp = new URLSearchParams(q), id = sp.get("flyg"), room = sp.get("rum"), keyName = l.pathname + l.search + l.hash;
    if ((!id && !room) || keyName === this._flyLink) return;
    this._flyLink = keyName;
    if (room && this._groupData(room)) return this._chooseGroup(room, true);   // SK-22: rumsklick i snabbkortet = rumsklick i 3D
    if (!id) return;
    const st = this._hass && this._hass.states[id], nameLabel = (st && st.attributes.friendly_name) || id;
    const p = this._entPoint(id);
    if (!p) { this._error("länken ?flyg=", new Error(`${id} har ingen plats i huset`)); this._message(`Hittar inte ${nameLabel} i huset.`); setTimeout(() => this._message(""), 3000); return; }
    const ok = this._fn && this._fn.activeOnes.get("everythingOk"), alla = !this._fn || this._fn.profile() === "alla";
    this._flyToEnt(id);
    if (alla && ok && ok.link) ok.link(id);   // U7 p7: Koll öppnas med raden i fokus, om saken står där
  }
  // flyger till en enhet och ramar in platsen en stund. false = den har ingen plats i huset
  _flyToEnt(id) {
    const p = this._entPoint(id); if (!p) { this._message(`${this._name(id)} har ingen plats i 3D-huset.`); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500); return false; }
    if (this._displayMode !== 1 && this._entRoom(id)) this._assignDisplayMode(1, !this._withoutMotion());
    this._flyTo(p.x, p.z, 16);
    this._highlight("selected", null, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.9, 0.9, 0.9)));
    clearTimeout(this._showT); this._showT = setTimeout(() => { if (this._scen) this._highlight("selected", null); }, 8000);
    return true;
  }

  _stop() {
    if (this._slingE) this._slingOf(); this._saverForget([]); this._slingStop();   // det som väntar sparas medan formerna finns kvar
    if (this._handDrag) this._handEnd(true); if (this._plantDrag) this._chooseCancel(); if (this._multiOf) this._multiOf(); if (this._pointAtT) this._pointAtT.end(true); this._pointAtClose();   // medan scenen finns: annars hänger lyssnarna kvar
    this._startId = (this._startId || 0) + 1;
    this._redTouched = null; this._lampDone = false; this._undoClear(this._fmBuilding && ((a) => a.id !== "test"));   // Ångra överlever ombyggnaden efter att en möbel sparats: lägena är absoluta och tas i tur och ordning
    clearTimeout(this._entWithT);
    if (this._control) this._control.stop();
    this._running = false;
    if (this._fn) this._fn.haltAll();
    clearInterval(this._fnTimer); this._fnRetrieved = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    clearTimeout(this._ltTimer);
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    document.removeEventListener("visibilitychange", this._shown);
    if (this._controls) this._controls.dispose();
    if (this._scen) {
      this._scen.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of this._allMat || []) m.dispose();
      for (const t of this._textures || []) t.dispose();
    }
    if (this._real) { this._real.stop(); this._real = null; }
    if (this._composer) { this._composer.dispose(); this._composer = null; }
    if (this._renderer) { this._renderer.dispose(); this._renderer.forceContextLoss(); this._renderer = null; this._canvasEnd = this._canvas; }
    this._scen = null; this._controls = null; this._modelRefData = null; this._anim = null; this._cctv = null;
    if (this._scen5) { this._scen5.tidy(); this._scen5 = null; }
    if (this._rest) { this._rest.tidy(); this._rest = null; }
    if (this._touch6) { this._touch6.tidy(); this._touch6 = null; }
    this._ground = null; this._darkMesh = null; this._itemsC = null; this._objB = null; this._hoverObj = null; this._entChoosing = null;
    this._zbRes = null; this._zbGroup = null; this._zbMesh = null; this._entGroup = null; this._entMesh = null; this._entBuilt = false;
  }

  _initGL() {
    let q = determineQuality(this._config.quality), saved = null;
    try { saved = localStorage.getItem(LS_QUALITY); } catch (e) {}
    this._qAuto = (!this._config.quality || this._config.quality === "auto") && !(saved && saved in LEVEL);   // bara Auto får sänkas av vakten
    if (this._qAuto && this._autoRoof && LEVEL_ORDER.indexOf(q) > LEVEL_ORDER.indexOf(this._autoRoof)) q = this._autoRoof;
    if (q === "ultra" && this._noneUltra) q = "high";   // Ultra startade inte (shaderfel) – Hög resten av sidvisningen
    this._fpsGuard = this._qAuto && AUTO_STEP[q] ? { time: 0, frames: 0, drag: 0 } : null;
    this._q = q; this._level = LEVEL[q]; this.setAttribute("data-kvalitet", q);
    const r = new THREE.WebGLRenderer({ canvas: this._canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this._level.shadows;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this._renderer = r;
    // iPad/Safari: rendermål och skuggkartor hålls ≤ 2048 px
    this._maxTex = Math.min(this._level.tex, r.capabilities.maxTextureSize || 2048);
  }

  _listen() {
    const c = this._canvas;
    this._ro = new ResizeObserver(() => { this._size(); this._drawNow(); });
    this._ro.observe(this._frame_el);
    this._visible = true;
    this._io = new IntersectionObserver((es) => {
      this._visible = es[es.length - 1].isIntersecting && !document.hidden;
      if (this._visible) this._drawNow();
    });
    this._io.observe(c);
    this._shown = () => { this._visible = !document.hidden; if (this._visible) this._drawNow(); };
    document.addEventListener("visibilitychange", this._shown);
    // tryck (klick utan drag) och hover (bara mus, strypt)
    let downward = null;
    let holdT = 0; const release = () => { clearTimeout(holdT); downward = null; };   // U5: håll = snabbmenyn; rörelse, två fingrar eller avbrott räknas inte
    c.addEventListener("pointerdown", (e) => {
      release(); if (!e.isPrimary || e.button > 0) return;
      downward = { x: e.clientX, y: e.clientY, t: performance.now() };
      const ev = { clientX: e.clientX, clientY: e.clientY };
      holdT = setTimeout(() => { if (!downward) return; if (this._hold(ev)) downward = null; }, HOLD_MS);
    });
    c.addEventListener("pointermove", (e) => { if (downward && e.isPrimary && Math.hypot(e.clientX - downward.x, e.clientY - downward.y) >= MOTION_PX) release(); });
    c.addEventListener("pointercancel", release);
    c.addEventListener("pointerup", (e) => {
      clearTimeout(holdT); if (!downward) return;
      const touchedIt = Math.hypot(e.clientX - downward.x, e.clientY - downward.y), time = performance.now() - downward.t;
      downward = null;
      if (touchedIt < MOTION_PX && time < 600) {
        const now = performance.now(), f = this._lastPress;
        if (f && now - f.t < 380 && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 28) { this._lastPress = null; if (!f.controlled) this._centerOn(e); return; }   // U5: andra trycket på en lampa växlar inte tillbaka och centrerar inte
        this._lastPress = { x: e.clientX, y: e.clientY, t: now };
        const tr = this._lastPress; tr.controlled = this._pressOn(e) === true;
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      if (this._plantMove || this._zbMove || this._lampMove || this._entMove) return;   // flyttläget sköter pekaren och konturen själv (nedan) – två som satte pekaren fick den att flimra
      const now = performance.now();
      if (now - (this._hoverT || 0) < 80) return;
      this._hoverT = now;
      const vx = this._pickUpPlant(e) || this._pickUpZb(e) || (this._networkLayer && this._networkLayer.pickUp(e)) || (this._robotLayer && this._robotLayer.pickUp(e)) || (this._cctvLayer && this._cctvLayer.pickUp(e)) || this._pickUpEnt(e);
      const tr = vx ? null : this._pickUp(e);
      const g = vx ? null : this._group(tr);
      const kl = !vx && tr && this._clickableItems(tr.object.name) ? tr.object.name : null;
      let lamp = null;
      if (!vx && !kl) { const en = this._pickUpEntity(e); if (en && en.startsWith("light.")) lamp = en; }
      const hk = kl || (lamp ? "L:" + lamp : null);
      if (hk !== this._hoverObj) { this._hoverObj = hk; if (lamp) this._highlightLampItem(lamp); else this._highlight("hover", kl); }
      c.style.cursor = vx || g || kl || lamp || (tr && /^trad_\d+_/.test(tr.object.name)) ? "pointer" : "";
      if (g !== this._hover) { this._hover = g; this._floorColor(); this._drawNow(); }
    });
    c.addEventListener("pointerleave", () => { if (this._moveHov) this._moveHover(); if (this._hoverObj) { this._hoverObj = null; this._highlight("hover", null); } if (this._hover) { this._hover = null; c.style.cursor = ""; this._floorColor(); this._drawNow(); } });
  }

  // ---------- scen ----------
  _buildScen(d) {
    const scen = new THREE.Scene();
    this._scen = scen;
    this._allMat = []; this._textures = [];
    this._room = d.room.map((r) => Object.assign({}, r));
    const base = {};
    const mat = (nameLabel, clone) => {
      const m = d.material[nameLabel] || { c: "#999999" };
      if (!clone && base[nameLabel]) return base[nameLabel];
      const o = m.o != null ? m.o : 1;
      const eg = { color: m.c, side: THREE.DoubleSide, transparent: o < 1, opacity: o, depthWrite: o >= 1 };
      const x = this._real ? this._real.material(nameLabel, eg) : new THREE.MeshLambertMaterial(eg);
      x.userData.baseColor = new THREE.Color(m.c); x.userData.nameLabel = nameLabel; x.userData.baseTrans = o < 1; x.userData.baseOp = o;
      this._allMat.push(x);
      if (!clone) base[nameLabel] = x;
      return x;
    };
    const shadow = this._level.shadows;
    const grp = { house: new THREE.Group(), roof: new THREE.Group(), wall: new THREE.Group(), carU: new THREE.Group(), carG: new THREE.Group() };
    scen.add(grp.house, grp.roof, grp.wall, grp.carU, grp.carG);
    this._roof = grp.roof; this._wall = grp.wall; this._carU = grp.carU; this._carG = grp.carG;
    const iRoof = new Set(d.groups.roof), iWall = new Set(d.groups.wall);
    const floorOf = {}, windowPaneOf = {};
    for (const r of this._room) { floorOf[r.floor] = r; for (const f of r.windowPane) windowPaneOf[f] = r; }
    this._roomGroup = {};                       // rum-id -> grupp
    for (const g of d.roomGroups) for (const id of g.room) this._roomGroup[id] = g;
    const lampOf = d.hooks.lampObject;
    const snowGoal = d.snow;
    const openingName = new Set();
    for (const o of d.openings) for (const n of o.object) openingName.add(n);
    const gateName = new Set(Object.values(d.entityList.garageDoor));
    this._floor = []; this._windowPane = []; this._lamps = []; this._snow = []; this._roofMat = [];
    this._meshPerName = {}; this._pickGoal = []; this._lampM = null; this._lampLast = false; this._lampSelected = null; this._glowL = null;
    const bucket = {};     // sammanslagna nät per grupp + material
    this._armMesh = [];
    const add = (mesh, g, discard, take) => { mesh.castShadow = discard && shadow; mesh.receiveShadow = take && shadow; g.add(mesh); this._pickGoal.push(mesh); };

    const decal = (n, m) => { if (!/^skylt_/.test(n)) return; forward(m, n === "skylt_svart" ? 2 : 1); };   // sopkärlens skyltar och bokstäver (HM-33) ligger mm framför ytan: flimrade på avstånd (16-bitars djup); bokstaven vinner över skylten
    const ON_THE_GROUND = /^(mark_(?!tomt)|utekok_golv|stigplatta|navimow_station)/;   // ytor som ligger strax över gräset (uppfart, plattor, laddarens platta)
    const tvName = new Set((d.tv || []).flatMap((t) => t.obj));
    const withTree = new Set((d.tree || []).flatMap((t) => t.including || []));   // objekt som följer ett kopplat träd (tallens strålkastare): eget nät   // TV-skärmarna får egen mesh (lyser när TV:n används)
    // #29a2: var varje möbel (hus.json "mobler") ligger i de sammanslagna näten, så att den kan gömmas medan den flyttas (_mobDolj)
    this._mobPart = {}; const mobOf = d.furnishings ? (n) => { const g = furnitureOf(d, n); return Object.prototype.hasOwnProperty.call(d.furnishings, g) ? g : null; } : () => null;
    const zbFm = Object.fromEntries(Object.values(zigbee3d.ZB_ITEMS).map((n) => [n, 1]));
    for (const o of d.object) {
      if (/^golv_.+_fog$/.test(o.n)) continue;   // HM-52: fogen finns i texturen
      const car = o.n.startsWith("bilg_") ? grp.carG : o.n.startsWith("bil_") ? grp.carU : null;
      const g = car || (iRoof.has(o.n) ? grp.roof : iWall.has(o.n) ? grp.wall : grp.house);
      const flat_ = /^(mark_|golv_|dack_|sockel|utekok_golv|stigplatta)/.test(o.n);
      const ownOne = flat_ || g === grp.roof || /^trad_\d+_/.test(o.n) || withTree.has(o.n) || o.n in floorOf || o.n in windowPaneOf || o.n in lampOf || o.n in snowGoal
        || openingName.has(o.n) || gateName.has(o.n) || tvName.has(o.n) || o.n === d.entityList.read_object || (d.clickable && o.n in d.clickable) || o.fm || o.n in zbFm || NEIGHBOUR.test(o.n);   // GRANNE: följer Grannskapet. zbFm: UTM-3 sensorns föremål. o.fm: föremål tillagt i kortet (#27) – eget nät, kan döljas medan det ändras
      if (!ownOne && ARM_RE.test(o.n)) {
        const fam = armFamily(o.n);
        for (const part of o.d) (bucket["a|" + (g === grp.wall ? "v|" : "h|") + fam + "|" + part.m] ||= { g, m: part.m, l: [], nameLabel: fam }).l.push(flat(part));
        continue;
      }
      for (const part of o.d) {
        const arr = flat(part);
        if (!ownOne) {
          const k = (g === grp.wall ? "v|" : car ? (car === grp.carG ? "g|" : "u|") : "h|") + part.m, h = (bucket[k] ||= { g, m: part.m, l: [], n: 0 });
          const mob = g === grp.house && !car ? mobOf(o.n) : null;
          if (mob) (h.r ||= []).push([mob, h.n, arr.pos.length]);
          h.l.push(arr); h.n += arr.pos.length;
          continue;
        }
        const m = mat(part.m, true);
        if (ON_THE_GROUND.test(o.n)) forward(m);   // ligger 1–5 cm över gräset: ingen flimmer
        decal(part.m, m);
        if (part.po) { m.polygonOffset = true; m.polygonOffsetFactor = -part.po; m.polygonOffsetUnits = -2 * part.po; }   // mattor (fn/byggsats.js mattLager): den översta vinner alltid
        const mesh = new THREE.Mesh(geometry([arr]), m);
        mesh.name = o.n; if (part.r) mesh.userData.r = part.r; if (o.s) mesh.geometry.userData.sides = o.s;   // KOK-2: listens sträckor ur exporten
        (this._meshPerName[o.n] ||= []).push(mesh);
        const glass = m.transparent;
        add(mesh, g, !glass && !flat_, g !== grp.roof);   // taken tar inte emot skugga (annars skuggar plattans egen undersida)
        if (o.n in floorOf) this._floor.push({ m, room: floorOf[o.n], group: this._roomGroup[floorOf[o.n].id] || null });
        if (o.n in windowPaneOf || /^(fonster_|altandorr_)/.test(o.n)) this._windowPane.push({ m, room: windowPaneOf[o.n] || null });
        if (o.n in lampOf && !part.dark) this._lamps.push({ m, ent: lampOf[o.n] });
        if (o.n in snowGoal) { const gray = /^mark_u/.test(o.n); this._snow.push({ m, snow: new THREE.Color(gray ? 0xd3dbe6 : snowGoal[o.n]), gray }); }
        if (o.n === d.entityList.read_object) this._readMat = m;
        if (g === grp.roof) this._roofMat.push(m);
      }
    }
    for (const k in bucket) {
      const h = bucket[k];
      const mesh = new THREE.Mesh(geometry(h.l), mat(h.m, false));
      decal(h.m, mesh.material);
      mesh.name = h.nameLabel || "samling_" + k;
      if (h.nameLabel) { (this._meshPerName[h.nameLabel] ||= []).push(mesh); this._armMesh.push(mesh); }
      for (const [mob, s, len] of h.r || []) (this._mobPart[mob] ||= []).push({ mesh, s, len });
      add(mesh, h.g, !mat(h.m, false).transparent, true);
    }
    this._neighbourVision();   // grannens bod m.m. (granne_*) bara med Grannskapet
    this._buildOpenings(d);
    this._buildOutdoor(d);
    this._lat("golvtextur", "connect");   // HM-52
    this._buildPolar(d, floorOf, windowPaneOf);

    // ljus
    this._skyDomeCanvas = document.createElement("canvas");
    this._skyDomeCanvas.width = 4; this._skyDomeCanvas.height = 256;
    this._skyDome = new THREE.CanvasTexture(this._skyDomeCanvas);
    this._skyDome.colorSpace = THREE.SRGBColorSpace;
    this._textures.push(this._skyDome);
    scen.background = this._skyDome;
    this._hemi = new THREE.HemisphereLight(0xdfeeff, 0xbfb59a, 1.0);
    scen.add(this._hemi);
    this._sun = new THREE.DirectionalLight(0xffffff, 1);
    this._sun.target.position.copy(MIDDLE);
    scen.add(this._sun, this._sun.target);
    this._moon = new THREE.DirectionalLight(0xbfcfff, 0.3);
    this._moon.position.set(26, 42, -30);   // månen bakom huset (nordost) – huset blir en mörk siluett mot kameran
    scen.add(this._moon);
    if (this._level.shadows) {
      const s = this._sun.shadow, k = 28;
      s.mapSize.set(Math.min(2048, this._maxTex), Math.min(2048, this._maxTex));
      s.camera.left = -k; s.camera.right = k; s.camera.top = k; s.camera.bottom = -k;
      s.camera.near = 5; s.camera.far = 180;
      s.bias = -0.0015; s.normalBias = 0.3; s.radius = 2;
      this._sun.castShadow = true;
    }
    if (this._real) this._real.scen();
    this._lightPool(scen, this._level.point);   // fn/lampor3d.js + fn/ljusbudget.js (N9 L3)

    // kamera och kontroller
    this._cam = new THREE.PerspectiveCamera(30, 1.6, 2.5, 320)   // större near = bättre djupprecision (ingen z-fighting på platta/telefon med 16-bitars djup);
    this._restoreView(true);
    const c = new OrbitControls(this._cam, this._canvas);
    c.enableDamping = true; c.dampingFactor = 0.12;
    c.minDistance = 1.5; c.maxDistance = 120;   // nära går bra: kamerans near följer avståndet (_ram)
    c.keyPanSpeed = 10;   // piltangenterna: lite snabbare än standard 7 (ägaren 2026-12-10)
    c.minPolarAngle = 0.08; c.maxPolarAngle = Math.PI / 2 - 0.06;
    c.screenSpacePanning = false;
    c.target.copy(MIDDLE);
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };   // FX-e: som Google Maps – dra flyttar, höger/Ctrl-dra vrider
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.zoomToCursor = true;
    c.listenToKeyEvents(this._canvas);
    c.addEventListener("change", () => { this._limit(); this._drawNow(); });
    c.addEventListener("start", () => { this._touch = true; this._cctv = null; this._drawNow(); });
    c.addEventListener("end", () => { this._touch = false; this._drawNow(); this._fpsDecision(); });
    this._controls = c;
    if (this._level.bloom) this._buildComposer();
  }

  // öppningar (magnetsensorer): bågen/dörrbladet svänger kring en gångjärnslinje
  _buildOpenings(d) {
    this._opening = [];
    for (const o of d.openings) {
      const meshes = o.object.flatMap((n) => this._meshPerName[n] || []);
      if (!meshes.length) continue;
      const box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      const mn = box.min, mx = box.max;
      const along = o.axisLine;                              // väggens riktning (x eller z)
      let norm = along === "x" ? new THREE.Vector3(0, 0, o.out) : new THREE.Vector3(o.out, 0, 0);
      let hinge, axis, ang;
      if (o.led) {
        // ritade väggar i valfri vinkel (husritaren): gångjärnspunkt p, riktning längs bladet u och utåt n kommer med öppningen (m)
        const u = new THREE.Vector3(o.led.u[0], 0, o.led.u[1]);
        norm = new THREE.Vector3(o.led.n[0], 0, o.led.n[1]);
        if (o.hingeSide === "slide") {   // skjutdörren glider längs väggen i stället för att svänga
          hinge = new THREE.Vector3(o.led.p[0], 0, o.led.p[1]); axis = null; ang = u.multiplyScalar(o.led.b);
        } else if (o.hingeSide === "peak") {
          hinge = new THREE.Vector3(o.led.p[0] + u.x * o.led.b / 2, mx.y, o.led.p[1] + u.z * o.led.b / 2);
          axis = u.clone(); ang = (35 * Math.PI) / 180;
          if (new THREE.Vector3(0, -(mx.y - mn.y), 0).applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        } else {
          hinge = new THREE.Vector3(o.led.p[0], 0, o.led.p[1]);
          axis = new THREE.Vector3(0, 1, 0); ang = ((o.door ? 80 : 55) * Math.PI) / 180;
          if (u.clone().applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        }
      } else if (o.hingeSide === "peak") {
        // överkantshängt: gångjärnet i överkanten, nederkanten svänger ut ca 35°
        hinge = new THREE.Vector3((mn.x + mx.x) / 2, mx.y, (mn.z + mx.z) / 2);
        axis = along === "x" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const lowered = new THREE.Vector3(0, -(mx.y - mn.y), 0);
        ang = (35 * Math.PI) / 180;
        const test = lowered.clone().applyAxisAngle(axis, ang);
        if (test.dot(norm) < 0) axis.negate();
      } else {
        // sidohängt: gångjärn i ena ändan (öster/norr), bladet svänger ut
        hinge = along === "x" ? new THREE.Vector3(mx.x, 0, (mn.z + mx.z) / 2) : new THREE.Vector3((mn.x + mx.x) / 2, 0, mn.z);
        axis = new THREE.Vector3(0, 1, 0);
        const leaf = along === "x" ? new THREE.Vector3(mn.x - mx.x, 0, 0) : new THREE.Vector3(0, 0, mx.z - mn.z);
        ang = ((o.door ? 65 : 55) * Math.PI) / 180;
        const test = leaf.clone().applyAxisAngle(axis, ang);
        if (test.dot(norm) < 0) axis.negate();
      }
      const pivot = new THREE.Group();
      pivot.position.copy(hinge);
      const parentEl = meshes[0].parent;
      parentEl.add(pivot);
      for (const m of meshes) { pivot.add(m); m.position.sub(hinge); }
      this._opening.push({ ent: o.ent, pivot, axis, ang, home: hinge, k: 0, goal: 0 });
    }
    // garageportar: glider upp och in i taket (skalas ihop mot överkanten)
    this._gates = [];
    for (const [ent, nameLabel] of Object.entries(d.entityList.garageDoor)) {
      const meshes = this._meshPerName[nameLabel] || [];
      const h = meshes.reduce((y, m) => (m.geometry.computeBoundingBox(), Math.max(y, m.geometry.boundingBox.max.y)), 0);   // överkanten står still
      if (meshes.length) this._gates.push({ ent, meshes, k: 0, goal: 0, h });
    }
  }

  _setOpening(o) {
    const k = o.k * (2 - o.k);
    if (o.axis) o.pivot.quaternion.setFromAxisAngle(o.axis, o.ang * k);
    else o.pivot.position.copy(o.home).addScaledVector(o.ang, k);
  }

  _setGate(p) {
    const s = 1 - 0.93 * p.k;
    for (const m of p.meshes) { m.scale.y = s; m.position.y = p.h * (1 - s); }
  }

  // utelampor: små glödande punkter / ljuspölar
  _buildOutdoor(d) {
    const tex = glowTexture(255, 255, 255);        // vit textur – färgen sätts live av lampans egen färg
    this._textures.push(tex);
    this._outdoor = [];
    const size = { lightString: 0.6, list: 0.4, wallStrip: 0.4, sheen: 2.2, point: 1.0, allowList: 0.4, cold: 2.2, lantern: 1.0, wallLantern: 0.85, deckString: 0.38, whiteWall: 1.3 };
    // ljuspöl på marken per lampa (radie i m): det som gör att man ser på håll att utebelysningen är tänd (som i husbilden)
    const POLE = { lightString: 1.5, list: 0.8, wallStrip: 1.0, point: 1.6, allowList: 1.2, cold: 4.5, lantern: 2.2, wallLantern: 2.0, deckString: 1.0, whiteWall: 2.8 };
    const groundY = (d.mark && d.mark.level) || 0, boxes = (d.room || []).map((r) => r.box);
    const hx = boxes.length ? [Math.min(...boxes.map((b) => b[0])), Math.max(...boxes.map((b) => b[2]))] : [0, 0];
    const hz = boxes.length ? [Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[3]))] : [0, 0];
    const out = (x, z) => {   // ut från huset: lampor på fasaden får pölen framför väggen, inte under taket
      const dx = x < hx[0] ? -1 : x > hx[1] ? 1 : 0, dz = z < hz[0] ? -1 : z > hz[1] ? 1 : 0;
      if (dx || dz) return [dx, dz];
      const ax = Math.min(x - hx[0], hx[1] - x), az = Math.min(z - hz[0], hz[1] - z);
      return ax < az ? [x - hx[0] < hx[1] - x ? -1 : 1, 0] : [0, z - hz[0] < hz[1] - z ? -1 : 1];
    };
    const poleGeo = new THREE.PlaneGeometry(1, 1); poleGeo.rotateX(-Math.PI / 2);
    const poleM4 = new THREE.Matrix4(), poleQ = new THREE.Quaternion();
    const whites = { allowList: true, cold: true, whiteWall: true };   // utan färguppgift lyser dessa kallvitt (foto), övriga 2700 K
    this._outdoorBuild = (u) => {   // en post i utelampor -> posten i _ute; används även av fn/slinga.js
      const std = whites[u.style] ? [240, 244, 255] : WARM;
      if (u.style === "sheen") {
        // ljus som faller på marken/trappan (t.ex. entrélampan under verandataket): platt mjuk ljuspöl,
        // inte en sprite – en sprite vänder sig mot kameran och ser ut som en svävande genomskinlig boll
        const group = new THREE.Group(), mats = [];
        for (const [x, h, z] of u.p) {
          const geo = new THREE.PlaneGeometry(1.9, 1.5); geo.rotateX(-Math.PI / 2);
          const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, color: 0xffd470 });
          this._allMat.push(m); m.userData.base = 0.85; mats.push(m);
          const pole = new THREE.Mesh(geo, m);
          pole.position.set(x, h + 0.01, z); pole.renderOrder = 5;
          group.add(pole);
        }
        group.visible = false;
        this._scen.add(group);
        this._outdoor.push({ pts: group, style: u.style, ent: u.ent, std, mat: mats, follow: u.follow, d0: u.d0 });
        return this._outdoor[this._outdoor.length - 1];
      }
      const pos = new Float32Array(u.p.length * 3);
      u.p.forEach(([x, h, z], i) => { pos[i * 3] = x; pos[i * 3 + 1] = h < 0.3 ? h + 0.12 : h; pos[i * 3 + 2] = z; });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ map: tex, size: size[u.style] || 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, color: toHex(std) });
      this._allMat.push(m); m.userData.base = 1;
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 6;
      this._scen.add(pts);
      // pölarna: högst 6 per lampa (slingor glesas ut och får större pölar som flyter ihop), en InstancedMesh = ett ritanrop
      const R = POLE[u.style] || 1.4, step = Math.max(1, Math.ceil(u.p.length / 6)), r = R * Math.min(2.4, Math.sqrt(step));
      const modes = []; for (let i = 0; i < u.p.length; i += step) if (u.p[i][1] <= 6) modes.push(u.p[i]);
      let pole = null, pm = null;
      if (modes.length) {
        pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: toHex(std) });
        this._allMat.push(pm);
        pole = new THREE.InstancedMesh(poleGeo, pm, modes.length);
        modes.forEach(([x, , z], i) => { const [ox, oz] = out(x, z); poleM4.compose(new THREE.Vector3(x + ox * r * 0.55, groundY + 0.015, z + oz * r * 0.55), poleQ, new THREE.Vector3(r * 2, 1, r * 2)); pole.setMatrixAt(i, poleM4); });
        pole.instanceMatrix.needsUpdate = true; pole.frustumCulled = false; pole.visible = false; pole.renderOrder = 5;
        this._scen.add(pole);
      }
      // vagglist: ledlist under takfoten som tvättar fasaden nedåt (foto förrådet 2026-12-06) – ljust band under listen som tonar ut mot marken
      let vm = null;
      if (u.style === "wallStrip" && u.p.length > 1) {
        if (!this._laundryTex) {
          const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128;
          const cx = cv.getContext("2d"), gr = cx.createLinearGradient(0, 0, 0, 128);
          gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(0.7, "rgba(255,255,255,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          cx.fillStyle = gr; cx.fillRect(0, 0, 4, 128);
          this._laundryTex = new THREE.CanvasTexture(cv); this._textures.push(this._laundryTex);
        }
        vm = new THREE.MeshBasicMaterial({ map: this._laundryTex, transparent: true, depthWrite: false, opacity: 0, color: toHex(std), side: THREE.DoubleSide });
        this._allMat.push(vm);
        const mx = u.p.reduce((a, q) => a + q[0], 0) / u.p.length, mz = u.p.reduce((a, q) => a + q[2], 0) / u.p.length;
        const grain = []; let run = [u.p[0]];   // dela i raka sträckor (en per vägg) där punkterna hoppar
        for (let i = 1; i < u.p.length; i++) { const a = u.p[i - 1], b = u.p[i]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.3) { grain.push(run); run = []; } run.push(b); }
        grain.push(run);
        const vpos = [], vuv = [];
        for (const r of grain) {
          if (r.length < 2) continue;
          const a = r[0], b = r[r.length - 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
          let nx = -dz / L, nz = dx / L; if (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[2] + b[2]) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
          const o = 0.03, A = [a[0] + nx * o, a[2] + nz * o], B = [b[0] + nx * o, b[2] + nz * o];
          vpos.push(A[0], a[1], A[1], A[0], groundY, A[1], B[0], b[1], B[1], B[0], b[1], B[1], A[0], groundY, A[1], B[0], groundY, B[1]);
          vuv.push(0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0);
        }
        if (vpos.length) {
          const vg = new THREE.BufferGeometry();
          vg.setAttribute("position", new THREE.Float32BufferAttribute(vpos, 3)); vg.setAttribute("uv", new THREE.Float32BufferAttribute(vuv, 2));
          const tv = new THREE.Mesh(vg, vm); tv.renderOrder = 5; tv.frustumCulled = false;
          pts.add(tv);   // följer lampans synlighet och flytt
        } else vm = null;
      }
      this._outdoor.push({ pts, pole, pm, vm, br: 0, style: u.style, p: u.p, ent: u.ent, std, mat: [m], follow: u.follow, d0: u.d0, individual: u.individual, form0: u.body });
      const fresh = this._outdoor[this._outdoor.length - 1]; fresh.body = buildBody(this, fresh);
      return fresh;
    };
    for (const u of d.outdoorLamps) this._outdoorBuild(u);
  }

  // mjuka varma ljuspölar utanför tända fönster (vanlig blandning mot snön, ingen additiv rosa)
  _buildPolar(d, floorOf, windowPaneOf) {
    const tex = glowTexture(255, 255, 255);
    this._textures.push(tex);
    const boxes = this._room.map((r) => r.box);
    const within = (px, pz) => boxes.some(([x1, z1, x2, z2]) => px > x1 && px < x2 && pz > z1 && pz < z2);
    this._polar = [];
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this._poleGeo = geo;
    const groundY = (d.mark && d.mark.level) || 0;   // gräsets överkant (pölarna ligger på marken, inte på husets nivå 0)
    for (const o of d.object) {
      const room = windowPaneOf[o.n];
      if (!room || !/^(fonster_|altandorr_)/.test(o.n)) continue;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const part of o.d) for (let i = 0; i < part.p.length; i += 3) for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k], part.p[i + k] / 100); mx[k] = Math.max(mx[k], part.p[i + k] / 100);
      }
      const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, bx = mx[0] - mn[0], bz = mx[2] - mn[2];
      const alongX = bx > bz;
      const side = (s) => alongX ? [cx, cz + s * 1.0] : [cx + s * 1.0, cz];
      let s = 1;
      if (within(...side(1))) s = -1;
      if (within(...side(s))) continue;              // vetter mot ett annat rum, ingen pöl
      const width = (alongX ? bx : bz) + 1.8, depth = 2.6;
      const m = new THREE.MeshBasicMaterial({ map: tex, color: 0xffd060, transparent: true, opacity: 0, depthWrite: false });
      this._allMat.push(m);
      const mesh = new THREE.Mesh(geo, m);
      const off = depth * 0.35;
      mesh.position.set(alongX ? cx : cx + s * off, groundY + 0.015, alongX ? cz + s * off : cz);
      mesh.scale.set(alongX ? width : depth, 1, alongX ? depth : width);
      mesh.renderOrder = 5; mesh.visible = false;
      this._scen.add(mesh);
      this._polar.push({ mesh, m, room });
    }
  }

  _poleVision() {
    // utelampornas pölar: syns i mörker och när taket är på, som fönstrens (dagtid vore det en gul fläck på snön)
    for (const u of this._outdoor || []) if (u.vm) u.vm.opacity = u.br * 0.4 * (this._night || 0) * (1 - Math.min(1, this._e * 2));
    for (const u of this._outdoor || []) if (u.pole) { u.pm.opacity = u.br * 0.5 * (this._night || 0) * (1 - Math.min(1, this._e * 2)); u.pole.visible = u.pm.opacity > 0.01; }
    for (const p of this._polar || []) {
      const s = p.room.strength || 0;
      p.m.opacity = s * 0.55 * (this._night || 0) * (1 - Math.min(1, this._e * 2));
      if (p.room.colour != null) p.m.color.set(p.room.colour);
      p.mesh.visible = p.m.opacity > 0.01;
    }
  }

  _buildComposer() {
    const r = this._renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    if (this._real) rt.depthTexture = new THREE.DepthTexture(4, 4);   // AO läser djupet
    const c = new EffectComposer(r, rt);
    if (this._real && !c.renderTarget2.depthTexture) c.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4);
    c.addPass(new RenderPass(this._scen, this._cam));
    if (this._real) c.addPass(this._real.aoPass());
    this._bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.5, designOn(this) ? 1.3 : 1.1);   // N9 L4 (LJN-9/19): med flaggan blommar bara lampkropparna, inte en upplyst vit vägg
    c.addPass(this._bloom);
    c.addPass(new OutputPass());
    this._composer = c;
  }

  _limit() {
    const t = this._controls.target;
    const tl = this._isLgh() && this._data.mark && this._data.mark.plot;   // lägenhet: ritningens ram + 2 m (+ 3 m marginal)
    const g = this._panLimit || (tl ? [tl[0] - 8, tl[1] - 8, tl[2] + 8, tl[3] + 8] : [-60, -60, 70, 55]);   // _panGrans vidgas av fn/buss.js (gatan och hållplatsen ligger utanför tomten)
    const fx = t.x, fz = t.z;
    t.x = clamp(t.x, g[0], g[2]); t.z = clamp(t.z, g[1], g[3]); t.y = clamp(t.y, 0, 8);
    if ((this._fmUp || this._view2d) && (t.x !== fx || t.z !== fz)) { this._cam.position.x += t.x - fx; this._cam.position.z += t.z - fz; }   // vyn rakt uppifrån (fn/inred.js) lutar inte vid tomtgränsen
  }

  // ställer kameran direkt (används av testsidan): pos och mål som [x, y, z] i meter
  assignView(pos, goal) {
    if (!this._cam) return;
    this._cam.position.set(...pos); this._controls.target.set(...goal);
    this._cam.lookAt(...goal); this._controls.update(); this._drawNow();
  }

  _isLgh() { return !!(this._data && this._data.type === "apartment"); }   // PLAN-LAGENHET: ritad lägenhet (fn/planbygge.js)
  // lägenhet: startvyn ramar in ritningen (ramen + 2 m) i stället för originalhusets tomt
  _startDist() { const t = this._isLgh() && this._data.mark && this._data.mark.plot; return t ? clamp(Math.max(t[2] - t[0], t[3] - t[1]) / 26, 0.4, 1) : 1; }
  _restoreView(silent) {
    if (this._view2d) this._view2dOf(1);
    const goal = MIDDLE.clone(), pos = MIDDLE.clone().add(CAMERA_START.clone().multiplyScalar(this._startDist()));
    if (!silent && this._controls && !this._withoutMotion()) { this._fly(goal, pos); return; }
    this._cam.position.copy(pos);
    this._cam.lookAt(goal);
    if (this._controls) { this._controls.target.copy(goal); this._controls.update(); }
    if (!silent) this._drawNow();
  }

  // mjuk kameraglidning till (mal, pos); reducerad rörelse = direkt
  _fly(goal, pos) {
    if (this._gaOn) return;   // gåläget (fn/ga.js) styr kameran
    if (this._view2d) this._view2dOf(1);   // VY2D-1: en annan flygning lämnar 2D
    if (this._withoutMotion() || !this._controls) {
      this._controls.target.copy(goal); this._cam.position.copy(pos); this._controls.update(); this._drawNow(); return;
    }
    this._cctv = { t0: performance.now(), dur: 650, t: this._controls.target.clone(), p: this._cam.position.clone(), mt: goal, mp: pos };
    if (this._touch6) { this._cctv.dur = CAMERA_MS; this._cctv.ease = easeOut; }   // PR-6: glider och bromsar in
    this._drawNow();
  }

  _size() {
    if (!this._renderer || !this._frame_el) return;
    const w = Math.max(1, this._frame_el.clientWidth), h = Math.max(1, this._frame_el.clientHeight);
    this._card.classList.toggle("smal", this._card.clientWidth < 600);
    let pr = Math.min(window.devicePixelRatio || 1, this._level.prMax);
    pr = Math.min(pr, this._maxTex / Math.max(w, h));   // aldrig större än tillåten texturstorlek
    this._renderer.setPixelRatio(pr);
    this._renderer.setSize(w, h, false);
    this._cam.aspect = w / h;
    this._cam.fov = w / h < 1.1 ? 40 : 30;
    this._cam.updateProjectionMatrix();
    if (this._composer) {
      this._composer.setPixelRatio(pr);
      this._composer.setSize(w, h);
    }
  }

  // ---------- visning inomhus/utomhus ----------
  show(modeKey) {
    const goal = modeKey === "inomhus" ? 1 : 0;
    this._displayModeNr = (this._displayModeNr || 0) + 1;   // fn/klimat.js: sätter bara tillbaka taket om ingen bytt sedan
    this._assignDisplayMode(goal, !this._withoutMotion());
  }

  _assignDisplayMode(goal, animera) {
    if (this._gaOn && goal === 1) return;   // gåläget: taket ligger kvar
    const swap_ = this._displayMode !== goal; this._displayMode = goal;
    if (swap_ && designOn(this) && this._scen) queueMicrotask(() => this._scen && this._apply());   // LJ-DORR: kvällsljuset inne dämpas annorlunda än ute
    if (this.shadowRoot) {
      const io = this.shadowRoot.querySelector(".io"), indoor = goal === 1;   // U6b: chipet säger vad som visas, etiketten vad trycket gör
      if (io) io.classList.toggle("lgh", this._isLgh());   // BETA-13
      if (io && this._isLgh()) { io.title = "Sänk väggarna"; io.querySelector("span").textContent = "Sänk väggarna"; io.setAttribute("aria-label", "Sänk väggarna"); io.setAttribute("aria-pressed", String(indoor)); }   // LG-3: utan tak och tomt betyder Ute/Inne inget
      else if (io) { io.removeAttribute("title"); io.querySelector("span").textContent = indoor ? "Inne" : "Ute"; io.setAttribute("aria-label", indoor ? "Visar inne. Byt till ute" : "Visar ute. Byt till inne"); io.removeAttribute("aria-pressed"); }
    }
    if (!this._scen) return;
    if (animera) {
      this._anim = { from: this._e, to: goal, t0: performance.now() };
      for (const m of this._roofMat) { m.transparent = true; m.needsUpdate = true; }
      this._roof.visible = true;
    } else {
      this._anim = null;
      this._e = goal;
      this._applyE();
    }
    this._label();
    if (this._fn && this._fn.displayMode) this._fn.displayMode();   // lager som visar olika med taket på/av (fn/robotar.js)
    this._drawNow();
  }

  _applyE() {
    const e = this._e;
    const ease = e * e * (3 - 2 * e);
    this._roof.position.y = MOVE * ease;
    this._roof.visible = e < 0.999;
    const done = e <= 0.001 || e >= 0.999;
    for (const m of this._roofMat) {
      m.opacity = m.userData.baseOp * (1 - ease);
      const trans = m.userData.baseTrans || !(done && e <= 0.001);
      if (m.transparent !== trans) { m.transparent = trans; m.needsUpdate = true; }
      m.depthWrite = !trans || ease < 0.5;
    }
    this._wall.scale.y = 1 - (1 - WALL_INDOOR) * ease;
    this._poleVision();   // pölarna försvinner när taket lyfts
  }

  // ---------- tillstånd från HA ----------
  _entities() {
    if (this._entList) return this._entList;
    const d = this._data, s = new Set([d.entityList.sun, d.entityList.snow, d.entityList.read, d.entityList.car_place, d.entityList.car_choice]);
    for (const g of d.roomGroups) { for (const e of g.light) s.add(e); if (g.temp) s.add(g.temp); }
    for (const u of d.outdoorLamps) for (const e of u.ent) s.add(e);
    for (const e of Object.values(d.hooks.lampObject)) s.add(e);
    for (const e of Object.keys(d.entityList.garageDoor)) s.add(e);
    for (const o of d.openings) s.add(o.ent);
    for (const t of d.tv || []) for (const e of t.player) s.add(e);
    for (const m of d.music || []) for (const e of m.player) s.add(e);
    return (this._entList = [...s]);
  }

  _signatur() {
    const h = this._hass;
    if (!h || !h.states) return "";
    const st = h.states, out = [];
    const sun = this._data.entityList.sun;
    for (const e of this._entities()) {
      const x = st[e];
      if (!x) { out.push("-"); continue; }
      if (e === sun) out.push(Math.round((x.attributes.elevation || 0) * 4) + "/" + Math.round((x.attributes.azimuth || 0) * 2));
      else if (x.state === "on" && e.startsWith("light.")) { const f = lampColor(st, [e]); out.push("on" + toHex(f.c) + "/" + f.br); }
      else out.push(x.state);
    }
    return out.join("|");
  }

  _stat(e) { const st = this._hass && this._hass.states; return st ? st[e] : undefined; }
  _on(e) { const x = this._stat(e); return !!x && x.state === "on"; }

  _lightStrength(light) {
    let b = 0;
    for (const e of light) {
      const x = this._stat(e);
      if (x && x.state === "on") {
        const br = x.attributes && x.attributes.brightness;
        b = Math.max(b, br != null ? clamp(br / 255, 0.05, 1) : 1);
      }
    }
    return b;
  }

  // enhetsvektor mot solen. azimut: grader medurs från norr. Utan Riktig sol: som förut (norr = -z). Med: verklig norr ur hus.json (huset är vridet ~133°).
  _sunDirection(elev, az) {
    const e2 = elev * Math.PI / 180, a = az * Math.PI / 180;
    const nr = this._sunReal && this._data.surroundings && this._data.surroundings.geo && this._data.surroundings.geo.north;
    const N = nr || [0, -1], O = [-N[1], N[0]];
    return new THREE.Vector3((Math.sin(a) * O[0] + Math.cos(a) * N[0]) * Math.cos(e2), Math.sin(e2), (Math.sin(a) * O[1] + Math.cos(a) * N[1]) * Math.cos(e2));
  }

  _sunPoint(elev, az, r) { return MIDDLE.clone().addScaledVector(this._sunDirection(elev, az), r); }   // solskivan och solbanan (fn/sol.js)

  // ---------- årstid (PLAN-3D fas 3c) ----------
  // _arstid: null = nu (verklig dag och HA:s snö), annars "var" | "sommar" | "host" | "vinter". Bara ett visningsval, sparas inte.
  // Datumet byts till årstidens typdag, klockslaget behålls (Tidsresans eller nu).
  _seasonDate(t) {
    const d = new Date(t == null ? Date.now() : t), a = SEASON[this._season];
    if (a) d.setMonth(a.m - 1, a.d);
    return d;
  }
  _seasonMonth() { return this._seasonDate(this._sunTime).getMonth() + 1; }   // följer Tidsresans dag (eller testsidans låsta klocka)
  _assignSeason(id) {
    this._season = SEASON[id] ? id : null;
    if (this._plantFil && this._plantGroup) {   // löv och blom efter månaden – lagret behåller sin synlighet
      const vision = this._plantGroup.visible;
      this._buildPlants(this._plantFil, this._plantPos);
      this._plantGroup.visible = vision;
    }
    if (this._alwaysGroup) { this._alwaysBuildModels(); this._alwaysUpdate(); }
    if (this._statics) this._staticsBuild();
    const am = this._fn && this._fn.activeOnes.get("season"); if (am && am.draw && am.rad) am.draw();   // raden och skylten
    this._seasonColors();
    this._seasonalApply();
    const sm = this._fn && this._fn.activeOnes.get("sun");
    if (sm && sm.tick && sm.g) sm.tick();
    else { const tm = this._fn && this._fn.activeOnes.get("time"); if (tm && tm.sun) tm.sun(tm.t); }
    this._apply();
  }
  // gräs, mark och lövträd efter månaden (gulnat, vårgrönt, höstlöv, kala grenar). Ändrar basfärgen – snön och allt annat bygger på den.
  _seasonColors() {
    if (!this._allMat) return;
    const m = this._seasonMonth(), gr = GRASS_MONTH[m - 1], lov = LOV_MONTH[m - 1];
    for (const x of this._allMat) {
      const n = x.userData.nameLabel; if (!n || !x.userData.baseColor) continue;
      const outOf = x.userData.outOfColor || (x.userData.outOfColor = x.userData.baseColor.clone());
      if (n === "grass" || n === "mark") x.userData.baseColor.copy(seasonTone(outOf, gr));
      else if (/^lov_\d/.test(n)) x.userData.baseColor.copy(lov ? new THREE.Color(lov).lerp(outOf, 0.06) : outOf);
      else continue;
      if (!(n === "mark" && this._snow_on)) x.color.copy(x.userData.baseColor);
    }
  }

  _apply() {
    if (!this._scen) return;
    if (this._newerDone && this._hass && this._hass.entities && this._hass.entities !== this._entRef && !this._slingE && !(this._later && this._later.has("lamp"))) this._newerLamps();
    this._tvMusic();
    const d = this._data, E = d.entityList;
    const sun = this._stat(E.sun), ext = this._sunExt;   // _solExt = {elev, az} från funktionen Riktig sol (fn/sol.js), annars sun.sun
    const elev = ext ? ext.elev : sun && sun.attributes.elevation != null ? Number(sun.attributes.elevation) : 35;
    const az = ext ? ext.az : sun && sun.attributes.azimuth != null ? Number(sun.attributes.azimuth) : 180;
    this._elev = elev;
    this._snow_on = this._snowTest != null ? this._snowTest : this._season ? this._season === "winter" : this._on(E.snow);
    const mn = this._seasonMonth(); if (mn !== this._seasonM) { this._seasonM = mn; this._seasonColors(); }   // gräs och löv efter månaden

    // dag/natt
    const [elevV, azV] = this._scen5 ? this._scen5.daylight(elev, az) : [elev, az];   // PR-7: ljust läge = dagsljusscen (himmel och sol), lamporna som de är
    const day = soft(-6, 10, elevV);
    const dusk = Math.exp(-Math.pow((elevV - 2) / 7, 2));
    const bgDownward = lerpF(0x14244f, 0xdcefff, day).lerp(new THREE.Color(0xf2b08a), dusk * 0.55 * (1 - 0.3 * day));
    const bgUp = lerpF(0x040a1e, 0x9ccaf0, day).lerp(new THREE.Color(0x7d8fc4), dusk * 0.35);
    if (this._scen5) this._scen5.skyDome(bgUp, bgDownward, day, dusk);   // PR-5: natten i grafit, inte marinblå
    const cx = this._skyDomeCanvas.getContext("2d"), gr = cx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#" + bgUp.getHexString(THREE.SRGBColorSpace)); gr.addColorStop(1, "#" + bgDownward.getHexString(THREE.SRGBColorSpace));
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 256);
    this._skyDome.needsUpdate = true;
    this._night = 1 - day;
    this._hemi.color.copy(lerpF(0x5a6a9c, 0xe3f0ff, day));
    this._hemi.groundColor.copy(lerpF(0x1a2036, 0xcfc4a8, day));
    this._hemi.intensity = (0.26 + 0.24 * day) * Math.PI;
    if (this._scen5) this._scen5.hemi(this._hemi, day);
    if (this._real) this._real.skyDome(bgUp, bgDownward, this._hemi.groundColor);
    const sunStrength = soft(-1.5, 12, elevV);
    this._sun.intensity = 1.15 * Math.PI * sunStrength * (1 - 0.6 * clamp(this._cloud || 0, 0, 1));   // _moln (0–1) sätts av fn/vader.js
    this._sun.color.copy(lerpF(0xffa65c, 0xfff4e2, soft(2, 28, elevV)));
    this._sun.position.copy(MIDDLE).addScaledVector(this._sunDirection(Math.max(elevV, 5), azV), 90);
    this._moon.intensity = (0.5 * (1 - day) + 0.03) * Math.PI;
    if (this._astro) this._astro(this, day);   // SL-44
    // LJ-DORR: inne på kvällen dämpas grundljuset, så att lampornas ljus och skuggor syns (som ljuskartan ritar dem)
    if (this._lightShadow !== false && designOn(this) && this._displayMode > 0.5) { const n = 1 - day; this._hemi.intensity *= 1 - 0.55 * n; this._moon.intensity *= 1 - 0.7 * n; }

    // rumsgrupper, golv, fönster, punktljus
    this._strengthGroup = {};
    for (const g of d.roomGroups) this._strengthGroup[g.id] = this._lightStrength(g.light);
    const st = this._hass && this._hass.states;
    for (const r of this._room) { r.strength = this._lightStrength(r.light); const f = lampColor(st, r.light); r.colour = glowColor(f); r.floorColor = floorTone(f); }
    this._floorColor();
    for (const f of this._windowPane) {
      const s = f.room ? f.room.strength : 0;
      if (s > 0) {
        f.m.color.set(f.room.colour); f.m.emissive.set(f.room.colour); f.m.emissiveIntensity = 1.1 + 0.5 * s;   // sänkt från 2,4 + 0,8 (ägaren 2026-12-05: fönstren lyste för starkt)
        f.m.opacity = 1;
      } else {
        f.m.color.copy(f.m.userData.baseColor); f.m.emissive.set(0x000000); f.m.emissiveIntensity = 0;
        f.m.opacity = 0.55;
      }
    }
    for (const l of this._lamps) {
      const turnedOn = this._on(l.ent);
      l.m.emissive.set(turnedOn ? toHex(lampColor(st, [l.ent]).c) : 0x000000); l.m.emissiveIntensity = turnedOn ? (designOn(this) ? 1.0 + 1.2 * lampColor(st, [l.ent]).br : 0.4 + lampColor(st, [l.ent]).br) : 0;   // följer ljusstyrkan
    }
    this._poleVision();
    const lit = this._room.filter((r) => r.strength > 0).sort((a, b) => b.strength - a.strength);
    const unique = [], sett = new Set();
    for (const r of lit) { const k = r.light.join(); if (!sett.has(k)) { sett.add(k); unique.push(r); } }
    this._lampLight(st, unique);

    // snö (utan självlysning – natten ska vara blågrå och mörk)
    // På natten dras snön mot ett djupt månljusblått, så att den inte ser ut som en mulen dag och de tända fönstren lyser mot den.
    const nightSnow = 0.62 * this._night;
    for (const s of this._snow) {
      if (this._snow_on) s.m.color.copy(s.snow).lerp(NIGHT_SNOW, nightSnow);
      else { s.m.color.copy(s.m.userData.baseColor); if (this._frostF) s.m.color.lerp(FROST, this._frostF).lerp(NIGHT_SNOW, nightSnow * this._frostF); }
      if (s.gray && !this._snow_on) s.m.color.offsetHSL(0, -1, 0);   // SL-37
    }

    // utelampor
    for (const u of this._outdoor) {
      const f = lampColor(st, u.ent, u.std);
      u.pts.visible = !!f;
      if (f) for (const m of u.mat) { m.color.set(toHex(f.c)); m.opacity = m.userData.base * (0.15 + 0.85 * f.br); }
      u.br = f ? 0.15 + 0.85 * f.br : 0; if (u.pm && f) u.pm.color.set(toHex(f.c)); if (u.vm && f) u.vm.color.set(toHex(f.c));
      if (u.body) u.body.assign(f ? toHex(f.c) : 0, u.br);
    }
    this._poleVision();   // utelampornas pölar (efter att u.br satts)
    // garageportar
    for (const p of this._gates) {
      const x = this._stat(p.ent);
      p.goal = x && ["open", "opening", "on"].includes(x.state) ? 1 : 0;
      if (this._first || this._withoutMotion()) { p.k = p.goal; this._setGate(p); }
    }
    // bil: 'home' + bilens_plats 'Garaget' → i garaget, annars på uppfarten, borta → ingen
    const tr = this._stat(E.car_place), place = this._stat(E.car_choice);
    const atHome = !tr || tr.state === "home";
    const inGarage = !!place && place.state === E.car_garage_value;
    this._carU.visible = atHome && !inGarage;
    this._carG.visible = atHome && inGarage;
    // öppna fönster/dörrar
    for (const o of this._opening) {
      o.goal = this._on(o.ent) ? 1 : 0;
      if (this._first || this._withoutMotion()) { o.k = o.goal; this._setOpening(o); }
    }
    // ytterdörren olåst: diskret röd markering
    const read = this._stat(E.read);
    this._unlocked = !!read && !["locked", "unavailable", "unknown"].includes(read.state);
    if (this._readMat) this._readMat.color.copy(this._unlocked ? new THREE.Color(0xe0605a) : this._readMat.userData.baseColor);

    this._updateChips();
    if (this._selected) this._renderPanel();
    this._label();
    this._drawNow();
  }

  // golvfärg: tänt = lampornas färg, valt/hover = ljusare kontur-effekt
  _floorColor() {
    if (!this._floor) return;
    if (this._ultraChoice) this._ultraChoice();   // N9 L6: skuggspoten följer valt rum (fn/ultraljus.js)
    for (const g of this._floor) {
      const s = g.room.strength || 0;
      const selected = g.group && this._selected === g.group.id, hov = g.group && this._hover === g.group.id;
      let c = 0x000000, i = 0, dim = 1;
      const ex = this._floorExtra && g.group && this._floorExtra[g.group.id];   // fn/hemma.js (rörelse), fn/klimat.js (värmekartan, over = vinner över tänt)
      if (ex && ex.over) { c = ex.c; i = ex.i; }
      else if (s > 0 && this._gaOn) { c = g.room.colour; i = 0.35 + 0.4 * s; }   // inifrån (Gå runt, Åk med roboten): dämpat, där lyser lamporna själva
      else if (s > 0) { c = g.room.floorColor; i = this._lightShadow !== false && this._ljk && this._displayMode > 0.5 ? (0.12 + 0.1 * s) * (this._night || 0) + (0.6 + 0.35 * s) * (1 - (this._night || 0)) : 0.6 + 0.35 * s; dim = 1 - 0.6 * (1 - (this._night || 0)); }   // dagsljuset dämpas så att lampans färg syns
      else if (ex) { c = ex.c; i = ex.i; }
      if (selected || hov) {
        const lift = selected ? 0.55 : 0.28;
        c = ex && ex.over && ex.i > 0 ? new THREE.Color(ex.c).lerp(new THREE.Color(0xffffff), lift * 0.6)   // värmekartan: behåll temperaturfärgen
          : s > 0 ? new THREE.Color(c).lerp(new THREE.Color(0xffffff), lift) : new THREE.Color(0x8fc0ff);
        i = Math.max(i, selected ? 0.7 : 0.4);
      }
      if (this._scen5 && !this._gaOn && !(ex && ex.over)) [c, i, dim] = this._scen5.focus(g, !!this._selected, selected, hov, c, i, dim, s > 0);   // PR-5 (I28): valt rum i fokus, övriga tonas
      g.m.emissive.set(c); g.m.emissiveIntensity = i;
      if (g.m.userData.baseColor) g.m.color.copy(g.m.userData.baseColor).multiplyScalar(dim);   // jämnt över r/g/b: fn/ytor.js folj() gömmer egna ytor om kulören ändras
    }
  }

  // golvglöd från flera funktioner: en karta per källa {rumsgrupp: {c, i, over?}}, senare i PRIO vinner (hemma < klimat)
  _floorAssign(source, mapData) {
    const K = this._floorSources || (this._floorSources = {});
    if (mapData && Object.keys(mapData).length) K[source] = mapData; else delete K[source];
    const PRIO = ["atHome", "climate", "energy"], out = {};
    for (const k of Object.keys(K).sort((a, b) => PRIO.indexOf(a) - PRIO.indexOf(b))) Object.assign(out, K[k]);
    this._floorExtra = Object.keys(out).length ? out : null;
    if (this._scen) { this._floorColor(); this._drawNow(); }
  }

  _label() {
    if (!this._canvas) return;
    const nameLabel = [];
    for (const r of this._room || []) {
      if (!(r.strength > 0)) continue;
      const n = r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim();
      if (!nameLabel.includes(n)) nameLabel.push(n);
    }
    if ((this._data || {}).drawn) {   // HX-3b-F2: ritade hus har inga lampor per rum i modellen – tänt rum ur lampans område i HA
      const H = this._hass || {}, E = H.entities || {}, D = H.devices || {};
      for (const [id, s] of Object.entries(H.states || {})) {
        const e = id.startsWith("light.") && s.state === "on" && E[id]; if (!e) continue;
        const rid = (this._data.regions || {})[e.area_id || (D[e.device_id] || {}).area_id], r = (this._room || []).find((q) => q.id === rid);
        const n = r && r.nameLabel.replace(/\s*\(.*\)\s*/, "").trim(); if (n && !nameLabel.includes(n)) nameLabel.push(n);
      }
    }
    const t = [], u = (s, v) => t.push(tr(this._hass, s, v));   // HX-3b
    u("Huset i 3D.");
    u(nameLabel.length ? "Tända rum: {a}." : "Inga rum är tända.", { a: nameLabel.join(", ") });
    u(this._elev != null && this._elev < -2 ? "Det är natt." : this._elev != null && this._elev < 6 ? "Det skymmer eller gryr." : "Det är dag.");
    if (this._snow_on) u(this._isLgh() ? "Snö ute." : "Snö på marken.");
    if (this._unlocked) u("Ytterdörren är olåst.");
    const openUp = [];
    for (const p of this._gates || []) if (p.goal) openUp.push(p.ent.endsWith("_1") ? "vänster garageport" : "höger garageport");
    if (openUp.length) u("Öppen: {a}.", { a: openUp.map((o) => tr(this._hass, o)).join(", ") });
    u(this._isLgh() ? (this._displayMode === 1 ? "Väggarna är sänkta." : "Väggarna står uppe.") : this._displayMode === 1 ? "Visar inomhus, taket är lyft." : "Visar utomhus.");
    if (this._plantOn && this._plantMesh) u("Växter visas: {n} på tomten.", { n: this._plantMesh.size });
    this._canvas.setAttribute("aria-label", t.join(" "));
  }

  // ---------- rum: val, chips, panel ----------
  _buildChips() {
    const d = this._data;
    this._chipsEl.innerHTML = "";
    this._chips = {};
    for (const g of d.roomGroups) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.g = g.id; b.setAttribute("aria-pressed", "false");
      b.innerHTML = `<span class="prick" aria-hidden="true"></span><span class="nm">${esc(g.nameLabel)}</span><span class="dolt"></span>`;
      b.addEventListener("click", () => this._chooseGroup(g.id, true));
      this._chipsEl.appendChild(b);
      this._chips[g.id] = b;
    }
    this._profileApply();
  }

  _updateChips() {
    for (const g of this._data.roomGroups) {
      const b = this._chips && this._chips[g.id];
      if (!b) continue;
      const turnOn = (this._strengthGroup[g.id] || 0) > 0;
      b.classList.toggle("tand", turnOn);
      b.setAttribute("aria-pressed", String(this._selected === g.id));
      const mu = this._musicIGroup(g.id);
      b.querySelector(".dolt").textContent = (turnOn ? " tänt" : " släckt") + (mu ? " · ♪ musik" : "");
    }
    if (this._common) { this._common.readAsk(); this._common.update(); }
    if (this._controlPanel) this._controlPanel.update();   // PR-3 (flaggan)
    if (this._statusRow) this._statusRow.update();   // U6b: märket på Styr, rumsradens ordning
  }

  _groupData(id) { return this._data.roomGroups.find((g) => g.id === id); }

  // vilken rumsgrupp ligger under pekaren/träffen
  _pickUp(e) {
    if (!this._scen) return null;
    this._beam(e);
    const hit = this._ray.intersectObjects(this._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).filter((x) => !this._throughWall(x));
    return hit.length ? hit[0] : null;
  }

  // tryck på en enskild sak i modellen -> HA:s more-info (ägaren 2026-12-05: "klicka på alla entiteter vi visar").
  // 1) lampor: närmaste lampa/utelampa inom 24 px från trycket (44 px tryckyta), även släckta; 2) föremål med entitet
  //    (spabadet, garageportarna, TV:n, dörrar/fönster med sensor, bilen ...) via hus.json -> klickbara och lampobjekt.
  // val (gåläget, fn/ga.js): { ljus: bara lampor, radie: px, max: högst så många meter bort, ejSling: hoppa över uteslingor med många punkter }
  _pickUpEntity(e, choice = {}) {
    if (!this._scen || !this._data) return null;
    const d = this._data, tr = this._pickUp(e);
    // föremål med egen entitet (spabadet, portarna, TV, dörrar/fönster med sensor) vinner om man träffar det direkt
    if (!choice.light && tr && d.clickable && d.clickable[tr.object.name]) return d.clickable[tr.object.name];
    const r = this._canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const known = [], row2 = (choice.radius || 24) ** 2, max = choice.max || Infinity;
    const tryOut = (x, y, z, ent) => {
      if (choice.light && !String(ent).startsWith("light.")) return;
      const v = new THREE.Vector3(x, y, z); if (v.distanceTo(this._cam.position) > max) return;
      const p = v.clone().project(this._cam);
      if (p.z > 1 || p.z < -1) return;
      const sx = (p.x + 1) / 2 * r.width, sy = (1 - p.y) / 2 * r.height, dd = (sx - px) ** 2 + (sy - py) ** 2;
      if (dd < row2) known.push({ dd, v, ent });
    };
    for (const u of this._outdoor || []) {
      const o = u.pts.position;
      if (choice.notSling && (u.pts.isPoints ? u.pts.geometry.attributes.position.count : u.pts.children.length) > 3) continue;
      if (u.pts.isPoints) {
        const a = u.pts.geometry.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) tryOut(a[i] + o.x, a[i + 1] + o.y, a[i + 2] + o.z, u.ent[0]);
      } else for (const c of u.pts.children) tryOut(c.position.x + o.x, c.position.y + o.y, c.position.z + o.z, u.ent[0]);
    }
    this._lampInit();
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      const m0 = L.meshes[0];
      if (choice.light && L.outdoor) continue;   // redan provad punkt för punkt ovan
      if (!m0 || !m0.visible || (m0.parent && m0.parent.visible === false)) continue;
      tryOut(L.c0.x + m0.position.x, L.c0.y + m0.position.y, L.c0.z + m0.position.z, ent);
    }
    // närmast trycket först; hoppa över lampor som skyms (t.ex. av taket när det syns)
    known.sort((x, y) => x.dd - y.dd);
    const isVisible = this._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false);
    const wall = choice.light ? new Set((d.groups && d.groups.wall) || []) : null, test = {};   // gåläget: aldrig en lampa på andra sidan en vägg, och högst 3 strålar per slinga
    for (const k of known) {
      if (choice.light && (test[k.ent] = (test[k.ent] || 0) + 1) > 3) continue;
      const from = this._cam.position, dir = k.v.clone().sub(from), lengthM = dir.length();
      this._ray.set(from, dir.normalize());
      const h = this._ray.intersectObjects(isVisible, false)[0];
      if (!h || h.distance > lengthM - (wall && wall.has(h.object.name) && !h.object.name.startsWith("armatur_") ? 0.05 : 0.35) || d.hooks.lampObject[h.object.name] === k.ent) return (this._lampM.get(k.ent) || {}).base || k.ent;
    }
    return tr && tr.distance <= max ? d.hooks.lampObject[tr.object.name] || null : null;
  }

  _group(hit) {
    if (!hit) return null;
    const nm = hit.object.name;
    const room = this._room.find((r) => r.floor === nm || r.windowPane.includes(nm));
    if (room && this._roomGroup[room.id]) return this._roomGroup[room.id].id;
    const p = hit.point;
    for (const r of this._room) {
      const [x1, z1, x2, z2] = r.box, m = 0.12;
      if (p.x > x1 - m && p.x < x2 + m && p.z > z1 - m && p.z < z2 + m && this._roomGroup[r.id]) return this._roomGroup[r.id].id;
    }
    return null;
  }

  _holdEnt(e) {   // U5: vad håller man på? Växter, nät och robotar har egna paneler (tryck)
    if (this._pressHook || this._entChoosing || this._entMove || this._lampMove || this._plantMove || this._zbMove || this._gaOn) return null;   // null = inget håll här, "" = ingen sak (golvet)
    if (this._pickUpPlant(e) || this._pickUpZb(e) || (this._networkLayer && this._networkLayer.pickUp(e)) || (this._robotLayer && this._robotLayer.pickUp(e))) return null;
    return this._pickUpEnt(e) || (this._pickUpAlways(e) ? null : this._pickUpEntity(e) || "");
  }

  // håll eller högerklick: en sak → snabbmenyn, golvet → rummets ark med "Tänd alla" i fokus (U5 p7). true = något öppnades
  _hold(e) {
    const en = this._holdEnt(e); if (en === null) return false;
    if (en) { this._menu.openUp(en); return true; }
    if (this._statusRow && this._statusRow.active && this._mode.modeKey === "planera") return false;
    const g = this._group(this._pickUp(e)); if (!g) return false;
    this._chooseGroup(g, false);
    setTimeout(() => { const b = this._statusRow && this._statusRow.roomSheet() && this._sheet.el.querySelector("[data-key=alla]"); if (b) b.focus({ preventScroll: true }); }, 120);
    return true;
  }

  _pressOn(e) {
    if (this._moveAll && this._pressHook && this._panel && !this._panel.hidden && (this._lampSelected || this._plantSelected || this._zbSelected || this._entSelected || this._networkPanel)) this._closePanel(false);   // NAV-N4d: möbeln tar över trycket – en panel åt gången
    if (this._pressHook && this._pressHook(e)) return;   // en funktion väntar på ett tryck i 3D (fn/varme.js: flytta givaren)
    if (this._entChoosing) {   // "Välj föremål i 3D": nästa tryck på ett föremål knyter sensorn dit
      const tr = this._pickUp(e), n = tr && (this._isItems(tr.object.name) ? tr.object.name : this._itemsAtPoint(tr.point));
      if (n && this._isItems(n)) { const id = this._entChoosing; this._entChoosing = null; this._entConnect(id, n); }
      else { this._message("Inget föremål där. Tryck på en dörr, ett fönster eller en sak – Esc avbryter."); clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500); }
      return;
    }
    if (this._choosePlot()) return;   // Placera: ett tryck bredvid det valda avmarkerar (fn/valj.js)
    const vx = this._pickUpPlant(e);
    if (vx) return this._showPlant(vx);
    const zb = this._pickUpZb(e);
    if (zb) return this._showZb(zb);
    const nt = this._networkLayer && this._networkLayer.pickUp(e);   // nätlagret (fn/nat.js): Wi-Fi-noder m.m.
    if (nt) return this._networkLayer.show(nt);
    const ro = this._robotLayer && this._robotLayer.pickUp(e);   // dammsugaren eller dess skylt (fn/robotar.js)
    if (ro) return this._robotLayer.show(ro);
    const ka = this._cctvLayer && this._cctvLayer.pickUp(e);   // KAM-1: kamerasymbolen → livebild och PTZ i arket (fn/kameror.js)
    if (ka) return this._cctvLayer.show(ka);
    const en = this._pickUpEnt(e);
    if (en) return this._entMove ? this._showEnt(en) : this._control.press(en);
    const al = this._pickUpAlways(e);
    if (al) return this._showAlways(al);
    const ent = this._pickUpEntity(e);
    if (ent) return this._control.press(ent);
    const tr = this._pickUp(e), tm = tr && /^trad_(\d+)_/.exec(tr.object.name);
    if (tm) return this._showTree(Number(tm[1]));
    const g = this._group(this._pickUp(e));
    if (g) this._chooseGroup(g, true);
    else if (this._selected) this._closePanel(false);
  }

  _chooseGroup(id, fly) {
    const g = this._groupData(id);
    if (!g) return;
    if (this._fn && this._fn.profile() === "barn" && !this._fn.kidGroups().includes(g)) return this._interlockMedd();   // barnprofilen: bara barnets rum
    const L = this._statusRow;
    if (L && L.active && this._mode.modeKey !== "styr") { this._mode.swap("styr").then((ok) => { if (ok) this._chooseGroup(id, fly); }, (e) => console.error("sg-hus-3d: lägesbyte", e)); return; }   // U6b: rummen styrs i Styr
    if (L) L.noteChoice(id);
    this._selected = id; this._lampWord = null;
    if (fly) {
      if (this._displayMode !== 1) this._assignDisplayMode(1, !this._withoutMotion());
      // rummets mitt och storlek ur rummens boxar
      let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
      for (const r of this._room) if (g.room.includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
      const goal = new THREE.Vector3((x1 + x2) / 2, 0.4, (z1 + z2) / 2);
      const dist = Math.max(17, Math.max(x2 - x1, z2 - z1) * 2.8);
      const direction = this._cam.position.clone().sub(this._controls.target).normalize();
      direction.y = Math.max(direction.y, 0.72); direction.normalize();
      this._fly(goal, goal.clone().addScaledVector(direction, dist));
    }
    this._floorColor();
    this._updateChips();
    this._renderPanel(true);
    this._drawNow();
  }

  // flyger kameran till en plats (x, z i meter) med behållen blickriktning
  _flyTo(x, z, dist) {
    const goal = new THREE.Vector3(x, 0.4, z);
    const r = this._cam.position.clone().sub(this._controls.target).normalize();
    r.y = Math.max(r.y, 0.55); r.normalize();
    this._fly(goal, goal.clone().addScaledVector(r, dist));
  }

  // dubbelklick/dubbeltryck: flyttar vridpunkten till det som träffades (ägaren 2026-12-06: "bara navigera runt, inte flyga in").
  // Kameran behåller avstånd och vinkel och glider i sidled, så att man sedan vrider runt just den punkten. Tillbaka tar en till vyn före.
  _centerOn(e) {
    this._beam(e);
    const p = new THREE.Vector3();
    const here = this._pickUp(e);
    if (here) p.copy(here.point);
    else if (!this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -((this._plantG0) || 0)), p)) return;
    p.y = Math.max(0, Math.min(p.y, 3));
    const room = this._roomAt(p.x, p.z);
    if (!this._returnToView) this._returnToView = { t: this._controls.target.clone(), p: this._cam.position.clone() };
    this._fly(p, this._cam.position.clone().add(p.clone().sub(this._controls.target)));
    this._showReturnTo(true);
    const sr = this.shadowRoot.querySelector(".nav-sr");   // skärmläsare: vad vyn vrids runt och att Tillbaka finns
    if (sr) sr.textContent = `Vyn vrids nu runt ${room && room.nameLabel ? room.nameLabel : "punkten du valde"}. Tillbaka med knappen Tillbaka eller Backsteg.`;
  }
  _showReturnTo(turnedOn) { const b = this.shadowRoot && this.shadowRoot.querySelector(".tbk"); if (b) b.hidden = !turnedOn; }
  // fn/genomvagg.js: väggen som tonats bort stoppar inte trycket
  _throughWall(x) { const g = this._fn && this._fn.activeOnes.get("throughWall"); return !!(g && g.gone && g.gone(x)); }
  _returnToClear() { this._returnToView = null; this._whenLatest = null; this._showReturnTo(false); }
  _returnTo() {
    const v = this._returnToView; if (!v) return;
    this._returnToClear();
    this._fly(v.t, v.p);
    this._canvas.focus();
  }
  _zoomTo(f) {   // tangentbordets + och −
    const c = this._controls, off = this._cam.position.clone().sub(c.target);
    off.setLength(clamp(off.length() * f, c.minDistance, c.maxDistance));
    this._cctv = null; this._cam.position.copy(c.target).add(off); c.update(); this._drawNow();
  }

  _closePanel(focus) {
    queueMicrotask(() => this._multiSync());   // gruppen släpps om inget nytt väljs (fn/flera.js)
    this._networkPanel = false; if (this._networkLayer) this._networkLayer.closed(); if (this._robotLayer) this._robotLayer.closed();
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null; this._entSelected = null;
    this._entChoosing = null; this._highlight("selected", null);
    this._panel.hidden = true;
    if (this._statusRow && this._statusRow.roomSheet()) this._sheet.close({ silent: true });   // U6b: rummets ark
    this._floorColor();
    this._updateChips();
    if (focus) this._canvas.focus();
    this._drawNow();
  }

  _name(e) {
    const sp = /^(.+)#(\d+)$/.exec(e), L = sp && this._lampM && this._lampM.get(e);   // en av flera spotar (fn/spotar3d.js)
    if (L && L.follow) return this._name(L.base);
    if (sp) return `${this._name(sp[1])}, spot ${sp[2]}${L && L.spot ? " av " + L.spot.n : ""}`;
    const x = this._stat(e);
    return (x && x.attributes && x.attributes.friendly_name) || e.split(".")[1].replace(/_/g, " ");
  }

  _renderPanel(focusOn) { if (this._statusRow) this._statusRow.show(focusOn); }   // U6b: rummets ark (fn/lagesrad.js)

  _panelClick(e) {
    if (this._longPressed) { this._longPressed = false; if (e.detail) return; }
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const act = b.dataset.act, ent = b.dataset.e;
    if (act === "close") this._closePanel(true);
    else if (act === "vflytt") this._plantStep(b.dataset.d);
    else if (act === "zflytt") this._zbStep(b.dataset.d);
    else if (act === "znat") { if (this._zbNetwork) this._zbNetwork.panelClick(b); }
    else if (act === "network") { if (this._networkLayer) this._networkLayer.panelClick(b); }
    else if (act === "robot") { if (this._robotLayer) this._robotLayer.panelClick(b); }
    else if (act === "hide") this._hiddenClick(b);   // fn/dolda.js
    else if (act === "vbort") this._plantAway(b.dataset.id, b.dataset.namn);
    else if (act === "lflytt") this._lampStep(b.dataset.d);
    else if (act === "lfolj") this._lampTracking((m) => m.click(this, b));   // UX-1215-VL
    else if (act === "lreset") this._lampReset();
    else if (act === "lrikt") this._lampAimDirStep(b.dataset.d);   // LJN-23 (fn/lampor3d.js)
    else if (act === "lljus") this._lampLightStep(b.dataset.d);   // N9 L1 (fn/lampor3d.js + fn/ljusdata.js)
    else if (act === "llage") this._lampAssignMode(b.dataset.l);   // #26 steg 1 (fn/lampor3d.js + fn/placering.js)
    else if (act === "lhojd") this._lampAssignHeight();
    else if (act === "lmfam" || act === "lmlangd") this._lampModCurrent(b);   // 29b2 (fn/lampor3d.js + fn/lampmodeller.js)
    else if (act === "eflytt") this._entStep(b.dataset.d);
    else if (act === "ereset") this._entReset();
    else if (act === "elage") this._entAssignMode(b.dataset.l);   // #26 steg 2 (fn/enheter3d.js + fn/sensorplats.js)
    else if (act === "ehojd") this._entAssignHeight();
    else if (act === "enasta") this._entNext();
    else if (act === "evalj") { this._entChoosing = this._entSelected; this._message("Tryck på föremålet som sensorn sitter på (Esc avbryter)."); }
    else if (act === "elossa") this._entConnect(this._entSelected, null);
    else if (act === "nspara") this._nameSave(this._panel.querySelector("#nnamn").value);
    else if (act === "nater") this._nameSave("");
    else if (act === "toggle") this._control.toggle(ent);
    else if (act === "info") this._moreInfo(ent);
    else if (act === "menu") this._menu.openUp(ent);
    else if (act === "alla") {
      const g = this._groupData(this._selected);
      this._control.assign(g.light, !g.light.some((e2) => this._on(e2)), { nameLabel: g.nameLabel, undo: true });
    }
  }

  // profilens spärr (PLAN-3D fas 6): barnvakt/barn styr inte lås, kameror, larm eller portar och öppnar inte deras more-info
  // behörighet (GENOMGANG #7): det ENDA stället som läser HA:s admin-flagga och profilens spärr – moduler (fn/*, tvilling.js) frågar kortet
  isAdmin() { const h = this._hassLive || this._hass; return !!(h && h.user && h.user.is_admin); }
  // husets namn och filnamn (GENOMGANG #15): YAML `namn:` före hus.json `namn`; inget ortnamn hårdkodat i kortet eller fn/*
  houseName() { return String((this._config && this._config.nameLabel) || (this._data && this._data.nameLabel) || "Huset"); }
  fileName(part) { const s = this.houseName().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); return (s || "huset") + "-" + part; }
  _plantUrl() { return (this._config && this._config.plants_url) || PLANT_URL; }   // YAML `vaxter_url:` för ett annat hus än originalhusets mapp
  profileAllows(ent) { return !this._fn || this._fn.isAllowed(ent); }
  _childMode() { return !!this._fn && this._fn.profile() === "barn"; }
  _interlockMedd() {
    this._message(this._fn && this._fn.only() ? "Den här skärmen visar bara huset. Den styr ingenting." : this._fn && this._fn.profile() === "barn" ? "Det här styr en vuxen. Du kan tända och släcka i ditt rum." : "Lås, kameror och portar styrs inte i barnvaktsläget.");
    clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 3500);
  }
  _call(dom, service, entity_id, extra) {
    return this._control.service(dom, service, entity_id, extra);   // U5: spärrar, bekräftelse och fel på ett ställe
  }

  _moreInfo(entityId) {
    if ((this._fn && this._fn.only()) || !this.profileAllows(entityId)) return this._interlockMedd();   // HA:s ruta kan styra
    const time = this._control.timeTravel();   // Tidsresa: HA:s more-info-ruta styr på riktigt och visar nu – kortets egen panel i stället
    if (this._hass && (this._hass.demo || time)) {   // utan HA finns ingen more-info-ruta: visa kortets egen panel i stället för att inget händer
      if (this._entMesh && this._entMesh.has(entityId)) return this._showEnt(entityId);
      const g = this._data && this._data.roomGroups.find((q) => q.light.includes(entityId));
      if (g && this._selected !== g.id) return this._chooseGroup(g.id, true);
      if (time) { this._control.blocked(entityId); return; }   // vyns spärr säger "tryck Nu för att styra"
    }
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  // långt tryck på en lamprad öppnar HA:s more-info
  _longPressStart(e) {
    this._longPressed = false;
    const kn = e.target.closest("button"); if (kn && !kn.classList.contains("sg-brytare")) return;
    const rad = e.target.closest(".lamp");
    if (!rad) return;
    clearTimeout(this._ltTimer);
    this._ltTimer = setTimeout(() => { this._longPressed = true; this._menu.openUp(rad.dataset.e); }, LONG_PRESS_MS);
  }
  _longPressStop() { clearTimeout(this._ltTimer); }

  // ---------- växter (lager, av/på) ----------
  // Växtregistret och lägena ur HA via vaxtdata.js (samma som trädgårdskartan sg-vaxter-karta), tomtgränsen och
  // gräsklipparens undantag ur vaxter.json. Ändringar från kartan eller en annan skärm följs live medan lagret är på. Samma färger per kategori som kartan. x = modellens x (öst), z = modellens y (syd).
  async _plants(turnedOn, silent) {
    this._plantOn = turnedOn;
    try { localStorage.setItem(PLANT_LS, turnedOn ? "1" : "0"); } catch (e) {}
    const b = this.shadowRoot && this.shadowRoot.querySelector(".vxk");
    if (b) { b.setAttribute("aria-pressed", String(turnedOn)); b.setAttribute("aria-busy", "false"); }
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) fb.hidden = !(turnedOn && this.isAdmin());
    if (!turnedOn) {
      this._plantStopFollow();
      this._plantMoveMode(false);
      if (this._plantGroup) this._plantGroup.visible = false;
      this._alwaysUpdate(); this._staticsBuild();
      if (this._plantSelected) this._closePanel(false);
      this._label(); this._drawNow();
      return;
    }
    if (!this._scen) return;
    if (b) b.setAttribute("aria-busy", "true");
    let data, pos = {};
    try {
      this._D = this._D || await import(PLANT_MODULE);
      this._plantTags = this._plantTags || (await import("./fn/vaxtnamn.js" + new URL(import.meta.url).search)).nameTags;
      const r = await this._D.load(this._hass, this._plantUrl());
      data = { ...(r.fil || {}), plants: r.plants }; pos = r.pos;
    } catch (e) {
      if (b) b.setAttribute("aria-busy", "false");
      if (!silent) this._message("Kunde inte läsa växtlistan.");
      setTimeout(() => this._message(""), 3000);
      return;
    }
    if (b) b.setAttribute("aria-busy", "false");
    if (!this._scen || !this._plantOn) return;
    this._plantFil = data; this._plantPos = pos;
    if (this._plantGroup) this._plantGroup.visible = true;
    this._buildPlants(data, pos);
    this._label(); this._drawNow();
    this._plantFollow();
  }

  _plantFollow() {
    if (this._plantOf || !this._D) return;
    let panelAbout = false;   // panelen ritas om bara när uppgifterna ändrats (inte vid flytt – fokus ska stanna kvar)
    const aboutBuild = (task) => {   // vänta tills en pågående dragning är klar
      panelAbout = panelAbout || !!task;
      clearTimeout(this._plantAboutT);
      this._plantAboutT = setTimeout(() => {
        if (!this._plantOn || !this._scen) return;
        if (this._plantDrag) return aboutBuild();
        this._buildPlants(this._plantFil, this._plantPos);
        if (this._plantSelected) { if (!this._plantData[this._plantSelected]) this._closePanel(false); else if (panelAbout) this._showPlant(this._plantSelected); }
        panelAbout = false;
        this._label(); this._drawNow();
      }, 250);
    };
    let firstR = true, firstP = true;   // första beskedet är det vi redan har
    this._plantOf = [
      this._D.follow(this._hass, this._D.KEY_PLANTS, (v) => { if (firstR) { firstR = false; return; } this._plantFil = { ...this._plantFil, plants: this._D.itemList(v, this._plantFil) }; this._plantAll = null; aboutBuild(true); }),
      this._D.follow(this._hass, this._D.KEY_POS, (v) => { if (firstP) { firstP = false; return; } this._plantPos = this._D.clearPos(v); aboutBuild(); }),
    ];
  }

  _plantStopFollow() { (this._plantOf || []).forEach((f) => f()); this._plantOf = null; clearTimeout(this._plantAboutT); }

  _buildPlants(data, pos) {
    if (this._plantGroup) {
      this._scen.remove(this._plantGroup);
      this._plantGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const g0 = (this._data.mark && this._data.mark.level) || 0;
    const group = new THREE.Group(); group.name = "plants";
    this._plantData = {}; this._plantMesh = new Map(); this._plantPick = [];
    this._plantFixed = data.mow_fixed || []; this._plantG0 = g0;
    // ungefärliga modeller per sort (vaxt3d.js): storlek efter planteringsår (högst 4 år), kala på vintern, blom på sommaren.
    // Växter som redan finns som träd i husmodellen (hus.json -> trad[].vaxt) får bara en osynlig träffyta.
    const iModelRef = new Set((this._data.tree || []).map((t) => t.plantItem).filter(Boolean));
    const cache = this._plantCache || (this._plantCache = {});
    const now = this._seasonDate();
    for (const v of data.plants) {
      const p = v.id in pos ? pos[v.id] : v.guess;
      if (!p) continue;
      const [x, z] = p;
      let part = plantModelRef(THREE, v, { isIt: now.getFullYear(), month: now.getMonth() + 1, cache });
      if (iModelRef.has(v.id)) { const here = part.children[part.children.length - 1]; part = new THREE.Group(); part.add(here); }
      this._alwaysScale(part, v.id);
      part.position.set(x, g0, z);
      part.traverse((o) => { if (o.isMesh) { o.castShadow = this._level.shadows && o.material.opacity !== 0; this._plantPick.push(o); } });
      group.add(part);
      this._plantData[v.id] = v; this._plantMesh.set(v.id, part);
    }
    this._regMat(cache);
    this._plantGroup = group;
    this._scen.add(group);
    if (this._plantTags) this._plantTags(this);
    this._turnApply();
    this._alwaysUpdate();
    this._apply();
  }

  // ---------- TV som lyser när den används, och musik som spelas ----------
  _buildTvMusic() {
    const d = this._data;
    this._tvPart = (d.tv || []).map((t) => {
      const meshes = t.obj.flatMap((n) => this._meshPerName[n] || []);
      if (!meshes.length) return null;
      const mat = new THREE.MeshBasicMaterial({ color: 0x1a1c22 });
      for (const m of meshes) m.material = mat;
      return { t, mat, turnedOn: false };
    }).filter(Boolean);
    const g0 = (d.mark && d.mark.level) || 0;
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const cx = cv.getContext("2d");
    const cs = getComputedStyle(this), tok = (n) => cs.getPropertyValue(n).trim();   // PR-3 (PRODUKT-I55): färgerna ur tokens (bildlägets punkt)
    cx.fillStyle = tok("--sg-bild-list"); cx.beginPath(); cx.arc(64, 64, 58, 0, 7); cx.fill();
    cx.lineWidth = 6; cx.strokeStyle = tok("--sg-bild-pa"); cx.stroke();
    cx.fillStyle = tok("--sg-bild-pa"); cx.font = "bold 78px system-ui, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("♪", 64, 70);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this._textures.push(tex);
    this._musicPart = (d.music || []).map((m) => {
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
      const sp = new THREE.Sprite(mat); sp.scale.set(1.1, 1.1, 1); sp.position.set(m.x, (m.id === "outdoor" ? g0 : 0) + m.h, m.z); sp.renderOrder = 30; sp.visible = false;
      this._scen.add(sp);
      return { m, sp, turnedOn: false };
    });
    this._tvMusic();
  }

  _tvMusic() {
    if (!this._tvPart && !this._musicPart) return;
    const running = (e) => { const x = this._stat(e); return !!x && ["on", "playing", "paused", "buffering"].includes(x.state); };
    let modified = false;
    for (const t of this._tvPart || []) {
      const turnedOn = this._control ? this._control.tvRunning(t.t) : t.t.player.some(running);   // TV-LJ: skärmen följer TV:n, inte Apple TV/Music Assistant
      if (turnedOn !== t.turnedOn) { t.turnedOn = turnedOn; t.mat.color.set(turnedOn ? 0xcfe4ff : 0x1a1c22); modified = true; }
    }
    for (const m of this._musicPart || []) {
      const turnedOn = m.m.player.some((e) => { const x = this._stat(e); return !!x && x.state === "playing"; });
      if (turnedOn !== m.turnedOn) { m.turnedOn = turnedOn; m.sp.visible = turnedOn; modified = true; }
    }
    if (modified) { this._updateChips(); this._drawNow(); }
  }

  _musicIGroup(id) { return (this._musicPart || []).some((m) => m.turnedOn && m.m.group === id); }

  // ---------- Rudolph och syrénen: bor i växtregistret, ritas alltid (även när Växter är av) på registrets läge ----------
  _alwaysScale(part, id) {   // full höjd (modellens uppgift), inte planteringsårets storlek
    const a = this._data.always && this._data.always[id];
    if (!a) return;
    const h = new THREE.Box3().setFromObject(part).getSize(new THREE.Vector3()).y;
    if (h > 0.05) part.scale.setScalar(a.height / h);
  }

  async _alwaysStart() {
    try {
      const localPlants = AUTO_LOAD_PLANTS && !this._data.exampleHouse && !this._demohus();
      if (localPlants) this._D = this._D || await import(PLANT_MODULE);
      const r = localPlants ? await this._D.load(this._hass, this._plantUrl()) : { plants: [] };
      this._alwaysReg = { fil: r.fil || {}, plants: r.plants }; this._alwaysPos = r.pos || {};
    } catch (e) { this._alwaysReg = { fil: {}, plants: [] }; this._alwaysPos = {}; }
    if (!this._scen) return;
    this._alwaysBuildModels();
    this._alwaysUpdate();
    this._staticsBuild();
    this._drawNow();
    if (!this._alwaysOf && this._D && this._D.follow) {
      this._alwaysOf = this._D.follow(this._hass, this._D.KEY_POS, (v) => { this._alwaysPos = this._D.clearPos(v); this._alwaysUpdate(); if (!this._plantOn) this._staticsBuild(); this._drawNow(); });
    }
  }

  _alwaysBuildModels() {
    if (!this._data.always) return;
    if (this._alwaysGroup) { this._scen.remove(this._alwaysGroup); this._alwaysGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const group = new THREE.Group(); group.name = "always";
    this._alwaysMesh = {}; this._alwaysPick = [];
    const now = this._seasonDate(), cache = this._plantCache || (this._plantCache = {});
    for (const id of Object.keys(this._data.always)) {
      const a = this._data.always[id];
      const v = this._alwaysReg.plants.find((q) => q.id === id) || { id, type: a.type, category: a.type === "shrub" ? "Buske" : "Träd", nameLabel: a.nameLabel };
      const part = plantModelRef(THREE, v, { isIt: now.getFullYear(), month: now.getMonth() + 1, cache });
      this._alwaysScale(part, id);
      part.traverse((o) => { if (o.isMesh) { o.castShadow = this._level.shadows && o.material.opacity !== 0; o.userData.always = id; this._alwaysPick.push(o); } });
      group.add(part); this._alwaysMesh[id] = part;
    }
    this._regMat(cache);
    this._alwaysGroup = group; this._scen.add(group);
    this._turnApply();
    this._apply();
  }

  _alwaysMode(id, x0, z0) {   // [x, z]: växtlagrets markör (Växter på, även medan den dras), registrets läge, gissningen, läget när huset byggdes
    const a = this._data.always && this._data.always[id], v = this._alwaysReg && this._alwaysReg.plants.find((q) => q.id === id);
    const m = this._plantOn && this._plantMesh && this._plantMesh.get(id);
    if (m) return [m.position.x, m.position.z];
    const pos = this._plantOn && this._plantPos ? this._plantPos : this._alwaysPos || {};
    return pos[id] || (v && v.guess) || (a ? [a.x0, a.z0] : [x0, z0]);
  }

  // alla träd på tomten är kopplade till växtregistret: ALLTID-träden (hus.json alltid) ritas med växtmodellen, övriga (trad[].vaxt)
  // med husmodellens former, som flyttas hit tillsammans med fn/trad.js-formen, svajet (fn/vader.js), lamporna (folj) och t.med.
  _alwaysUpdate() {
    if (!this._data) return;
    if (this._lfL) queueMicrotask(() => this._lfL.stand(this));
    const g0 = (this._data.mark && this._data.mark.level) || 0, move = {};
    if (this._alwaysGroup) this._alwaysGroup.visible = !this._plantOn;   // med Växter på ritas de i växtlagret i stället
    if (this._statics) this._statics.visible = !this._plantOn;
    for (const id of Object.keys(this._data.always || {})) {
      const [x, z] = move[id] = this._alwaysMode(id), part = this._alwaysMesh && this._alwaysMesh[id];
      if (part) part.position.set(x, g0, z);
    }
    const mp = this._meshPerName || {};
    if (!this._treeMs || this._treeMs.mp !== mp) {   // trädets egna nät, en gång per bygge
      this._treeMs = { mp, n: {} };
      for (const t of this._data.tree || []) if (t.plantItem) this._treeMs.n[t.n] = Object.entries(mp).filter(([nameLabel]) => nameLabel.startsWith(`trad_${t.n}_`) || (t.including || []).includes(nameLabel)).flatMap(([, l]) => l);
    }
    for (const t of this._data.tree || []) {
      if (!t.plantItem) continue;
      const [x, z] = move[t.plantItem] = this._alwaysMode(t.plantItem, t.x, t.z);
      for (const m of this._treeMs.n[t.n] || []) { m.position.set(x - t.x, 0, z - t.z); m.updateMatrix(); }
      const f = this._scen && this._scen.getObjectByName(`trad_${t.n}_grp`);
      if (f) f.position.set(x, 0, z);
    }
    for (const u of this._outdoor || []) if (u.follow && move[u.follow]) u.pts.position.set(move[u.follow][0] - u.d0[0], 0, move[u.follow][1] - u.d0[1]);
  }

  _pickUpAlways(e) {
    if (!this._alwaysGroup || !this._alwaysGroup.visible || !this._alwaysPick || !this._alwaysPick.length) return null;
    this._beam(e);
    const t = this._ray.intersectObjects(this._alwaysPick, false);
    if (!t.length) return null;
    const house = this._pickUp(e);
    if (house && house.distance < t[0].distance - 0.05 && !/^mark_/.test(house.object.name)) return null;
    return t[0].object.userData.always;
  }

  async _showAlways(id) {
    const a = this._data.always[id];
    try { const r = await this._D.load(this._hass, this._plantUrl()); this._alwaysReg = { fil: r.fil || {}, plants: r.plants }; } catch (e) { this._error("växterna", e); }
    const v = this._alwaysReg.plants.find((q) => q.id === id) || null;
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null;
    this._floorColor(); this._updateChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    const nameLabel = v ? [v.type, v.nameLabel].filter(Boolean).join(" ") : a.nameLabel;
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <div class="vx"><dl>${v ? rad("Kategori", v.category) + rad("Latin", v.latin) + rad("Platsbeskrivning", v.place) + rad("Bra att veta", v.bra) + rad("Planterad", v.planted) : rad("Växtlistan", "Hittades inte")}
      ${rad("Flytta", VXF)}</dl></div>
      ${this._lampRows(a.lamps || [])}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  _pickUpPlant(e) {
    if (!this._plantOn || !this._plantPick || !this._plantPick.length || !this._cam) return null;
    this._beam(e);
    const t = this._ray.intersectObjects(this._plantPick, false);
    if (!t.length) return null;
    // huset får inte skymmas bort: en vägg/ett tak närmare kameran vinner
    const house = this._pickUp(e);
    if (house && house.distance < t[0].distance - 0.05 && !/^mark_/.test(house.object.name)) return null;
    return t[0].object.userData.plantItem;
  }

  _showPlant(id) {
    const v = this._plantData && this._plantData[id];
    if (!v) return;
    this._selected = null; this._plantSelected = id;
    this._floorColor(); this._updateChips();
    const rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    const nameLabel = [v.type, v.nameLabel].filter(Boolean).join(" ") || v.id;
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      ${this._plantMove ? this._finHtml("plantItem", id, "Flytta växten", 'data-act="vflytt"', "Dra växten längs marken, eller använd pilarna och måtten. Släpps den nära en av gräsklipparens ringar fästs den där.") : ""}
      <div class="vx"><dl>${rad("Kategori", v.category)}${rad("Latin", v.latin)}${rad("Platsbeskrivning", v.place)}${rad("Bra att veta", v.bra)}${rad("Övrigt", v.other)}${rad("Planterad", v.planted)}</dl></div>
      ${this._plantAwayButton(id, nameLabel)}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  // ---------- flytta växter i 3D (samma lagring som kartan: frontend system data sg_vaxt_pos) ----------
  _plantMoveMode(turnedOn) {
    if (turnedOn && this._mode) this._mode.opens("placera-vaxter");   // U6a: ett verktyg i taget
    this._plantMove = !!turnedOn;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._plantMove)); fb.textContent = this._plantMove ? "Klar med växterna" : "Flytta växter"; }
    if (this._canvas) this._canvas.style.cursor = "";
    if (this._plantSelected) this._showPlant(this._plantSelected);
    else if (turnedOn) this._message("Tryck på en växt och dra den, eller använd pilarna i panelen.");
    if (turnedOn) setTimeout(() => this._message(""), 3500);
  }

  _groundPoint(e, height) {   // var på marken (höjd g0, eller angiven höjd) pekaren pekar
    this._beam(e);
    const p = new THREE.Vector3();
    const y = height == null ? (this._plantG0 || 0) : height;
    return this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }

  _plantFixedOnes(x, z) {   // närmaste av gräsklipparens undantag inom 0,6 m
    let bestOf = null, d = 0.6;
    for (const q of this._plantFixed || []) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; bestOf = q; } }
    return bestOf;
  }

  _fixedShow(f) {   // FX-a: växten fäster mot klippundantaget bara med synlig markering
    if (!f) { if (this._fixedRing && this._fixedRing.visible) { this._fixedRing.visible = false; this._message(""); this._drawNow(); } return; }
    if (!this._fixedRing) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffd400, depthTest: false, transparent: true, toneMapped: false }));
      m.rotation.x = Math.PI / 2; m.renderOrder = 31; m.name = "markering"; this._fixedRing = m;
    }
    if (this._fixedRing.parent !== this._scen) this._scen.add(this._fixedRing);
    if (!this._fixedRing.visible || this._fixedRing.userData.f !== f) this._message("Fäster mot klippundantaget. Håll Alt för att släppa fritt.");
    this._fixedRing.userData.f = f; this._fixedRing.visible = true;
    this._fixedRing.position.set(f[0], (this._plantG0 || 0) + 0.06, f[1]);
  }

  _plantListen() {   // fångar pekaren före OrbitControls när en växt dras
    const c = this._canvas; this._pointAtInit(c);   // meny och två fingrar (fn/pek.js)
    c.addEventListener("pointerdown", (e) => {
      const turnedOn = this._plantDrag; let id = null, type = null;
      if (this._slingE && this._slingPress(e)) return;   // fn/slinga.js
      if (this._handDrag || this._multiSets) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (turnedOn && turnedOn.pid !== e.pointerId && !e.isPrimary) {   // ett andra finger: lägg tillbaka saken och vänta tills fingrarna lyfts
        e.stopImmediatePropagation(); e.preventDefault(); if (!turnedOn.dead) { this._chooseCancel(); if (turnedOn.before && !this._pointAtT) this._pointAtTwo({ id: turnedOn.pid, x: turnedOn.nx == null ? turnedOn.sx : turnedOn.nx, y: turnedOn.fresh == null ? turnedOn.sy : turnedOn.fresh }, { id: e.pointerId, x: e.clientX, y: e.clientY }, turnedOn.before.y || 0); this._plantDrag = { ...turnedOn, moved: false, dead: true, wait: null }; } return;
      }
      if (turnedOn) this._chooseCancel();   // ett drag som aldrig fick sitt slut
      if (this._plantMove && this._plantOn && (id = this._pickUpPlant(e))) type = "plantItem";
      else if (this._zbMove && this._zbOn && (id = this._pickUpZb(e))) type = "zb";
      else if (this._networkLayer && ((this._networkLayer.move && (id = this._networkLayer.pickUp(e))) || (this._networkLayer.test && (id = this._networkLayer.pickUp(e, "test"))))) type = "network";
      else if (this._lampMove && (id = this._pickUpLamp(e))) type = "lamp";
      else if (this._entMove && (id = this._pickUpEnt(e))) type = "ent";
      if (!type) { if (this._multiCell(e)) { e.stopImmediatePropagation(); e.preventDefault(); } return; }
      e.stopImmediatePropagation(); e.preventDefault();
      if (this._moveAll && this._move && this._move.furnitureRelease && !this._move.furnitureRelease()) return;   // NAV-N4d: en möbel med osparade ändringar går före
      if (this._multiPress(e, type, id)) { this._plantDrag = { id, type, pid: e.pointerId, dead: true, before: null }; try { c.setPointerCapture(e.pointerId); } catch (x) {} return; }
      const withPreviously = !!(this._multiOn && this._multiIds() && this._multi.ids.has(id));
      this._message("");   // tipset har gjort sitt och skulle ligga över panelen
      this._plantDrag = { id, type, pid: e.pointerId, moved: false, sx: e.clientX, sy: e.clientY, before: this._undoPos(type, id), wait: this._saverWait(id), last: this._isLast(type, id) };
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      if (type === "network") this._networkLayer.show(id); else if (type === "plantItem") this._showPlant(id); else if (type === "lamp") this._showLamp(id); else if (type === "ent") this._showEnt(id); else this._showZb(id);
      this._plantDrag.multi = this._multiBefore(); this._plantDrag.withPreviously = withPreviously; { const d = this._plantDrag; this._pointAtHold(e, () => this._plantDrag === d && !d.running && !d.dead, () => { d.dead = true; d.wait(); }); }   // flera valda flyttas tillsammans (fn/flera.js)
    }, { capture: true });
    c.addEventListener("pointermove", (e) => {
      const d = this._plantDrag;
      if (!d) { if (e.pointerType === "mouse" && !e.buttons) { let t = null; const h = (this._plantMove && this._plantOn && (t = "plantItem") && this._pickUpPlant(e)) || (this._zbMove && this._zbOn && (t = "zb") && this._pickUpZb(e)) || (this._lampMove && (t = "lamp") && this._pickUpLamp(e)) || (this._entMove && (t = "ent") && this._pickUpEnt(e));   // NAV-N4d: alla sorter som är på
          if (this._plantMove || this._zbMove || this._lampMove || this._entMove) { const g = h ? "grab" : ""; if (c.style.cursor !== g) c.style.cursor = g; this._moveHover(t, h || null); } else if (this._moveHov) this._moveHover(); } return; }
      if (this._moveHov) this._moveHover();   // under dragningen: bara det valda markeras
      e.stopImmediatePropagation();
      if (d.pid === e.pointerId) { d.nx = e.clientX; d.fresh = e.clientY; }
      if (d.dead || d.pid !== e.pointerId || !this._chooseWasTouched(d, e)) return;
      if (d.last) { d.dead = true; d.wait(); this._readStop(d.type, d.id); return; }   // ett tryck flyttar ingenting
      if (d.type === "network") {
        const p = this._groundPoint(e, this._networkLayer.height(d.id));
        if (p) { this._networkLayer.pull(d.id, p); this._finShow("network", d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing"; this._drawNow(); }
        return;
      }
      if (d.type === "lamp") {
        const L = this._lampM.get(d.id), p = L && this._groundPoint(e, L.mark ? L.mark.position.y : L.c0.y);
        if (p && L.outdoor && !L.simple) {   // en slinga kan tas var som helst: den hoppar inte så att mitten hamnar under pekaren
          if (!d.grip) { const q = this._groundPoint({ clientX: d.sx, clientY: d.sy }, L.mark.position.y) || p, o = L.meshes[0].position; d.grip = [q.x - L.c0.x - o.x, q.z - L.c0.z - o.z]; }
          p.x -= d.grip[0]; p.z -= d.grip[1];
        }
        if (p) { this._lampAssign(d.id, p.x, p.z); this._finShow("lamp", d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing"; this._drawNow(); }
        return;
      }
      const part = d.type === "zb" ? this._zbMesh.get(d.id) : d.type === "ent" ? this._entMesh.get(d.id) : this._plantMesh.get(d.id), h = (d.type === "zb" || d.type === "ent") && part ? part.userData.y : null, p = this._groundPoint(e, h);   // enheten dras i sin egen höjd
      if (!p || !part) return;
      if (!d.grip) { const q = this._groundPoint({ clientX: d.sx, clientY: d.sy }, h) || p; d.grip = [q.x - part.position.x, q.z - part.position.z]; }   // FX-a: saken hoppar inte till pekaren
      p.x -= d.grip[0]; p.z -= d.grip[1];
      if (d.type === "plantItem") { const f = this._snapNow(e) && !d.multi && this._plantFixedOnes(p.x, p.z); if (f) { p.x = f[0]; p.z = f[1]; } d.stuck = !!f; this._fixedShow(f || null); }
      part.position.x = p.x; part.position.z = p.z; this._finShow(d.type, d.id); d.moved = true; if (d.multi) this._multiPull(d); c.style.cursor = "grabbing";
      if (d.type === "plantItem") this._alwaysUpdate();   // kopplade modellträd och deras lampor följer med medan man drar
      this._drawNow();
    }, { capture: true });
    const end = (e) => {
      const d = this._plantDrag;
      if (!d) return;
      e.stopImmediatePropagation(); if (d.pid !== e.pointerId) return;
      this._fixedShow(null);
      if (d.dead) { this._plantDrag = null; return; }
      if (e.type === "pointercancel") return this._chooseCancel();   // systemet tog över pekaren: spara inte ett halvt drag
      if (d.multi && d.moved) { this._plantDrag = null; c.style.cursor = ""; d.wait(); if (this._finEl) this._finEl.hidden = true; this._multiSave(d.multi, "Flyttade"); return; }
      if (d.withPreviously) { this._plantDrag = null; d.wait(); return this._multiToggle(d.type, d.id); }   // Välj flera: ett tryck på en vald tar bort den
      this._plantDrag = null; c.style.cursor = ""; d.wait(d.moved ? [d.type, d.type + "turn"].filter((x) => x !== "lampvrid") : []);
      if (d.moved && !(d.type === "ent" && (this._entMesh.get(d.id) || { userData: {} }).userData.place === "linked")) this._undoNote(d.type, d.id, d.before);   // en kopplad symbol flyttas inte
      if (d.moved) this._finShow(d.type, d.id);   // FX-b: alla mått efter släpp
      if (d.moved) { if (d.type === "network") this._networkLayer.save(d.id); else if (d.type === "ent") this._entSave(d.id, this._snapNow(e)); else if (d.type === "zb") this._zbSave(d.id); else if (d.type === "lamp") this._lampSave(d.id); else this._plantSave(d.id, d.stuck); }
    };
    c.addEventListener("pointerup", end, { capture: true });
    c.addEventListener("pointercancel", end, { capture: true });
    c.addEventListener("keydown", (e) => {   // + / − zoomar, Backsteg = tillbaka (PLAN-3D fas 3c; pilarna panorerar via OrbitControls)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "−") { e.preventDefault(); this._zoomTo(e.key === "-" || e.key === "−" ? 1.25 : 0.8); }
      else if (e.key === "Backspace" && this._returnToView) { e.preventDefault(); this._returnTo(); }
    });
    c.addEventListener("keydown", (e) => {
      const map = { ArrowUp: "forward", ArrowDown: "rear", ArrowLeft: "left", ArrowRight: "right" };
      if (!map[e.key]) return;
      if (this._zbMove && this._zbSelected) { e.stopImmediatePropagation(); e.preventDefault(); return this._zbStep(map[e.key]); }
      if (this._networkLayer && ((this._networkLayer.move && this._networkLayer.selected && this._networkLayer.selected !== "test") || (this._networkLayer.test && this._networkLayer.selected === "test"))) { e.stopImmediatePropagation(); e.preventDefault(); return this._networkLayer.step(map[e.key]); }
      if (this._lampMove && this._lampSelected) { e.stopImmediatePropagation(); e.preventDefault(); return this._lampStep(map[e.key]); }
      if (this._entMove && this._entSelected) { e.stopImmediatePropagation(); e.preventDefault(); if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (this._multiIds() || this._entCanTurn())) return this._chooseTurn(e.key === "ArrowLeft" ? -15 : 15); return this._entStep(map[e.key]); }
      if (!this._plantMove || !this._plantSelected) return;
      e.stopImmediatePropagation(); e.preventDefault();
      this._plantStep(map[e.key]);
    }, { capture: true });
  }

  _direction(direction) {   // enhetsvektor på marken relativt kameran
    const f = this._controls.target.clone().sub(this._cam.position); f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const h = new THREE.Vector3(-f.z, 0, f.x);
    return { forward: f, rear: f.clone().negate(), right: h, left: h.clone().negate() }[direction];
  }

  // ---------- Ångra och Gör om: fn/redigera.js (fas R1) ----------

  _plantStep(direction) {   // ett steg längs väggarna, sett från kameran
    const id = this._plantSelected, part = this._plantMesh && this._plantMesh.get(id);
    if (!part) return;
    this._undoStep("plantItem", id);
    part.position.addScaledVector(this._finAimDir(direction), this._finStep()); this._finShow("plantItem", this._plantSelected);
    this._alwaysUpdate(); this._drawNow();
    this._saverLater("plantItem", id, () => this._plantSave(id, false));
  }

  async _plantSave(id, fixed) {
    const part = this._plantMesh.get(id);
    if (!part || !this._hass) return;
    const f = fixed && this._plantFixedOnes(part.position.x, part.position.z);
    if (f) { part.position.x = f[0]; part.position.z = f[1]; this._drawNow(); }
    const r2 = (x) => Math.round(x * 100) / 100;
    let txt;
    try {   // läser om först så att en samtidig ändring från kartan inte skrivs över (vaxtdata.js)
      this._plantPos = await this._plantWritePos(id, [r2(part.position.x), r2(part.position.z)]);
      txt = f ? "Sparat – fäst vid ett av gräsklipparens undantag." : "Sparat.";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._alwaysUpdate(); this._drawNow();
    if (txt.startsWith("Sparat") && this._lfL) for (const e of this._lfL.stand(this, id)) this._lampSave(e);   // lampor som följer växten
    const p = this._panel.querySelector(".sam");
    if (p) p.textContent = txt; else { this._message(txt); setTimeout(() => this._message(""), 2500); }
    return txt.startsWith("Sparat");
  }

  // ---------- träden i modellen: namn, växtinfo (Excel) och lampor ----------
  _lampRows(ents) {
    return ents.filter((e) => this._stat(e)).map((e) => {
      const turnedOn = this._on(e), n = esc(this._name(e));
      return `<div class="lamp sg-rad" data-e="${e}"><span class="namn sg-namn">${n}</span>
        <button type="button" class="${turnedOn ? "pa" : ""}" data-act="toggle" data-e="${e}" data-key="t-${e}" aria-pressed="${turnedOn}" aria-label="${n}, ${turnedOn ? "tänd" : "släckt"}. Växla">${turnedOn ? "På" : "Av"}</button>
        <button type="button" class="info" data-act="info" data-e="${e}" data-key="i-${e}" aria-label="Mer information om ${n}">⋯</button></div>`;
    }).join("");
  }

  async _showTree(n) {
    const t = (this._data.tree || []).find((x) => x.n === n);   // n = trädets nummer (trad_<n>_), inte platsen i listan (borttagna träd lämnar luckor)
    if (!t) return;
    let v = null;
    if (t.plantItem) {
      if (!this._plantAll) {
        try { this._D = this._D || await import(PLANT_MODULE); this._plantAll = (await this._D.load(this._hass, this._plantUrl())).plants; } catch (e) { this._plantAll = []; }
      }
      v = this._plantAll.find((x) => x.id === t.plantItem) || null;
    }
    this._selected = null; this._plantSelected = null; this._zbSelected = null; this._lampSelected = null;
    this._floorColor(); this._updateChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    await this._nameRead();
    // nyckel = modellens namn; flera träd med samma namn (två "Ungt träd vid uppfarten") får "#<ordning bland dem>" så att bara det valda döps om
    const same = (this._data.tree || []).filter((x) => x.nameLabel === t.nameLabel);
    const keyName = "trad:" + t.nameLabel + (same.length > 1 ? "#" + (same.indexOf(t) + 1) : "");
    const ownOne = NAME[keyName], std = v ? [v.type, v.nameLabel].filter(Boolean).join(" ") : t.nameLabel, nameLabel = ownOne || std;
    const admin = this.isAdmin();
    this._nameGoal = { keyName, backShow: () => this._showTree(n), std };
    this._panel.setAttribute("aria-label", nameLabel);
    this._panel.innerHTML = `${phHtml(esc(nameLabel))}
      <div class="vx"><dl>${v ? rad("Kategori", v.category) + rad("Latin", v.latin) + rad("Platsbeskrivning", v.place) + rad("Bra att veta", v.bra) + rad("Planterad", v.planted)
          + rad("Flytta", VXF)
        : rad("Höjd i modellen", String(t.height).replace(".", ",") + " m") + rad("Växtlistan", "Finns inte i Excel-listan")}${ownOne ? rad("Namn i modellen", t.nameLabel) : ""}</dl></div>
      ${this._lampRows(t.lamps || [])}${admin ? this._nameCell(nameLabel, !!ownOne) : ""}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._drawNow();
  }

  // ---------- Zigbee-enheterna i 3D: fn/zigbee3d.js (GENOMGANG #16) ----------
  // ---------- lamporna i 3D (armaturer, flytta, spara, glöd, ljus): fn/lampor3d.js (GENOMGANG #16) ----------
  // ---------- enhetssymbolerna (Visa:-lagren, _ent*): fn/enheter3d.js (GENOMGANG #16) ----------
  _roomAt(x, z) { return (this._data.room || []).find((r) => r.box && x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]) || null; }
  // föremål som bara finns under en säsong (hus.json "sasong"): klipparen står inte på laddstationen utanför klippsäsongen.
  // Läses om varannan minut, så att en väggplatta som står på i veckor byter av sig själv.
  _seasonalApply() {
    const s = this._data && this._data.seasonal; if (!s || !this._meshPerName) return;
    const winter = outsideOfMowSeason(this._config.mowSeason, this._seasonDate());
    let modified = false;
    for (const n of s.mowSeason || []) for (const m of this._meshPerName[n] || []) if (m.visible === winter) { m.visible = !winter; modified = true; }
    for (const p of Object.values(s.periods || {})) {   // t.ex. sommarmöblerna: dolda utanför sina månader (osynligt går inte att trycka på)
      const outdoor = outsideOfMowSeason(p.man, this._seasonDate());
      for (const n of p.nameLabel || []) for (const m of this._meshPerName[n] || []) if (m.visible === outdoor) { m.visible = !outdoor; modified = true; }
    }
    if (modified) this._drawNow();
  }
  _iRoom(x, z) { return !!this._roomAt(x, z); }
  _starI(x, z, areaId) {   // rummet där något står, bara om det inte är HA-områdets rum (samma uppgift två gånger är brus)
    const r = this._roomAt(x, z); if (!r) return "";
    const zoneArea = (this._data.regions || {})[areaId], g = this._data.roomGroups.find((q) => q.room.includes(r.id));
    if (zoneArea && (zoneArea === r.id || (g && g.room.includes(zoneArea)))) return "";
    return String(r.nameLabel).replace(/\s*\(.*\)$/, "");
  }

  // ---------- husritaren (GENOMGANG #6, fn/planbygge.js + fn/ritare.js) ----------
  // ritat hus (sg_planritning.anvand) i stället för hus.json – annars hus.json med egna rumsnamn (sg_namn) och områden (planens omraden)
  async _modelRefChoice(base) {
    if (this._demoLoading) await this._demoLoading;
    for (let i = 0; i < 30 && !this._sourceObj && !this._hass; i++) await new Promise((ok) => setTimeout(ok, 100));   // HA ger hass strax efter start
    let plan = null;
    try { plan = await readPlan(await this._readOut(PLAN_KEY)); } catch (e) { if (this._hass || this._sourceObj) this._error("husritningen", e); }
    this._plan = plan;
    try { await this._nameRead(true); } catch (e) {}
    let d = null;
    if (planIsUsed(plan)) {
      try { const c = (this._hass && this._hass.config) || {}; let neighbourhood = null; try { neighbourhood = await this._readOut("sg_grannskap"); } catch (e) {} d = await buildHouseEverything(plan, { lat: c.latitude, lon: c.longitude, neighbourhood }); }
      catch (e) { this._error("det ritade huset", e); this._message("Det ritade huset gick inte att bygga – modellen visas i stället."); }
    }
    if (!d && localStorage.sg_hus_id) d = await (await import("./fn/flerahus.js")).plotHouse();   // flera hus: ett annat hus visar aldrig huvudhusets modell
    if (!d && !base && this._withoutHouse) {   // beta (10-minutersprovet): inget hus ritat än → exempelhuset + vägen vidare, aldrig ett fel
      const response = await fetch(MODEL_REF_URL.replace("/hus.json", "/demohus/lagenhet-2rok.json"));
      if (!response.ok) throw new Error("Exempelhus HTTP " + response.status);
      const p = normPlan(translateData(await response.json()));
      p.use = true; d = await buildHouseEverything(p, {});
      d.exampleHouse = true;
    }
    return this._fmLayer(d || roomChanges(base, NAME, plan && plan.regions));
  }
  // #27: föremålen som lagts till, bytts ut eller dolts i kortet (sg_foremal) läggs på modellen innan scenen byggs (fn/byggsats.js)
  async _fmLayer(d) {
    let v = {};
    try { v = (await this._readOut(FM_KEY)) || {}; } catch (e) { if (this._hass || this._sourceObj) this._error("föremålen", e); }
    this._fmStorage = v;
    try { await templates(v); const r = layerOn(d, v); FM_NAME = Object.assign({}, d && d.furnitureName, r.nameLabel); this._fmHiddenOnes = r.hiddenOnes; this._fmRelocated = r.relocated || {}; return r.d; }
    catch (e) { console.error("sg-hus-3d: föremålen", e); FM_NAME = {}; this._fmHiddenOnes = new Set(); this._fmRelocated = {}; return d; }
  }
  // namnen ändrade (här, på en annan skärm eller i ritaren): modellens rum, kortets kopior och rumsknapparna följer med
  _roomNameUpd() {
    const d = this._data; if (!d || !d.roomGroups) return;
    if (!d.drawn) roomChanges(d, NAME, this._plan && this._plan.regions);
    for (const r of this._room || []) { const o = d.room.find((q) => q.id === r.id); if (o) r.nameLabel = o.nameLabel; }
    for (const g of d.roomGroups) { const nm = this._chips && this._chips[g.id] && this._chips[g.id].querySelector(".nm"); assign(nm, g.nameLabel); }
  }
  async _buildAbout() {   // byte mellan ritat hus och hus.json: hela scenen byggs om på en ny canvas (som _kvalByt)
    this._stop();
    this._newCanvas();
    await this._start();
  }

  // ---------- egna namn (admin): sparas i HA "sg_namn", gäller alla skärmar ----------
  async _nameRead(force) {
    if (!force && this._nameT && performance.now() - this._nameT < 120000) return;   // läs om varannan minut: namn ändrade på en annan skärm syns utan omladdning
    try { const r = await this._readOut(NAME_KEY); NAME = r || {}; this._nameT = performance.now(); this._roomNameUpd(); } catch (e) { this._error("namnen", e); }
  }
  _nameCell(nameLabel, ownOne) {
    return `<div class="kopp"><label for="nnamn">Byt namn:</label><input id="nnamn" maxlength="60" value="${esc(nameLabel)}" autocomplete="off" data-key="nn">
      <button type="button" class="alla" data-act="nspara" data-key="ns">Spara namnet</button>${ownOne ? `<button type="button" class="alla" data-act="nater" data-key="na">Återställ modellens namn</button>` : ""}
      <p class="sam" role="status" aria-live="polite">${esc(this._nameWith || "")}</p></div>`;
  }
  async _nameSave(nameLabel) {
    const m = this._nameGoal; if (!m || !this._hass) return;
    nameLabel = String(nameLabel || "").trim().slice(0, 60);
    try {
      NAME = await this._others(NAME_KEY, (v) => { if (nameLabel && nameLabel !== m.std) v[m.keyName] = nameLabel; else delete v[m.keyName]; });
      this._nameWith = nameLabel && nameLabel !== m.std ? "Namnet sparat (gäller alla skärmar)." : "Modellens namn återställt.";
    } catch (e) { this._nameWith = "Kunde inte spara namnet."; }
    await m.backShow(); this._nameWith = "";
    const f = this._panel.querySelector("#nnamn"); if (f) f.focus({ preventScroll: true });
  }

  // ---------- sensorer knutna till föremål + gul kontur (markering) ----------
  _objBox() {   // namn -> Box3 ur modellens rådata (många föremål slås ihop till gemensamma nät när huset ritas och har då inget eget nät)
    if (!this._objB) {
      this._objB = new Map();
      for (const o of this._data.object || []) {
        if (!o.n || !o.d) continue;
        const b = new THREE.Box3(), v = new THREE.Vector3();
        for (const part of o.d) for (let j = 0; j < part.p.length; j += 3) b.expandByPoint(v.set(part.p[j] / 100, part.p[j + 1] / 100, part.p[j + 2] / 100));
        if (!b.isEmpty()) this._objB.set(o.n, b);
      }
    }
    return this._objB;
  }
  _itemsBox(n) {   // världsläge: egna nät (dörrar/portar sitter i grupper som vrids), annars rådata
    const ms = this._meshPerName[n];
    if (ms && ms.length) { const b = new THREE.Box3(); for (const m of ms) b.union(new THREE.Box3().setFromObject(m)); if (!b.isEmpty()) return b; }
    const b = this._objBox().get(n); return b ? b.clone() : null;
  }
  _mobHide(g, hide) {   // #29a2: möbelns trianglar i de sammanslagna näten nollas (syns inte, träffas inte) och läggs tillbaka
    const edited = new Set();
    for (const p of (this._mobPart && this._mobPart[g]) || []) {
      const a = p.mesh.geometry.attributes.position;
      if (hide && !p.saver) { p.saver = a.array.slice(p.s, p.s + p.len); a.array.fill(0, p.s, p.s + p.len); edited.add(a); }
      else if (!hide && p.saver) { a.array.set(p.saver, p.s); p.saver = null; edited.add(a); }
    }
    for (const a of edited) a.needsUpdate = true;
    if (edited.size) this._drawNow();
  }
  _itemsName(n) { return itemsName(n); }   // för fn/-moduler (planera.js)
  // R6: altanmöbler, spaljé, insynsskydd, plattor och tujor går att ta i när de är en hel sak i hus.json "mobler"
  _notItems(n) { const m = this._data && this._data.furnishings; return ITEMS_NOT.test(n) && !(m && PLOT_ITEM.test(n) && Object.prototype.hasOwnProperty.call(m, furnitureOf(this._data, n))); }
  _isItems(n) { return !!(n && !this._notItems(n) && (this._meshPerName[n] || this._objBox().has(n))); }
  _itemsAtPoint(p) {   // minsta föremålet vars låda ligger inom 15 cm från punkten (träff på ett sammanslaget nät)
    let bestOf = null, bv = Infinity;
    for (const [n, b] of this._objBox()) {
      if (b.distanceToPoint(p) > 0.15 || this._notItems(n)) continue;
      const s = b.getSize(new THREE.Vector3()), vol = (s.x + 0.01) * (s.y + 0.01) * (s.z + 0.01) + (n.startsWith("fm_") && s.y < 0.05 ? 1e6 : 0);   // en tillagd matta (tunn = liten volym) vinner aldrig över möbeln som står på den
      if (vol < bv) { bv = vol; bestOf = n; }
    }
    return bestOf;
  }
  _clickableItems(n) {
    if (!n || !this._data) return false;
    if (this._data.clickable && this._data.clickable[n]) return true;
    return !!(this._entConn && Object.values(this._entConn).includes(n));
  }
  _plotItem(n) { const d = this._data, g = d && d.furnitureName ? furnitureOf(d, n) : null; return g && Object.prototype.hasOwnProperty.call(d.furnitureName, g) ? g : null; }   // R6: hela saken som en del hör till
  _thingBox(n) {   // hela tomtsaken, annars föremålet
    const g = this._plotItem(n); if (!g) return this._itemsBox(n);
    const b = new THREE.Box3(); for (const x of this._data.furnishings[g] || []) { const q = this._itemsBox(x); if (q) b.union(q); } return b.isEmpty() ? this._itemsBox(n) : b;
  }
  _armNetwork(g) {   // armaturnät som bara består av möbelns delar (förrådets vägglampa): göms med den medan den flyttas
    const part = new Set(this._data.furnishings && this._data.furnishings[g]), F = new Set([...part].filter((n) => ARM_RE.test(n)).map(armFamily));
    for (const o of F.size ? this._data.object : []) if (ARM_RE.test(o.n) && !part.has(o.n)) F.delete(armFamily(o.n));
    return [...F].flatMap((f) => this._meshPerName[f] || []);
  }
  _itemsMiddle(n) {
    const c = (this._itemsC ||= new Map());
    if (!c.has(n)) { const b = this._itemsBox(n); c.set(n, b ? b.getCenter(new THREE.Vector3()) : null); }
    return c.get(n);
  }
  _itemsNear(p, count = 25) {   // [namn, avstånd] närmast p (på marken)
    const out = [];
    for (const n of new Set([...Object.keys(this._meshPerName), ...this._objBox().keys()])) {
      if (!this._isItems(n)) continue;
      const m = this._itemsMiddle(n); if (!m) continue;
      out.push([n, Math.hypot(m.x - p.x, m.z - p.z)]);
    }
    const sett = new Set();   // en rad per sak på tomten (närmaste delen), inte 30 ribbor
    return out.sort((a, b) => a[1] - b[1]).filter(([n]) => { const g = this._plotItem(n); return !g || (!sett.has(g) && !!sett.add(g)); }).slice(0, count);
  }
  async _entConnRead() {
    try { const r = await this._readOut(ENT_CONN); this._entConn = r || {}; }
    catch (e) { this._entConn = this._entConn || {}; }
  }
  async _entConnect(id, obj) {   // obj = null lossar
    if (!id || !this._hass) return;
    let txt;
    this._saverForget([id]);
    try {
      this._entConn = await this._others(ENT_CONN, (k) => { if (obj) k[id] = obj; else delete k[id]; });
      if (obj) await this._entWrite((pos) => { delete pos[id]; });   // läget följer föremålet; "Lossa" ger då automatiskt läge
      this._undoClear((s) => !(s.type === "ent" && s.id === id)); this._redStd("ent", id);   // äldre steg gäller läget före kopplingen
      txt = obj ? `Knuten till ${itemsName(obj)}.` : "Lossad. Symbolen står på sitt automatiska läge.";
    } catch (e) { console.error("sg-hus-3d: koppling", e); txt = "Kunde inte spara. Försök igen."; }
    this._message("");
    await this._entAbout();   // en pågående ombyggnad hoppar annars över vår
    this._showEnt(id, txt);
    const f = this._panel.querySelector("#ekopp"); if (f) f.focus({ preventScroll: true });
  }
  // typ "hover" (muspekaren över ett klickbart föremål) eller "vald" (föremålet den valda sensorn sitter på): gul kontur som ritas ovanpå
  _highlight(type, n, frame) {
    const M = (this._ground ||= {});
    if (M[type]) {
      this._scen && this._scen.remove(M[type]);
      if (M[type].userData.hose) M[type].userData.hose();   // fn/lampmark.js
      if (M[type].isBox3Helper || M[type].type === "Box3Helper") { M[type].geometry.dispose(); M[type].material.dispose(); }   // konturens kanter är cachade och delas, ramen är ny varje gång
      M[type] = null;
    }
    if (frame && frame.isObject3D) { if (this._scen) { this._scen.add(frame); M[type] = frame; } this._drawNow(); return; }
    if (!n && frame && this._scen) n = " ram";
    if (n && this._scen && (frame || (!this._meshPerName[n] && this._objBox().has(n)))) {   // sammanslaget föremål/ljuspunkt: ram runt lådan
      const h = new THREE.Box3Helper(frame || this._objBox().get(n).clone().expandByScalar(0.03), 0xffd27a);
      h.material.depthTest = false; h.material.transparent = true; h.material.toneMapped = false; h.renderOrder = 30; h.name = "markering";
      this._scen.add(h); M[type] = h;
    } else if (n && this._scen && this._meshPerName[n]) {
      const g = new THREE.Group(); g.name = "markering";
      const km = (this._edgeMat ||= {});
      km[type] ||= new THREE.LineBasicMaterial({ color: type === "selected" ? 0xffd27a : 0xffe7a8, depthTest: false, transparent: true, toneMapped: false });
      const edges = (this._edges ||= new WeakMap());
      this._scen.updateMatrixWorld(true);
      for (const m of this._meshPerName[n]) {
        if (!m.geometry || m.isInstancedMesh) continue;
        if (!edges.has(m.geometry)) edges.set(m.geometry, new THREE.EdgesGeometry(m.geometry, 25));
        const l = new THREE.LineSegments(edges.get(m.geometry), km[type]);
        l.matrixAutoUpdate = false; l.matrix.copy(m.matrixWorld); l.renderOrder = 30;
        g.add(l);
      }
      this._scen.add(g); M[type] = g;
    }
    this._drawNow();
  }

  // ---------- export: modellen som den ser ut nu (flyttade lampor/armaturer/utelampor, växter, träd), med taket på, som glTF-binär (.glb).
  // Meter, y uppåt (glTF-standard), x öster, z söder. Symboler, Zigbee-lagret, glöd och markeringar tas inte med; entiteter knutna till
  // föremål följer med som extras (scenens sg_sensorer, föremålets sensorer) och som markörer sensor_<entitet>. ----------
  async _exportAll() {
    const b = this.shadowRoot.querySelector(".export");
    if (!this._scen || b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true"); b.textContent = "Förbereder 3D-filen …";
    const e0 = this._e;
    try {
      const { GLTFExporter } = await import("./GLTFExporter.js");
      const weather = this._fn && this._fn.activeOnes.get("weather"); if (weather && weather.idle) weather.idle();   // träden raka (svajet är en skjuvning som glTF inte kan spara); svajar igen vid nästa bild
      this._e = 0; this._applyE(); this._scen.updateMatrixWorld(true);
      const out = new THREE.Scene(); out.name = this.houseName();
      const visible = (o) => { for (let x = o; x; x = x.parent) if (!x.visible || x.name === "zigbee" || x.name === "deviceList" || x.name === "markering" || EXPORT_NOT.has(x.name) || x === this._cam) return false; return true; };
      this._scen.traverse((m) => {
        if (!m.isMesh || m.isSprite || !visible(m) || !m.geometry || !m.geometry.attributes.position) return;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || mat.blending === THREE.AdditiveBlending || mat.colorWrite === false || mat.isShaderMaterial) return;   // glöd, ljuspölar, himmel, hjälpobjekt
        const k = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, m.material, m.count) : new THREE.Mesh(m.geometry, m.material);
        if (m.isInstancedMesh) { k.instanceMatrix = m.instanceMatrix; if (m.instanceColor) k.instanceColor = m.instanceColor; }
        m.matrixWorld.decompose(k.position, k.quaternion, k.scale); k.name = m.name || "part";
        out.add(k);
      });
      // sensorer och andra entiteter knutna till föremål följer med som data (glTF extras) och som små markörer "sensor_<entitet>"
      if (this._hass && !this._entConn) await this._entConnRead();
      const ank = this._entAnchor(), sensors = [], st = (this._hass && this._hass.states) || {};
      const groundMat = new THREE.MeshStandardMaterial({ color: 0xffb020 }), groundGeo = new THREE.SphereGeometry(0.05, 12, 8);
      for (const [ent, c] of Object.entries(ank)) {
        const nameLabel = (st[ent] && st[ent].attributes && st[ent].attributes.friendly_name) || ent;
        const rad = { entity_id: ent, nameLabel, items: c.obj, items_name: itemsName(c.obj), tied: !!(this._entConn && this._entConn[ent] === c.obj), modeKey: [c.x, c.y, c.z].map((v) => Math.round(v * 100) / 100) };
        sensors.push(rad);
        const mk = new THREE.Mesh(groundGeo, groundMat); mk.name = "sensor_" + ent.replace(/[^a-z0-9_]/gi, "_"); mk.position.copy(c); mk.userData = rad; out.add(mk);
        for (const k of out.children) if (k.name === c.obj) (k.userData.sensors ||= []).push(ent);
      }
      out.userData = { sg_sensorer: sensors };
      const data = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
      const url = URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      const a = document.createElement("a"); a.href = url; a.download = this.fileName(`3d-${new Date().toISOString().slice(0, 10)}.glb`);
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      this._message(`3D-filen är klar (${out.children.length} delar, ${(data.byteLength / 1e6).toFixed(1).replace(".", ",")} MB).`);
    } catch (x) {
      console.error("sg-hus-3d: export", x);
      this._message("Kunde inte skapa 3D-filen. Försök igen i en webbläsare på datorn.");
    } finally {
      this._e = e0; this._applyE(); this._drawNow();
      b.setAttribute("aria-busy", "false"); b.textContent = "Ladda ner 3D-modellen (.glb)";
      clearTimeout(this._entWithT); this._entWithT = setTimeout(() => this._message(""), 4000);
    }
  }

  // ---------- tvillingfilen (PLAN-3D fas 0.5): tvilling.js laddas först vid tryck ----------
  async _twin(action, button) {
    if (!this._scen) return;
    let m;
    try { m = await import(TWIN_MODULE); }
    catch (e) { console.error("sg-hus-3d: tvilling.js", e); this._message("Kunde inte ladda tvillingfunktionen. Ladda om sidan."); setTimeout(() => this._message(""), 4000); return; }
    return m[action](this, button);
  }
  _twinHelp() { return { itemsStd: (n) => { const e = NAME["foremal:" + n]; if (e) delete NAME["foremal:" + n]; const s = itemsName(n); if (e) NAME["foremal:" + n] = e; return s; }, ENT_HEIGHT, esc }; }
  async _twinRebuild() {   // efter import: läs om allt som importen kan ha ändrat och bygg om lagren som är på
    this._itemsC = null;
    await this._nameRead(true);
    await this._entConnRead();
    if (this._hass) { this._lampLast = false; await this._lampRead(); }
    if (this._entBuilt) {
      await this._entAbout();
    }
    if (this._zbOn) await this._zigbee(true);
    if (this._plantOn && this._D && this._plantFil) {
      try { const r = await this._D.load(this._hass, this._plantUrl()); this._plantPos = r.pos; this._buildPlants(this._plantFil, this._plantPos); } catch (e) { this._error("växternas platser", e); }
    }
    if (this._selected || this._entSelected || this._zbSelected || this._plantSelected || this._lampSelected) this._closePanel(false);
    this._updateChips(); this._drawNow();
  }

  // ---------- funktioner per skärm (PLAN-3D fas 0): modulerna i fn/ laddas först när de slås på ----------
  async _fnStart() {
    if (!this._fnLib) {
      try { this._fnLib = await import(FN_MODULE); }
      catch (e) { console.error("sg-hus-3d: funktioner.js", e); this._message("Kunde inte ladda funktionsvalen. Ladda om sidan."); return; }
    }
    if (!this._scen) return;
    if (!this._fn) this._fn = new this._fnLib.Features(this);
    if (this._hass && !this._fnRetrieved) { this._fnRetrieved = true; await this._fn.retrieve(); } else await this._fn.apply();
    clearInterval(this._fnTimer);
    this._fnTimer = setInterval(() => { if (this._hass && this._visible !== false) this._fn.retrieve(); this._seasonalApply(); }, 120000);   // admin kan ha ändrat valen från en annan skärm
  }

  _fnChanged() {
    const p = this._fn && this._fn.profile(), fresh = p !== this._fnProfLater; this._fnProfLater = p;
    this._profileApply();
    this._setting.changed(fresh);   // profilen bytt (t.ex. fullt läge slut): dialogen ritas om
    this._drawNow();
  }

  // profilen syns i kortet: kugghjulet bara för admin i barnvakt/barn, barnets rum som enda rumsknappar
  _profileApply() {
    const F = this._fn, s = this.shadowRoot; if (!F || !s) return;
    const p = F.profile(), limit = p !== "alla";
    this.dataset.profil = p; this.dataset.skarm = F.type();   // U8: plattans utseende (fn/profilvy.js)
    if (limit && this._mode && this._mode.modeKey !== "styr") this._mode.swap("styr").catch(() => {});   // PR3-13: barnvakt/barn har ingen lägesrad – öppet Planera-ark stängs
    const c = this._controls, lv = F.read_("angle");
    if (c && (lv ? c.enableRotate : this._angleLast)) { this._angleLast = lv; c.enableRotate = !lv; c.touches.ONE = THREE.TOUCH.PAN; c.mouseButtons.LEFT = THREE.MOUSE.PAN; }   // U8: låst vinkel, dra flyttar i stället. Rör inte Inreds vy uppifrån (fn/inred.js), som också stänger av vridningen
    arrange(this, OV_ORDER);
    const k = s.querySelector(".fnk"), hide = limit && !F.admin;
    if (k) { if (hide && (this._fnOpen || s.activeElement === k)) { this._setting.close(true); this._canvas.focus(); } k.hidden = hide; }
    const room = p === "barn" ? F.kidGroups().map((g) => g.id) : null;
    for (const [id, b] of Object.entries(this._chips || {})) b.hidden = !!(room && !room.includes(id));
    if (this._statusRow) { this._statusRow.profile(); this._statusRow.limit(); }   // U6b
    if (this._layerPanel) this._layerPanel.sync();   // NAV N2/G10
    if (this._searchPanel) this._searchPanel.sync();   // NAV N3
  }

  get _fnOpen() { return !!(this._setting && this._setting.open); }   // panelen Inställningar (fn/installningar.js)

  // Auto-vakten: efter minst 2 s vridning under 30 bilder/s byggs scenen om ett steg lägre när man släpper (sparat val ändras inte)
  _fpsDecision() {
    const v = this._fpsGuard;
    if (!v || v.time < 2000) return;
    const fps = v.frames / v.time * 1000;
    if (fps >= AUTO_MIN_FPS) { this._fpsGuard = null; return; }
    const fresh = AUTO_STEP[this._q]; if (!fresh) { this._fpsGuard = null; return; }
    this._autoRoof = fresh; this._fpsGuard = null;
    console.info(`sg-hus-3d: ${Math.round(fps)} bilder/s i ${this._q} – Auto byter till ${fresh}.`);
    this._stop();
    this._newCanvas();
    this._start().then(() => {
      const t = `Bytte till ${QUALITY_NAME[fresh]} för jämnare rörelse. Ändra under Inställningar (kugghjulet) → Skärm och profil.`;
      this._message(t); clearTimeout(this._autoWithT);
      this._autoWithT = setTimeout(() => { if (!this._with.hidden && this._withT === t) this._message(""); }, 8000);
    });
  }

  // Ultra gick inte att köra (shader kompilerade inte eller scenbygget kastade): bygg om i Hög, utan att ändra sparat val
  _ultraError() {
    if (this._noneUltra) return;
    this._noneUltra = true;
    console.warn("sg-hus-3d: Ultra fungerar inte i den här webbläsaren – byter till Hög.");
    this._stop();
    this._newCanvas();
    this._start();
  }

  // byter kvalitet direkt: scenen byggs om på en ny canvas (den gamla kontexten släpps i _stopp)
  async _qualitySwap(v) {
    try { if (v === "auto") localStorage.removeItem(LS_QUALITY); else localStorage.setItem(LS_QUALITY, v); } catch (e) {}
    this._stop();
    this._newCanvas();
    await this._start();
    this._setting.qualityDone(QUALITY_NAME[this._q]);
  }

  // ---------- översikten (PLAN-3D fas 1): gemensam remsa under 3D-ytan, en rad per funktion i fast ordning ----------
  _regMat(cache) { for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allMat.push(m); } }
  async _entAbout() { for (let i = 0; this._entBuilding && i < 50; i++) await new Promise((ok) => setTimeout(ok, 100)); this._entBuilt = false; await this._entBuild(); await this._entShow(null); }
  _ovRow(id) {
    const ov = this.shadowRoot.querySelector(".oversikt");
    let r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`);   // U6d: raden kan vara lånad till ett ark
    if (!r) {
      r = document.createElement("div"); r.className = "ovrad"; r.dataset.fn = id;
      ovAdd(this, r, OV_ORDER);
    }
    ov.hidden = false; r._away = false;
    return r;
  }
  // hopfälld verktygsrad (GENOMGANG #1): bara ikon, text och knappen "Namn ▸" tills man öppnar. Returnerar oppna(bool) – öppnas av sig själv när verktyget är i bruk.
  _ovFold(rad, nameLabel, inner) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ovvik";
    inner.id = inner.id || "ovvik-" + rad.dataset.fn; inner.dataset.vikt = ""; b.setAttribute("aria-controls", inner.id);
    rad.insertBefore(b, inner);
    const assign = (o) => { inner.hidden = !o; b.setAttribute("aria-expanded", String(o)); b.innerHTML = `${nameLabel}<span aria-hidden="true"> ${o ? "▾" : "▸"}</span>`; };
    b.addEventListener("click", (e) => { e.stopPropagation(); assign(inner.hidden); });
    assign(false);
    return (o) => { if (o && inner.hidden) { assign(true); ovOpenUp(inner); } };
  }
  _ovTakeAway(id) {
    const ov = this.shadowRoot && this.shadowRoot.querySelector(".oversikt"); if (!ov) return;
    const r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); if (r) { r._away = true; r.remove(); }   // U6d: även en lånad rad (_bort: arket lägger inte tillbaka den bredvid en ny)
    ov.hidden = !ov.children.length;
  }
  // rum-id för ett HA-område (hus.json omraden) eller för en entitet (område, annars rumsgruppens lampor/termometer)
  _entRegion(id) {
    const h = this._hass, e = h && h.entities && h.entities[id], dv = e && e.device_id && h.devices && h.devices[e.device_id];
    return (e && e.area_id) || (dv && dv.area_id) || null;
  }
  _entRoom(id) {
    const d = this._data; if (!d) return null;
    const room = (d.regions || {})[this._entRegion(id)];
    if (room) return room;
    const g = d.roomGroups.find((q) => q.light.includes(id) || q.temp === id);
    return g ? g.room[0] : null;
  }
  _roomMiddle(roomId) {
    const r = (this._room || []).find((q) => q.id === roomId);
    return r && r.box ? new THREE.Vector3((r.box[0] + r.box[2]) / 2, 1.3, (r.box[1] + r.box[3]) / 2) : null;
  }
  // var en entitet syns i 3D: symbolen i Visa:, föremålet den sitter på, annars mitten av rummet (null = ingen plats)
  _entPoint(id) {
    if (!this._scen) return null;
    const m = this._entMesh && this._entMesh.get(id); if (m) return m.position.clone();
    const port = this._gates && this._gates.find((p) => p.ent === id);
    const a = this._entAnchor()[id]; if (a) return a;
    const opening = this._data.openings.find((o) => o.ent === id);
    const obj = (opening && opening.object[0]) || (port && this._data.entityList.garageDoor[id]) || (id === this._data.entityList.read ? this._data.entityList.read_object : null);
    const b = obj && this._itemsBox(obj); if (b) return b.getCenter(new THREE.Vector3());
    const r = this._entRoom(id); return r ? this._roomMiddle(r) : null;
  }
  // tonar ner huset (Är allt OK? → Visa i 3D): mörk skiva framför kameran, symbolerna (renderOrder > 23) ritas ovanpå
  _darken(turnedOn) {
    if (!this._cam || !this._scen) return;
    if (turnedOn && !this._darkMesh) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x050812, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, toneMapped: false }));
      m.position.set(0, 0, -2.6); m.renderOrder = 23; m.frustumCulled = false;
      this._allMat.push(m.material);
      this._cam.add(m); if (!this._cam.parent) this._scen.add(this._cam);
      this._darkMesh = m;
    }
    if (this._darkMesh) this._darkMesh.visible = !!turnedOn;
    this._drawNow();
  }

  // ---------- rendering på begäran ----------
  _neighbourVision(turnedOn = !!(this._fn && this._fn.active("surroundings"))) {   // ägaren 2026-12-14: det som modellen märkt granne_* är grannens och följer lagret Grannskapet
    for (const [n, l] of Object.entries(this._meshPerName || {})) if (NEIGHBOUR.test(n)) for (const m of l) m.visible = turnedOn;
    this._drawNow && this._scen && this._drawNow();
  }
  _drawNow() {
    if (!this._scen || this._raf || this._visible === false || this._paused) return;   // _pausad: Bildläget (fn/bildlage.js) visar bilder
    this._raf = requestAnimationFrame((t) => this._frame(t));
  }

  _frame() {
    this._raf = 0;
    if (!this._scen || !this._renderer) return;
    const now = performance.now();
    const v = this._fpsGuard;   // Auto: mät bildtakten medan någon vrider (de första 250 ms i varje drag räknas inte – shaders kompileras)
    if (v && this._touch) { if (!v.drag) v.drag = now; else if (now - v.drag > 250) { v.time += now - this._latest; v.frames++; } } else if (v) v.drag = 0;
    const dt = Math.min(100, now - (this._latest || now));
    this._latest = now;
    let continued = false;
    if (this._anim) {
      const a = this._anim, k = clamp((now - a.t0) / ANIM_MS, 0, 1);
      this._e = a.from + (a.to - a.from) * k;
      this._applyE();
      if (k >= 1) { this._anim = null; this._e = a.to; this._applyE(); } else continued = true;
    }
    if (this._cctv) {
      const k = clamp((now - this._cctv.t0) / this._cctv.dur, 0, 1), s = this._cctv.ease ? this._cctv.ease(k) : k * k * (3 - 2 * k);
      if (this._cctv.step) this._cctv.step(s);   // egen bana (fn/inred.js: runt målet till vyn rakt uppifrån)
      else { this._controls.target.lerpVectors(this._cctv.t, this._cctv.mt, s); this._cam.position.lerpVectors(this._cctv.p, this._cctv.mp, s); }
      if (k >= 1) this._cctv = null; else continued = true;
    }
    for (const o of this._opening) {
      if (o.k !== o.goal) {
        const step = dt / 550;
        o.k = o.goal > o.k ? Math.min(o.goal, o.k + step) : Math.max(o.goal, o.k - step);
        this._setOpening(o); continued = true;
      }
    }
    for (const p of this._gates) {
      if (p.k !== p.goal) {
        const step = dt / 900;
        p.k = p.goal > p.k ? Math.min(p.goal, p.k + step) : Math.max(p.goal, p.k - step);
        this._setGate(p); continued = true;
      }
    }
    if (this._lightStep(dt)) continued = true;   // N9 L3: övertoning av ljusen
    if (this._controls.update()) continued = true;
    if (this._touch) continued = true;
    if (this._entPuls && this._fnShow && this._entGroup && this._entGroup.visible) continued = true;   // larmande sensor pulserar (fn/enheter3d.js; inte vid reducerad rörelse)
    const nr = clamp(this._cam.position.distanceTo(this._controls.target) / 10, this._whenMin || 0.2, 2.5);   // _narMin: gåläget (fn/ga.js)   // near följer avståndet: nära går, djupprecisionen på håll som förut
    if (Math.abs(nr - this._cam.near) > 0.04 * this._cam.near) { this._cam.near = nr; this._cam.updateProjectionMatrix(); }
    this._zbScale(); this._lampScale(); this._entScale(); if (this._networkLayer) this._networkLayer.scale(); if (this._networkPanelModule) this._networkPanelModule.frame(); this._handSync(); this._multiSync();
    this._hiddenOnesBefore();   // fn/dolda.js: dolda lampor hålls dolda oavsett vad lägena satt
    if (this._scen5) this._scen5.block();   // VK-7a: avskuret kvarter (fn/scen.js)
    if (this._composer) this._composer.render(); else this._renderer.render(this._scen, this._cam);
    if (this._fn) this._fn.instant(now);
    if (continued) this._drawNow(); else this._latest = 0;
  }
}

// GENOMGANG #16: delarnas metoder (fn/zigbee3d.js, fn/lampor3d.js, fn/enheter3d.js) läggs på klassen med samma namn som förut.
// Ett namn som redan finns stoppar starten (hellre ett tydligt fel än att en metod tyst skrivs över).
for (const part of [zigbee3d, lamps3d, devices3d, hiddenOnes, edit, fineTune, choose, doorHandle, read, several, pointAt, editTips, origin, lampGround, lightString, turn, plantStatics]) {
  part.dependencies({ CSS_escape, esc, itemsName, clamp, lampColor, toHex, roomTempFromHA, plantModule: PLANT_MODULE });
  const p = part.Methods.prototype;
  for (const k of Object.getOwnPropertyNames(p)) {
    if (k === "constructor") continue;
    if (Object.prototype.hasOwnProperty.call(SgHouse3d.prototype, k)) throw new Error(`sg-hus-3d: ${k} finns två gånger`);
    Object.defineProperty(SgHouse3d.prototype, k, Object.getOwnPropertyDescriptor(p, k));
  }
}

// attributväljare med säkra tecken
function CSS_escape(s) { return String(s).replace(/["\\]/g, "\\$&"); }

if (!customElements.get("windowlit-card")) customElements.define("windowlit-card", SgHouse3d);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "windowlit-card")) {
  window.customCards.push({ type: "windowlit-card", name: "Windowlit", description: "Miniatyr av huset med ljus, dag/natt, snö och rumsstyrning." });
}
