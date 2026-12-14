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
import { vaxtModell } from "./vaxt3d.js";
// GENOMGANG #16: Zigbee-enheterna, lamporna och enhetssymbolerna ligger i egna moduler (metoderna läggs på klassen nedan)
import * as zigbee3d from "./fn/zigbee3d.js";
import * as lampor3d from "./fn/lampor3d.js";
import * as redigera from "./fn/redigera.js";
import * as finjustera from "./fn/finjustera.js";
import * as valj from "./fn/valj.js";
import * as handtag from "./fn/handtag.js";
import * as las from "./fn/las.js";
import * as flera from "./fn/flera.js";
import * as pek from "./fn/pek.js";
import * as vaxtstatik from "./fn/vaxtstatik.js";   // FX-g: alla växter alltid synliga
import * as vrid from "./fn/vrid.js";   // FX-c: vinkel för växter, Zigbee och nät
import * as redtips from "./fn/redtips.js";
import * as ursprung from "./fn/ursprung.js";
import * as slinga from "./fn/slinga.js";   // L-2: sätt ut ljusslingor
import * as lampmark from "./fn/lampmark.js";   // L-1: _markeraLampa, markeringen följer slingan
import * as enheter3d from "./fn/enheter3d.js";
import * as dolda from "./fn/dolda.js";   // UX punkt 7: Dölj i 3D (sg_dolda) + Ta bort växt från kartan
import { ORDNING_CSS, ovLagg, ordna, ovOppna } from "./fn/ordning.js";   // UX U1: rumsknapparna först, Just nu/Verktyg
import { STIL_VAR, STIL_DELAR, KORT_CSS, sattTema, stangFragor } from "./fn/stil.js";
import { DESIGN2_CSS, sattDesign } from "./fn/design2.js";
import { UI_CSS, monteraSegment } from "./fn/ui/ui.js";
import { ikon, phHtml } from "./fn/ikoner.js";   // PR-3 (PRODUKT-I55): ✕ som ikon   // PR-3: komponenterna (bakom flaggan)
import { Scen, designPa } from "./fn/scen.js";
import { Rorelse, RORELSE_CSS, easeUt, KAMERA_MS } from "./fn/rorelse.js";
import { Vilokort, VILO_CSS, vilaLage, vilaTack, vilaTackBort } from "./fn/vilokort.js";   // PR-7 vilokortet (lage: vila, bakom flaggan)   // PR-6 Rörelse (bakom flaggan)   // PR-5 Scenen: himmel, miniatyrön, fokus (bakom flaggan)
import { StyrPanel } from "./fn/ui/styrpanel.js";   // PR-3: Styr som berättelse (bakom flaggan)   // PR-2: ny grund bakom designflaggan (data-design="2")
import { Lagesrad, IO_IKON } from "./fn/lagesrad.js";
import { Styr, HALL_MS, RORELSE_PX } from "./fn/styr.js";   // U5: all styrning
import { Larm } from "./fn/larm.js";   // U7: larmbannern
import { Vanliga } from "./fn/vanliga.js";   // U5c: Hela huset, Mina vanliga, Fråga först
import { Snabbmeny } from "./fn/snabbmeny.js";   // U5b: håll, ⋯, högerklick
import { PlaneraArk } from "./fn/planeraark.js";   // U6c: Planera i arket
import { monteraProfilvy } from "./fn/profilvy.js";   // U6f
import { Installningar } from "./fn/installningar.js";   // U6e
import { KollArk, UtforskaArk, LagerChips } from "./fn/lageark.js";   // U6d
import { LagerPanel } from "./fn/lager.js";   // NAV N2
import { SokPanel } from "./fn/sok.js";   // NAV N3
import { Laptop } from "./fn/laptop.js";   // LV-1
import { Lage, registreraKortet } from "./fn/lage.js";   // U6a: ett verktyg i taget
import { Panel } from "./fn/panel.js";   // U6a: ark / sidopanel / dialog   // U4 Stilgrund: variabler, ljust/mörkt, radkomponent
import { flyttlageInit } from "./fn/flyttlage.js";   // N4 (DESIGN-NAV §2d): Flyttläget för lampor, växter, Zigbee och symboler (tog över fn/placera.js)
import { ENT_HOJD, utanforKlippsasong, entTillstand } from "./fn/enheter3d.js";
import { byggKropp } from "./fn/utekropp.js";   // LM-1/LM-2: utelampornas kroppar (slingor, spotar, marklampor, lister), syns även släckta
import { lagerPa, FM_NYCKEL, mobelAv } from "./fn/byggsats.js";   // #27: föremål (sg_foremal) som lager ovanpå modellen
import { panelHuvud } from "./fn/panelhuvud.js";   // 2026-12-08: fast rubrik, höjd Halv/Hög, stäng vid lägesbyte
import { foljSprak, lang, t as tr, satt } from "./fn/sprak.js";   // HX-3b: engelska efter HA-språket (ordlistan lat-laddad)
import { PLAN_NYCKEL, normPlan, planAnvands, byggHus, rumAndringar, rumTempFranHA } from "./fn/planbygge.js";   // GENOMGANG #6 husritaren

// hus.json ärver resursens ?v= så att en ny version inte fastnar i webbläsarens cache (höj v vid varje uppladdning)
// växtlagret: på localhost (testsidan) ligger vaxter.json i ../vaxter/, i HA under /local/windowlit/plants/
const VAXT_URL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URL("../vaxter/vaxter.json", import.meta.url).href : "/local/windowlit/plants/vaxter.json";
// växtregistret (HA sg_vaxter + sg_vaxt_pos) läses via samma modul som trädgårdskartan; ärver resursens ?v=
const GRANNE = /^granne_/;   // hus.json: objekt som är grannens (bygg.py), ritas bara med Grannskapet
const VAXT_MODUL = new URL("../vaxter/vaxtdata.js" + new URL(import.meta.url).search, import.meta.url).href;
const VAXT_LS = "sg_hus_vaxter";
const FN_MODUL = new URL("./funktioner.js" + new URL(import.meta.url).search, import.meta.url).href;   // funktionsval per skärm (PLAN-3D fas 0)
// adapterlagret (PLAN-3D fas 0.5): all lagring går via källan; demo-källan och tvillingfilen laddas bara när de behövs
const KALLA_MODUL = new URL("./datakalla.js" + new URL(import.meta.url).search, import.meta.url).href;
const DEMO_MODUL = new URL("./datakalla/demo.js" + new URL(import.meta.url).search, import.meta.url).href;
const MQTT_MODUL = new URL("./datakalla/mqtt.js" + new URL(import.meta.url).search, import.meta.url).href;   // F2a: bara i MQTT-läge
const KALLARAD_MODUL = new URL("./fn/kallarad.js" + new URL(import.meta.url).search, import.meta.url).href;
const VERSION_MODUL = new URL("./fn/version.js" + new URL(import.meta.url).search, import.meta.url).href;   // "Det finns en ny version" (U3)
const TVILLING_MODUL = new URL("./tvilling.js" + new URL(import.meta.url).search, import.meta.url).href;
const REAL_MODUL = new URL("./fn/realism.js" + new URL(import.meta.url).search, import.meta.url).href;   // Ultra-nivån (PLAN-3D fas 7a)
const LS_KVAL = "sg_hus_kvalitet";   // bildkvalitet vald på den här webbläsaren (kugghjulspanelen)
let kallaLibP = null;
const VAXT_KAT = { "Fruktträd": "#a3302a", "Prydnadsträd": "#2d6a3e", "Bärbuskar": "#4b3a8f", "Prydnadsbuskar": "#8a3a6e", "Blommor": "#a04a00", "Övriga växter": "#3d5a2a" };
for (const k in VAXT_KAT) VAXT_KAT[k] = [null, VAXT_KAT[k]];   // samma form som kartans KAT (ikon, färg)
// lampornas armaturer: ett eget (sammanslaget) nät per armatur, så att den kan följa lampan när den flyttas
const ARM_RE = /^(takarm_|kronan_|armatur_|mobel_(bordslampa|vagglampa|golvlampa)|forrad_vagglampa|lekstuga_vagglampa)/;
const armFamilj = (n) => n.replace(/_(arm|hylsa|sladd|ror|kupa|band|ring|mitt|knopp|lob|skena|pinne|spot|fot|kropp|skarv|glas|lock|kant|pelare|skarm|faste|stang|tak|spira)(_.*)?$/, "");
const ENT_KOPP = "sg_enheter_koppling";   // {entitet: objektnamn}: sensorn sitter på föremålet (ägaren 2026-12-05)
const FOREMAL_EJ = /^(vagg|golv|tak|mark|lampa|armatur|takarm|kronan|sockel|trad|tuja|dack|insynsskydd|spalje|stigplatta|bil|veranda|altantak|zb_|ent_)/;
const ORD = { hogskap: "högskåp", overskap: "överskåp", vaggskap: "väggskåp", barskap: "barskåp", olforrad: "ölförråd", elskap: "elskåp", skoskap: "skoskåp", lador: "lådor", kladk: "klädkammare", kladstallning: "klädställning", spjalsang: "spjälsäng", sanggavel: "sänggavel", fatolj: "fåtölj", hangmatta: "hängmatta", lopband: "löpband", vaxt: "växt", alokasia: "alokasia", tvatt: "tvätt", ho: "ho", dorr: "dörr", fonster: "fönster", fonsterbrada: "fönsterbräda", tv: "TV", bank: "bänk", byra: "byrå", bankskiva: "bänkskiva", hylla: "hylla", skap: "skåp", soffbord: "soffbord", sang: "säng", nattduksbord: "nattduksbord", brevlada: "brevlåda", forrad: "förråd", kok: "kök", utekok: "utekök", lada: "låda", odlingslada: "odlingslåda",
  sang: "säng", tvatt: "tvätt", spjalsang: "spjälsäng", byra: "byrå", hylla: "hylla", frys: "frys", kyl: "kylskåp", ute: "ute", vanster: "vänster", hoger: "höger", skap: "skåp", lada_: "låda" };
const NAMN_KEY = "sg_namn";   // egna namn satta av admin: {"trad:<modellens namn>": "Lönnen", "foremal:<objekt>": "Frysen"} (ägaren 2026-12-05)
let NAMN = {};
const TOMTSAK = /^(dack_|insynsskydd|spalje|stigplatta|tuja)/;
let FM_NAMN = {};   // #27: namnen på föremål som lagts till i kortet (sg_foremal)
function foremalNamn(n) {   // "garageport_vanster" -> "Garageport vänster", "fonster_91_1431" -> "Fönster"
  if (NAMN["foremal:" + n]) return NAMN["foremal:" + n];
  if (FM_NAMN[n]) return FM_NAMN[n];
  if (n === "ytterdorr") return "Ytterdörren";
  if (n === "brevlada") return "Brevlådan";
  if (n === "navimow_station") return "Navimows laddstation";
  if (n === "navimow_klippare") return "Navimow (klipparen)";
  if (n === "spabad" || n === "spabad_vatten") return "Spabadet";
  const ord = n.replace(/^(dack_altan_)?mobel_/, "").split("_").filter((w) => !/^\d+$/.test(w)).map((w) => ORD[w] || w);
  const t = ord.join(" ") || n;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
// husbygget har ritat in en ändrad slinga: p0 är modellens egna punkter, och kortet lägger själv på det sparade (fn/slinga.js)
const modellensSlingor = (d) => { for (const u of (d && d.utelampor) || []) if (u.p0) { u.p = u.p0; delete u.p0; } return d; };
const MODELL_URL = new URL("./hus.json" + new URL(import.meta.url).search, import.meta.url).href;

const VXF = "Slå på lagret Växter – namn och info och Flytta växter (admin), eller dra i trädgårdskartan";   // hjälptexten om att flytta växter (två ställen)
const FLYTT = 7.5;          // hur högt taket lyfts i inomhusläget (m)
const VAGG_INNE = 0.5;      // väggarnas höjdskala i inomhusläget
const ANIM_MS = 700;
const EXPORT_EJ = new Set(["sol_skiva", "sol_bana", "bussen", "allt_ok", "vader_sno", "vader_regn", "vader_utetemperatur", "vader_mane", "vader_sol", "vader_drivor", "vader_yr", "buss_skylt", "wifitackning"]);   // översiktens tillfälliga delar följer inte med i .glb
const OV_ORDNING = ["barnvakt", "godnatt", "alltOk", "hemma", "buss", "kameror", "hitta", "ga", "robotar", "vader", "klimat", "energi", "sensorer", "tid", "monster", "arstid", "planera", "ritare", "sol", "bildlage"];   // översiktsremsans ordning (PLAN-3D fas 1): svar före verktyg (GENOMGANG #1)
const MITT = new THREE.Vector3(10.4, 1.2, -0.6);   // husets mitt (x öst, z söder)
// genvägar utomhus: namn, x (öst), z (söder) i meter, avstånd
const PLATSER = [["Uteköket", -7.4, -6.3, 20], ["Altanen", 9, -2.5, 18], ["Uppfarten", 20.5, -3, 20], ["Framsidan", 6.3, 9.7, 22],
  ["Gungan", -4.3, 8.5, 18], ["Lekstugan", -9, 3, 18], ["Förrådet", 4.3, -17.3, 20]];
const KAMERA_START = new THREE.Vector3(-19, 22, 33);
const MAX_PUNKTLJUS = 8;
const LANGTRYCK_MS = 600;

const NIVA = {
  low: { prMax: 1.5, tex: 2048, skuggor: false, bloom: false, punkt: 0 },
  medium: { prMax: 2, tex: 2048, skuggor: false, bloom: false, punkt: 0 },
  high: { prMax: 2, tex: 4096, skuggor: true, bloom: true, punkt: MAX_PUNKTLJUS },
  ultra: { prMax: 2, tex: 4096, skuggor: true, bloom: true, punkt: MAX_PUNKTLJUS, pbr: true },   // fas 7a: fysikbaserat, AO, himmelsljus
};
const KVAL_NAMN = { auto: "Auto", low: "Låg", medium: "Medel", high: "Hög", ultra: "Ultra" };

let _modell = null;     // delad, hämtas en gång per sida
function hamta(url) {
  if (_modell) return _modell;
  _modell = new Promise((ok, fel) => {
    // file:// (lokal testsida) går inte med fetch, så där används XHR
    if (location.protocol === "file:") {
      const x = new XMLHttpRequest();
      x.open("GET", url); x.responseType = "text";
      x.onload = () => { try { ok(JSON.parse(x.responseText)); } catch (e) { fel(e); } };
      x.onerror = () => fel(new Error("xhr"));
      x.send();
    } else {
      fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(ok, fel);
    }
  }).catch((e) => { _modell = null; throw e; });
  return _modell;
}

function bestamKvalitet(q) {
  if (!q || q === "auto") { try { const v = localStorage.getItem(LS_KVAL); if (v && v in NIVA) q = v; } catch (e) {} }   // YAML går före webbläsarens val
  if (q === "low" || q === "high" || q === "ultra") return q;
  if (q === "medium" || q === "medel") return "medium";
  const ua = navigator.userAgent || "";
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const telefon = /iPhone|iPod|Android.*Mobile|Mobile.*Android/.test(ua);
  const pek = navigator.maxTouchPoints > 1 || (matchMedia && matchMedia("(pointer:coarse)").matches);
  if (telefon) return "low";
  if (ipad || (pek && Math.min(screen.width, screen.height) < 1100)) return "medium";
  if ((navigator.hardwareConcurrency || 8) <= 4) return "medium";
  // dator med ≥ 8 kärnor och eget grafikkort: Ultra (Vision: PC:n kör allt). Inbyggd grafik (Iris Xe gav 7 bilder/s i Ultra, 29 i Hög): Hög
  return (navigator.hardwareConcurrency || 8) >= 8 && !pek && !inbyggdGrafik() ? "ultra" : "high";
}

// Är grafiken inbyggd i processorn? Läses en gång ur WebGL (okänt = inte inbyggd, då får bildtaktsvakten i _ram avgöra).
let _gpuInbyggd;
function inbyggdGrafik() {
  if (_gpuInbyggd !== undefined) return _gpuInbyggd;
  _gpuInbyggd = false;
  try {
    const gl = document.createElement("canvas").getContext("webgl"), x = gl && gl.getExtension("WEBGL_debug_renderer_info");
    const namn = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : "";
    _gpuInbyggd = /Intel|UHD|Iris|Radeon\(TM\) Graphics|Radeon Graphics|Vega \d+ Graphics|SwiftShader|llvmpipe|Basic Render|Mali|Adreno|PowerVR|Apple GPU|Apple M\d(?! (Pro|Max|Ultra))/i.test(namn) && !/Arc|NVIDIA|GeForce|Radeon RX|Radeon Pro/i.test(namn);
    const l = gl && gl.getExtension("WEBGL_lose_context"); if (l) l.loseContext();
  } catch (e) {}
  return _gpuInbyggd;
}
const AUTO_STEG = { ultra: "high", high: "medium" };   // bildtaktsvakten går ned ett steg i taget, aldrig under Medel
const AUTO_MIN_FPS = 30;
const NIVA_ORDNING = ["low", "medium", "high", "ultra"];

const klamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mjuk = (a, b, x) => { const t = klamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerpF = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
const NATT_SNO = new THREE.Color(0x34406a), FROST = new THREE.Color(0xd3dde8);   // FROST: rimfrost, N14 fn/vaderlager.js   // snö i månljus
// Årstid (PLAN-3D fas 3c): typdag per årstid (Luleå: våren kommer i maj, hösten färgar i september)
const ARSTID = { var: { m: 5, d: 15, namn: "vår" }, sommar: { m: 6, d: 21, namn: "sommar" }, host: { m: 9, d: 15, namn: "höst" }, vinter: { m: 12, d: 21, namn: "vinter" } };
// gräsets färg per månad (sRGB, jämförs med modellens gräs #7fbf6e) och lövträdens (null = modellens gröna)
const GRAS_MANAD = [0x9a9a72, 0x9a9a72, 0x9a9a72, 0xa3a070, 0xa3cf74, 0x86c86a, 0x7fbf6e, 0x86bb66, 0x9cb562, 0xb8b06e, 0xa8a578, 0x9a9a72];
const LOV_MANAD = [0x84705e, 0x84705e, 0x84705e, 0x84705e, 0xa8d483, null, null, null, 0xd9a23c, 0xb0703a, 0x84705e, 0x84705e];   // vinter: kala grenar (gråbrunt)
function arstidTon(ur, mal) {   // modellens färg flyttad i nyans, mättnad och ljushet lika mycket som gräset flyttats från #7fbf6e
  const b = {}, t = {}, u = {};
  new THREE.Color(0x7fbf6e).getHSL(b, THREE.SRGBColorSpace); new THREE.Color(mal).getHSL(t, THREE.SRGBColorSpace); ur.getHSL(u, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(((u.h + t.h - b.h) % 1 + 1) % 1, Math.min(1, u.s * t.s / b.s), Math.min(0.95, Math.max(0.05, u.l + (t.l - b.l) * 0.6)), THREE.SRGBColorSpace);
}
const minskadRorelse = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// triangellistor (index) -> platta arrayer med en normal per triangel (platt skuggning)
function platt(d) {
  const p = d.p, ix = d.i, n = ix.length;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => { const j = ix[t + k] * 3; return [p[j] / 100, p[j + 1] / 100, p[j + 2] / 100]; });
    const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2];
    const wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-9) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
    for (let k = 0; k < 3; k++) {
      const o = (t + k) * 3;
      pos[o] = v[k][0]; pos[o + 1] = v[k][1]; pos[o + 2] = v[k][2];
      nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
    }
  }
  return { pos, nor };
}

function geometri(lista) {
  let n = 0;
  for (const a of lista) n += a.pos.length;
  const pos = new Float32Array(n), nor = new Float32Array(n);
  let o = 0;
  for (const a of lista) { pos.set(a.pos, o); nor.set(a.nor, o); o += a.pos.length; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// Lampornas riktiga färg – samma regler som hus/ljusfarg.py (skärmsläckaren): rgb_color, annars kelvin,
// annars varmvit 2700 K; bara 'on' räknas. Ljusstyrkeviktad blandning; rumsglöd dämpas 50 % mot varmvitt
// med luminanstak. Avrundat (steg 16 / 0,2) så att små ändringar inte ger omritning.
const VARM = [255, 167, 87], FONSTERVARM = [255, 210, 122], LUMTAK = 215;
const avr = (v) => Math.min(255, Math.round(v / 16) * 16);
function kelvinRgb(k) {
  const h = k / 100, k255 = (v) => Math.max(0, Math.min(255, v));
  return [255, k255(99.47 * Math.log(h) - 161.12), h > 20 ? k255(138.52 * Math.log(h - 10) - 305.04) : 0];
}
// LJ-GV: Govees vitscen "Illumination" är starkt varmvitt, men HA får ingen effekt utan bara en blek cyan färg. Lampor som har scenen
// i sin effektlista och står på just den färgen ritas så som de faktiskt lyser.
function vitscen(a) {
  const [r, g, b] = a.rgb_color || [];
  return a.color_mode === "rgb" && r >= 205 && r <= 225 && g >= 244 && b >= 225 && b <= 248 && (a.effect_list || []).includes("Illumination");
}
function lampFarg(states, ents, std = VARM) {
  let r = 0, g = 0, b = 0, w = 0, m = 0;
  for (const e of ents) {
    const x = states && states[e];
    if (!x || x.state !== "on") continue;
    const a = x.attributes || {};
    const vit = vitscen(a);
    const c = vit ? kelvinRgb(3000) : a.rgb_color || (a.color_temp_kelvin ? kelvinRgb(a.color_temp_kelvin) : std);
    const br = !vit && a.brightness != null ? klamp(a.brightness / 255, 0.004, 1) : 1;   // utan värde (bara på/av) = full; 0 när den är tänd = svagast
    r += br * c[0]; g += br * c[1]; b += br * c[2]; w += br; m = Math.max(m, br);
  }
  return w ? { c: [r / w, g / w, b / w], br: Math.max(0.05, Math.round(Math.sqrt(m) * 20) / 20) } : null;   // br upplevd styrka (roten): 1 % ≈ 0,1, 50 % ≈ 0,7
}
// golvet i ett tänt rum (U2): lampornas egen färg. Bara vitt ljus dras mot varmgult, annars syns det inte mot ett ljust golv.
function golvTon(f) {
  if (!f) return tillHex(FONSTERVARM);
  const mx = Math.max(...f.c, 1), bl = 0.6 * (1 - (mx - Math.min(...f.c)) / mx);
  return tillHex(f.c.map((v, i) => (v * 255 / mx) * (1 - bl) + VARM[i] * bl));
}
const tillHex = (c) => (avr(c[0]) << 16) | (avr(c[1]) << 8) | avr(c[2]);
function glodFarg(f) {   // fönster och punktljus i ett rum
  if (!f) return tillHex(FONSTERVARM);
  const c = f.c.map((v, i) => (v + FONSTERVARM[i]) / 2);
  const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = Math.min(LUMTAK / l, 1);
  return tillHex(c.map((v) => v * k));
}

function glodTextur(r, g, b) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.4, `rgba(${r},${g},${b},0.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


class SgHus3d extends HTMLElement {
  setConfig(c) {
    this._config = Object.assign({ quality: "auto", start: "utomhus", aspect: "16/10", chips: true }, c || {});
    if (this._config.datakalla === "demo" && !this._kallaObj && !this._demoLaddar) this._demoLaddar = this._demoStart();
    if (this._config.datakalla === "mqtt" && !this._kallaObj && !this._demoLaddar) this._demoLaddar = this._mqttStart();   // F2a
    if (this.shadowRoot) {
      this.shadowRoot.querySelector(".ram").style.aspectRatio = this._config.aspect;
      this.shadowRoot.querySelector(".chips").hidden = this._config.chips === false;
    }
  }
  // ---------- datakälla (PLAN-3D fas 0.5) ----------
  // Utan konfig: HA ger `hass` som vanligt (HA-källan). `datakalla: demo` (+ ev. `demo: {gast, hafel}`): kortet laddar demo-källan
  // själv och körs helt utan HA. sattKalla(k) används av test- och fristående sidan som skapar källan själva.
  sattKalla(k) {
    if (this._kallaAv) this._kallaAv();
    this._kallaObj = k;
    this._kallaAv = k && k.lyssna ? k.lyssna((h) => { this.hass = h; }) : null;
    if (k && k.hass) this.hass = k.hass;
  }
  _demohus() {   // HX-2a demo.hus: namn i demohus/
    const c = this._config, h = c.datakalla == "demo" && c.demo && c.demo.hus;
    return h && /^[a-z0-9-]{1,40}$/.test(h) ? h : null;
  }
  async _demoStart() {
    try {
      const { demoKalla } = await import(DEMO_MODUL);
      const o = this._config.demo || {}, dh = this._demohus();
      const plan = dh ? await hamta(MODELL_URL.replace("/hus.json", `/demohus/${dh}.json`)) : null;
      this.sattKalla(await demoKalla({ gast: !!o.gast, hafel: !!o.hafel, plan, planNamn: dh, sprak: o.sprak || lang() }));   // HX-3b: demohuset på HA:s språk
    } catch (e) { console.error("sg-hus-3d: demo-källan", e); this._demoLaddar = null; this._med && this._meddelande("Kunde inte starta demo-källan. Ladda om sidan."); }
  }
  // F2a: MQTT-källan (datakalla/mqtt.js) – konfig mqtt: { url, anvandare?, losen?, bas?, hus? }. Lösenordet ligger bara i konfigen/minnet (F-S3).
  async _mqttStart() {
    try {
      const { mqttKalla } = await import(MQTT_MODUL);
      this.sattKalla(mqttKalla(Object.assign({ skarm: () => this.skarmNamn() }, this._config.mqtt || {})));
    } catch (e) { console.error("sg-hus-3d: MQTT-källan", e); this._demoLaddar = null; this._med && this._meddelande("Kunde inte starta MQTT-källan. Ladda om sidan."); }
  }
  async _kalla() {
    const L = this._kallaObj && !(this._config && this._config.lagring === "lokal") ? null : await (kallaLibP ||= import(KALLA_MODUL));
    if (this._kallaObj) { if (L && !this._kallaObj.lagring) this._kallaObj = L.medLagring(this._kallaObj, L.lokalLagring("sg-hus", () => this.skarmNamn())); return this._kallaObj; }
    const K = (this._haK ||= L.haKalla(() => this._hassLive || this._hass));   // lagringen går alltid mot riktiga HA, även under tidsresan
    return this._config && this._config.lagring === "lokal" ? (this._haKL ||= L.medLagring(K, L.lokalLagring("sg-hus", () => this.skarmNamn()))) : K;   // F1: konfig lagring: lokal
  }
  _kallaradVisa(l) {
    if (this._kallarad) return this._kallarad.uppdatera(l);
    this._kallaradSenast = l;
    if (!this._kallaradP) this._kallaradP = import(KALLARAD_MODUL).then((m) => { this._kallarad = new m.Kallarad(this); this._kallarad.uppdatera(this._kallaradSenast); })
      .catch((e) => { console.error("sg-hus-3d: källans rad", e); this._kallaradP = null; });
  }
  async _lasa(nyckel) { return (await this._kalla()).lasa(nyckel); }
  // all sparning: läs om → ändra → skriv (krockvakten i datakalla.js)
  async _andra(nyckel, andra, form) { const K = await this._kalla(); return (await (kallaLibP ||= import(KALLA_MODUL))).lasOchSkriv(K, nyckel, andra, form, { skarm: this.skarmNamn() }); }
  // F1: skärmen i återställningspunkterna – "Platta", "Dator" … (namnet om admin gett skärmen ett)
  skarmNamn() { const F = this._fn, S = F && F.skarm; if (!S) return "okänd skärm"; const x = ((F.data && F.data.skarmar) || {})[S.id] || {}; return String(x.namn || ({ telefon: "Telefon", platta: "Platta", dator: "Dator" })[S.typ] || "Skärm"); }
  async _skriva(nyckel, varde) { return (await this._kalla()).skriva(nyckel, varde); }

  // reducerad rörelse (eller config animera: false, för testsidan) = alla animationer hoppas över
  // klockan som lagren räknar med: vald tid under Tidsresa, annars nu
  _nu() { return this._tidT != null ? this._tidT : Date.now(); }
  _nyCanvas() { const ny = this._canvas.cloneNode(false); this._canvas.replaceWith(ny); this._canvas = ny; }   // ny canvas = ny kontext (fanns i fem kopior)
  _stral(e) {   // N13-7c: strålen från kameran genom pekarens punkt (fanns i fem kopior)
    const r = this._canvas.getBoundingClientRect();
    this._ray = this._ray || new THREE.Raycaster();
    this._ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this._cam);
  }
  // ritar om med vyn för vald tid (eller nu, när _tidFilter tagits bort)
  _tidOmrita() { if (this._hassLive) this.hass = this._hassLive; }
  _utanRorelse() { return this._config.animera === false || minskadRorelse(); }
  // samma tillståndsord som Visa:-lagret (fn/robotar.js använder den här, en källa)
  _robotTillstand(st) { return entTillstand("robot", st, { vinter: utanforKlippsasong(this._config.klippsasong, this._arstidDatum()) }); }
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, rows: 6, min_columns: 6, min_rows: 4 }; }
  static getStubConfig() { return { quality: "auto", chips: true, animera: true }; }
  static async getConfigForm() { return (await import("./fn/redigerare.js")).hus3dForm(); }   // GUI-1h

  set hass(h) {
    // med en egen källa (demo) räknas bara källans vy – HA:s hass (om kortet ändå ligger i HA) ignoreras
    if (this._kallaObj ? h !== this._kallaObj.hass : this._config && (this._config.datakalla === "demo" && !(h && h.demo) || this._config.datakalla === "mqtt")) return;
    this._hassLive = h;
    { const lg = lang(h); if (this.getAttribute("lang") !== lg) this.setAttribute("lang", lg); }   // HX-3e: skärmläsaren läser kortet på HA:s språk
    if (!this._enF && this.shadowRoot) { this._enF = 1; foljSprak(h, this.shadowRoot).then((ok) => { if (ok && this._hassLive) { this._sig = null; this.hass = this._hassLive; } }); }   // HX-3b (+HX-3a-F2: vilan/Behöver dig ritas om)
    if (this._tidFilter) h = this._tidFilter(h);   // Tidsresa (fn/tid.js, PLAN-3D fas 2): en hass-formad vy av läget vid vald tid – alla lager följer med
    if (this._styr && !(h && h.tidsresa != null)) h = this._styr.over(h);   // U5: väntade lägen syns direkt
    if (this._prova) h = this._prova.over(h);   // N15-25b: Prova i Inred (fn/provaljus.js), bara i 3D
    this._hass = h;
    sattTema(this, h, this._config);   // U4: följer HA:s ljusa/mörka läge (YAML tema:)
    sattDesign(this, this._config);   // PR-2: designflaggan (design: 2 / ?sg_design=2)
    if (this._kort) this._kort.classList.toggle("demo", !!(h && h.demo));
    if (h && h.kallaLage || this._kallarad) this._kallaradVisa(h && h.kallaLage);   // F2a: källans läge (fn/kallarad.js)
    const lf = this.shadowRoot && this.shadowRoot.querySelector(".lpf");
    if (lf) lf.hidden = !(this._fnLpf && this.arAdmin());
    if (this._larm) this._larm.uppdatera();   // före modellen och funktionerna (fn/vila.js läser listan): larmet syns även om 3D inte laddar
    if (this._fn) { if (!this._fnHamtad) { this._fnHamtad = true; this._fn.hamta(); } this._fn.uppdatera(h); }
    if (this._scen && !this._lampLast) this._lampLas();
    if (!this._verAv && this.isConnected && this.shadowRoot) {
      const p = this._verAv = import(VERSION_MODUL).then((m) => (this._verAv === p ? m.vakter(this) : null)).catch((e) => { console.warn("sg-hus-3d: versionsvakten", e); return null; });
    }
    if (!this._modellData) return;
    this._entHass();
    if (this._styr) this._styr.efterHass();
    const sig = this._signatur();
    if (sig === this._sig) return;
    this._sig = sig;
    this._tillamp();
  }

  connectedCallback() {
    if (!this._config) this.setConfig({});
    if (!this._lankLyss) { this._lankLyss = () => this._flygFranLank(); }
    window.addEventListener("hashchange", this._lankLyss); window.addEventListener("location-changed", this._lankLyss);
    if (!this.shadowRoot) this._bygg();
    if (this._vilo?.ater?.()) return;   // SL-16 (fn/vilopark.js): scenen står kvar
    if (designPa(this) && vilaLage(this._config)) vilaTack(this);
    if (this._canvasSlut === this._canvas && this._canvas) { this._nyCanvas(); }   // samma kort sätts tillbaka: kontexten släpptes i _stopp
    this._start();
  }

  disconnectedCallback() {
    if (this._lankLyss) { window.removeEventListener("hashchange", this._lankLyss); window.removeEventListener("location-changed", this._lankLyss); }
    if (this._igang && this._scen && this._vilo?.parkera?.(() => this._riv())) return;   // SL-16
    this._riv();
  }

  _riv() {
    stangFragor(this.shadowRoot); if (this._inst) this._inst.stang(true); if (this._lage) this._lage.koppla();   // U6a: ingen fråga eller lägesbyte hänger kvar
    this._stopp(); this._vaxtSlutaFolja();
    if (this._verAv) this._verAv.then((av) => av && av()); this._verAv = null;
    if (this._doldaAv) this._doldaAv(); this._doldaAv = undefined; this._lasStang();   // fn/dolda.js: startas om vid nästa anslutning
  }

  // ---------- gränssnitt ----------
  _bygg() {
    const s = this.attachShadow({ mode: "open" });
    s.innerHTML = `<style>${STIL_VAR}${KORT_CSS}${STIL_DELAR}${ORDNING_CSS}${DESIGN2_CSS}${UI_CSS}${RORELSE_CSS}${VILO_CSS}</style>
    <div class="kort">
      <div class="ram" style="aspect-ratio:${this._config.aspect}">
        <canvas tabindex="0" role="img" aria-label="Huset i 3D. Laddar."></canvas>
        <div class="topp">
          <div class="rad" role="group" aria-label="Visning">
            <button type="button" class="io" data-sg="inne-ute" aria-label="Visar ute. Byt till inne">${IO_IKON}<span>Ute</span></button><button type="button" class="io v2d" data-sg="2d" aria-pressed="false" aria-label="Visa som ritning i 2D">2D</button>
          </div>
          <button type="button" class="vxk" data-sg="vaxter" aria-pressed="false" hidden>Växter</button>
          <button type="button" class="vxf" data-sg="flytta-vaxter" aria-pressed="false" hidden>Flytta växter</button>
          <button type="button" class="zbk" data-sg="zigbee" aria-pressed="false" hidden>Zigbee-enheter</button>
          <button type="button" class="zbf" data-sg="flytta-zigbee" aria-pressed="false" hidden>Flytta enheter</button>
          <button type="button" class="lpf" data-sg="flytta-lampor" aria-pressed="false" hidden>Flytta lampor</button>
          <button type="button" class="natk" data-sg="nat" aria-expanded="false" aria-controls="natval" hidden>Nät</button>
          <div class="natval" id="natval" role="group" aria-label="Visa nätet" hidden><button type="button" data-nat="wifi" data-sg="nat-wifi" aria-pressed="false">Wi-Fi-nät</button><button type="button" data-nat="zigbee" data-sg="nat-zigbee" aria-pressed="false" hidden>Zigbee-nät</button><button type="button" data-nat="tack" data-sg="nat-tackning" aria-pressed="false" hidden>Täckning</button><button type="button" data-nat="flytt" data-sg="nat-flytt" aria-pressed="false" hidden>Flytta noder</button></div>
        </div>
        <div class="hoger">
          <button type="button" class="sgk sg-bildknapp" data-sg="sok" aria-label="Sök" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 14h-.8l-.3-.3A6.5 6.5 0 1 0 14 15.5l.3.3v.8l5 5 1.5-1.5zm-6 0a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9"/></svg><span>Sök</span></button>
          <button type="button" class="lgk sg-bildknapp" data-sg="lager" aria-label="Lager" aria-expanded="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 10 5-10 5L2 7zm-7.6 8.2L12 14l7.6-3.8L22 11.5l-10 5-10-5zm0 4.5L12 18.5l7.6-3.8L22 16l-10 5-10-5z"/></svg><span>Lager</span></button>
          <button type="button" class="fnk sg-bildknapp" data-sg="installningar" aria-label="Inställningar" aria-expanded="false" title="Inställningar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63a.5.5 0 0 0 .12-.64l-2-3.46a.5.5 0 0 0-.61-.22l-2.49 1a7.3 7.3 0 0 0-1.69-.98l-.37-2.65A.5.5 0 0 0 14 2h-4a.5.5 0 0 0-.49.42l-.38 2.65c-.61.25-1.17.58-1.69.98l-2.49-1a.5.5 0 0 0-.61.22l-2 3.46a.5.5 0 0 0 .12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66a.5.5 0 0 0-.12.64l2 3.46a.5.5 0 0 0 .61.22l2.49-1.01c.52.4 1.08.73 1.69.98l.38 2.65c.04.24.25.42.49.42h4c.24 0 .45-.18.49-.42l.37-2.65a7 7 0 0 0 1.69-.98l2.49 1.01a.5.5 0 0 0 .61-.22l2-3.46a.5.5 0 0 0-.12-.64z"/></svg></button>
          <button type="button" class="hem sg-bildknapp" data-sg="aterstall" aria-label="Återställ vy" title="Återställ vy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z"/></svg><span>Återställ vy</span></button>
        </div>
        <button type="button" class="tbk" data-sg="tillbaka" hidden aria-label="Tillbaka till vyn före inflygningen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20z"/></svg>Tillbaka</button>
        <section class="panel" hidden aria-label="Rum"></section>
        <div class="angra" hidden><span class="angratxt"></span><button type="button" class="ang" aria-keyshortcuts="Control+Z">Ångra</button><button type="button" class="gom" aria-keyshortcuts="Control+Y" hidden>Gör om</button></div>
        <p class="dolt nav-sr" aria-live="polite"></p>
        <div class="med" role="status" aria-live="polite"><span>Laddar huset…</span><button type="button" class="med-x" aria-label="Stäng meddelandet">${ikon("x")}</button></div>
      </div>
      <nav class="chips" aria-label="Rum" ${this._config.chips === false ? "hidden" : ""}></nav>
      <section class="oversikt" hidden aria-label="Överblick"></section>
      <div class="chips lager" hidden role="group" aria-label="Visa på kartan (flera kan väljas)"><span class="lbl" aria-hidden="true">Visa:</span></div>
      <details class="entlista" hidden><summary>Lista</summary><ul></ul></details>
      <nav class="chips platser" hidden aria-label="Flyg till en plats utomhus"></nav>
      <div class="verktyg"><button type="button" class="export" data-sg="glb" hidden>Ladda ner 3D-modellen (.glb)</button><button type="button" class="verkt tvexp" data-sg="tvilling-ut" hidden>Ladda ner tvillingfilen (.json)</button><button type="button" class="verkt tvimp" data-sg="tvilling-in" hidden>Läs in tvillingfil…</button><button type="button" class="verkt tvang" data-sg="aterstall" hidden>Ångra ändringar…</button></div>
      <p class="tips" hidden>Dra flyttar vyn. Högerdrag eller Ctrl-drag (på skärm: två fingrar) vrider och lutar. Nyp eller rulla zoomar mot pekaren. Dubbeltryck (dubbelklick) zoomar till det du pekar på – Tillbaka tar dig till vyn före. Tangentbord: pilar flyttar, Ctrl+pilar vrider, + och − zoomar, Backsteg = tillbaka.</p>
    </div>`;
    s.querySelector(".io").addEventListener("click", () => this.visa(this._visning === 1 ? "utomhus" : "inomhus"));
    s.querySelector(".v2d").addEventListener("click", () => this._lat && this._lat("ritning2d", "ritning2d"));   // VY2D-1   // U6b: ett växlande chip
    {   // panelen börjar under knappraden även när den bryts på flera rader (Zigbee, Nät …)
      const topp = s.querySelector(".topp"), ram = s.querySelector(".ram");
      if (self.ResizeObserver) { const hg = s.querySelector(".hoger"), ro = new ResizeObserver(() => { ram.style.setProperty("--topph", topp.offsetTop + topp.offsetHeight + "px"); ram.style.setProperty("--hb", hg.offsetWidth + 28 + "px"); }); ro.observe(topp), ro.observe(hg) }   // HX-3b-F3: ej under .hoger
    }
    s.querySelector(".hem").addEventListener("click", () => { this._tillbakaRensa(); this._aterstallVy(); });
    s.querySelector(".tbk").addEventListener("click", () => this._tillbaka());
    this._lasInit(s); this._flerInit(s);   // lås, Delete, krock (fn/las.js)
    this._urspInit(s);   // tillbaka till automatiskt läge (fn/ursprung.js)
    this._slingInit(s); this._valjInit(s);   // välj, avmarkera, vrid och snäpp (fn/valj.js)
    this._finInit(s);   // steglängd och mått till väggarna (fn/finjustera.js)
    this._redInit(s);   // Ångra och Gör om: knappar och tangenter (fn/redigera.js)
    s.querySelector(".fnk").addEventListener("click", () => (this._inst.oppen ? this._inst.stang() : this._inst.oppna()));
    s.querySelector(".export").addEventListener("click", () => this._exportera());
    s.querySelector(".tvexp").addEventListener("click", (e) => this._tvilling("exportera", e.currentTarget));
    s.querySelector(".tvimp").addEventListener("click", (e) => this._tvilling("importera", e.currentTarget));
    s.querySelector(".tvang").addEventListener("click", (e) => this._tvilling("aterstall", e.currentTarget));   // F1
    s.querySelector(".vxk").addEventListener("click", () => this._vaxter(!this._vaxtPa));
    s.querySelector(".vxf").addEventListener("click", () => this._vaxtFlyttLage(!this._vaxtFlytt));
    s.querySelector(".zbk").addEventListener("click", () => this._zigbee(!this._zbPa));
    s.querySelector(".zbf").addEventListener("click", () => this._zbFlyttLage(!this._zbFlytt));
    s.querySelector(".lpf").addEventListener("click", () => this._lampFlyttLage(!this._lampFlytt));
    flyttlageInit(this, s);
    this._kort = s.querySelector(".kort");
    this._canvas = s.querySelector("canvas");
    this._ram_el = s.querySelector(".ram");
    this._med = s.querySelector(".med");
    this._med.querySelector(".med-x").addEventListener("click", () => { this._med.hidden = true; this._canvas.focus({ preventScroll: true }); });   // PR-3 (PRODUKT-15): rutan över bilden går att stänga (flaggan)
    this._panel = s.querySelector(".panel"); panelHuvud(this);
    this._lage = new Lage(this); registreraKortet(this._lage, this);   // U6a (fn/lage.js)
    this._larm = new Larm(this); this._larm.montera(s);
    this._styr = new Styr(this); this._styr.montera(s);   // U5 (fn/styr.js)
    this._meny = new Snabbmeny(this); this._meny.montera(s);
    this._ark = new Panel(this); this._ark.montera();   // U6a (fn/panel.js)
    this._inst = new Installningar(this, { lsKval: LS_KVAL, kvalNamn: KVAL_NAMN }); this._inst.montera(s);   // U6e (fn/installningar.js)
    monteraProfilvy(this, s);   // U6f
    this._chipsEl = s.querySelector(".chips:not(.platser):not(.lager)");
    this._lagesrad = new Lagesrad(this); this._lagesrad.montera(s); monteraSegment(this._lagesrad.lr);
    this._styrPanel = new StyrPanel(this); this._styrPanel.montera(s);   // PR-3: före rumsraden   // U6b (fn/lagesrad.js): lägesraden, rumsraden, rummets ark
    this._vanliga = new Vanliga(this); this._vanliga.montera(s);   // efter lägesraden: raden står mellan rummen och arket
    this._planera = new PlaneraArk(this); this._planera.montera(s);   // U6c (fn/planeraark.js)
    this._koll = new KollArk(this); this._koll.montera(s); this._utforska = new UtforskaArk(this); this._utforska.montera(s);   // U6d (fn/lageark.js)
    this._lagesArk = { planera: this._planera, koll: this._koll, utforska: this._utforska };
    this._lagerChips = new LagerChips(this); this._lagerChips.montera(s);
    this._sokPanel = new SokPanel(this); this._sokPanel.montera(s);   // NAV N3
    this._lagerPanel = new LagerPanel(this); this._lagerPanel.montera(s);
    this._laptop = new Laptop(this); this._laptop.montera(s);
    this._entChipsBygg();
    const pl = s.querySelector(".platser");
    for (const [namn, x, z, d] of PLATSER) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.textContent = namn;
      b.addEventListener("click", () => this._flygTill(x, z, d));
      pl.appendChild(b);
    }
    this._panel.addEventListener("click", (e) => this._panelKlick(e));
    this._panel.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.id === "nnamn") { e.preventDefault(); this._namnSpara(e.target.value); } });
    this._panel.addEventListener("change", (e) => { if (e.target.dataset.act === "ekopp" && this._entVald) this._entKoppla(this._entVald, e.target.value || null); });
    this._panel.addEventListener("pointerdown", (e) => this._langtryckStart(e));
    for (const ev of ["pointerup", "pointercancel", "pointerleave", "pointermove"]) this._panel.addEventListener(ev, () => this._langtryckStopp());
    s.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (this._fnOppen) return;   // panelen Inställningar tar Esc själv (fn/panel.js)
      if (this._entValjer) { const id = this._entValjer; this._entValjer = null; this._meddelande(""); this._visaEnt(id, "Avbrutet."); return; }
      if (this._vald || (this._robotLager && this._robotLager.vald)) this._stangPanel(true);
    });
  }

  _meddelande(t) {
    this._med.hidden = !t;
    if (t && this._fnOppen) this._inst.status(t);   // syns även i panelen
    this._med.firstElementChild.textContent = this._medT = t || "";   // HX-3b: _medT = texten som visades (kan översättas i DOM)   // töm live-regionen så att skärmläsare inte hittar "Laddar huset…" efter start (GENOMGANG #10)
  }
  // synliga fel (GENOMGANG #10): i stället för tysta catch. Alltid i konsolen; admin ser en diskret rad sist i översikten.
  _fel(vad, e) {
    console.warn("sg-hus-3d: " + vad, e);
    const l = this._felLogg = this._felLogg || [];
    l.unshift({ vad, txt: (e && (e.message || e.code)) || String(e || ""), t: new Date() }); l.length = Math.min(l.length, 20);
    if (!this.arAdmin() || !this.shadowRoot || !this.shadowRoot.querySelector(".oversikt")) return;
    const r = this._ovRad("fel"); r.classList.add("varn");
    if (!r.firstChild) {
      r.innerHTML = '<span class="ovt" role="status"></span><button type="button" data-act="felbort">Dölj</button><details class="ovlista"><summary>Visa vad</summary><ul></ul></details>';
      r.addEventListener("click", (x) => { if (x.target.closest("[data-act=felbort]")) { this._felLogg = []; this._ovTaBort("fel"); } });
    }
    const kl = (d) => d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
    r.querySelector(".ovt").innerHTML = `<b>${l.length === 1 ? "En sak" : l.length + " saker"} gick inte att läsa in</b> <span class="ovs">· senast ${esc(l[0].vad)} ${kl(l[0].t)} (syns bara för admin)</span>`;
    r.querySelector("ul").innerHTML = l.map((f) => `<li class="ovs">${kl(f.t)} · ${esc(f.vad)}: ${esc(f.txt)}</li>`).join("");
  }

  // ---------- livscykel ----------
  async _start() {
    if (this._igang) return;
    this._igang = true;
    const id = this._startId = (this._startId || 0) + 1;   // ett nytt _stopp/_start under en await gör den här starten ogiltig
    const lat = this._lat = (f, a) => import(new URL(`./fn/${f}.js` + new URL(import.meta.url).search, import.meta.url).href).then((m) => m[a](this), (e) => console.error("sg-hus-3d:", f, e));   // lat-laddat, bara med inställningen
    this._visning = this._visning || (this._config.start === "inomhus" ? 1 : 0);
    this._e = this._visning;
    try { sattDesign(this, this._config); this._ror6 = designPa(this) ? new Rorelse(this) : null; if (this._ror6) this._ror6.skelett(); } catch (e) { console.error("sg-hus-3d: rörelse", e); this._ror6 = null; }   // PR-6: skelettet före hämtningen      // 0 = utomhus (tak på), 1 = inomhus (tak lyft)
    try {
      this._data = await this._modellVal(this._demohus() ? null : await hamta(MODELL_URL).then(modellensSlingor, (e) => { if (e.message != 404) throw e; this._utanHus = 1; return null; }));   // beta: ny installation utan hus.json
      if (!this._data) throw 0;
      if (this._arLgh() && !this._lghStartat) { this._lghStartat = true; this._visning = this._e = 1; }   // LG-3: lägenheten startar alltid med sänkta väggar (Ute/Inne betyder inget utan tak och tomt)
    } catch (e) {
      this._igang = false;
      this._meddelande("Kunde inte ladda husmodellen. Ladda om sidan.");
      return;
    }
    if (id !== this._startId) return;
    if (!this.isConnected) { this._igang = false; return; }
    try {
      this._initGL();
      if (this._niva.pbr) {
        let mod = null;
        try { mod = await import(REAL_MODUL); } catch (e) { console.error("sg-hus-3d: ultra", e); }
        if (id !== this._startId) return;
        try { if (!mod) throw new Error("realism.js saknas"); this._real = mod.skapa(this); this._real.renderare(); }
        catch (e) { console.error("sg-hus-3d: ultra", e); this._real = null; this._q = "high"; this._niva = NIVA.high; this.setAttribute("data-kvalitet", "high"); }
      }
      if (!this.isConnected) { this._igang = false; if (this._renderer) { this._renderer.dispose(); this._renderer = null; } return; }
    } catch (e) {
      console.error("sg-hus-3d:", e);
      this._igang = false;
      this._meddelande("Kunde inte starta 3D-grafiken i den här webbläsaren.");
      return;
    }
    try { this._byggScen(this._data); }
    catch (e) { if (!this._real) throw e; console.error("sg-hus-3d: ultra", e); this._ultraFel(); return; }
    try { this._scen5 = designPa(this) ? new Scen(this) : null; if (this._scen5) this._scen5.bygg(this._data); } catch (e) { console.error("sg-hus-3d: scen", e); this._scen5 = null; }   // PR-5: fel här får aldrig stoppa kortet
    this._byggChips();
    this._modellData = this._data;
    this._meddelande(this._utanHus && this.arAdmin() && !planAnvands(this._plan) ? "Inget eget hus än – detta är ett exempelhus. Rita ditt: Planera → Rita huset." : "");   // beta
    this._sig = null;
    if (this._hass) { this._sig = this._signatur(); }
    this._forsta = true;
    this._tillamp();
    this._forsta = false;
    this._sattVisning(this._e, false);
    this._lyssna();
    this._vaxtLyssna();
    this._byggTvMusik();
    this._nyaKlar = true; this._nyaLampor(); if (this._hass && !this._lampLast) this._lampLas();   // vänta inte på nästa händelse: en flytt innan dess skrev över det sparade
    this._alltidStart();
    this._doldaStart(); this._lasStart();   // fn/dolda.js, fn/las.js
    this._sasongTillamp(); this._arstidFarger();
    await this._fnStart();   // funktionerna (Växter, Zigbee, Visa: …) startas av sina moduler, bara de som är på
    if (!this._scen) return;
    this._storlek();
    this._ritaNu();
    this.dispatchEvent(new CustomEvent("sg-hus-klar"));
    if (this._ror6) this._ror6.vakna().catch((e) => console.error("sg-hus-3d: rörelse", e));   // PR-6 Uppvaknandet
    try { this._vilo = designPa(this) && vilaLage(this._config) ? new Vilokort(this) : null; if (this._vilo) this._vilo.start(); } catch (e) { console.error("sg-hus-3d: vilokortet", e); vilaTackBort(this); this._vilo = null; }   // PR-7: fel här får aldrig stoppa kortet
    if (this._config.panel === "vagg" || this._config.lage === "vagg" || /[?&]panel=vagg/.test(location.search)) lat("vaggpanel", "vagg");
    if (/[?&]fran=snabb/.test(location.search + location.hash)) lat("tillbaka", "tillbaka");   // SK-14
    this._flygFranLank();
  }
  // notis → plats (GENOMGANG #14): "#sg-hus?flyg=<entity>" (eller ?flyg= i adressen) flyger dit och markerar. Samma länk hanteras en gång.
  _flygFranLank() {
    if (!this._scen) return;
    const l = window.location, q = (l.hash.split("?")[1] || "") + "&" + l.search.slice(1);
    const sp = new URLSearchParams(q), id = sp.get("flyg"), rum = sp.get("rum"), nyckel = l.pathname + l.search + l.hash;
    if ((!id && !rum) || nyckel === this._flygLank) return;
    this._flygLank = nyckel;
    if (rum && this._gruppData(rum)) return this._valjGrupp(rum, true);   // SK-22: rumsklick i snabbkortet = rumsklick i 3D
    if (!id) return;
    const st = this._hass && this._hass.states[id], namn = (st && st.attributes.friendly_name) || id;
    const p = this._entPunkt(id);
    if (!p) { this._fel("länken ?flyg=", new Error(`${id} har ingen plats i huset`)); this._meddelande(`Hittar inte ${namn} i huset.`); setTimeout(() => this._meddelande(""), 3000); return; }
    const ok = this._fn && this._fn.aktiva.get("alltOk"), alla = !this._fn || this._fn.profil() === "alla";
    this._flygTillEnt(id);
    if (alla && ok && ok.lank) ok.lank(id);   // U7 p7: Koll öppnas med raden i fokus, om saken står där
  }
  // flyger till en enhet och ramar in platsen en stund. false = den har ingen plats i huset
  _flygTillEnt(id) {
    const p = this._entPunkt(id); if (!p) { this._meddelande(`${this._namn(id)} har ingen plats i 3D-huset.`); clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), 3500); return false; }
    if (this._visning !== 1 && this._entRum(id)) this._sattVisning(1, !this._utanRorelse());
    this._flygTill(p.x, p.z, 16);
    this._markera("vald", null, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.9, 0.9, 0.9)));
    clearTimeout(this._visaT); this._visaT = setTimeout(() => { if (this._scen) this._markera("vald", null); }, 8000);
    return true;
  }

  _stopp() {
    if (this._slingE) this._slingAv(); this._sparGlom([]); this._slingSluta();   // det som väntar sparas medan formerna finns kvar
    if (this._handDrag) this._handSlut(true); if (this._vaxtDrag) this._valjAvbryt(); if (this._flerAv) this._flerAv(); if (this._pekT) this._pekT.slut(true); this._pekStang();   // medan scenen finns: annars hänger lyssnarna kvar
    this._startId = (this._startId || 0) + 1;
    this._redRord = null; this._lampKlar = false; this._angraRensa(this._fmBygger && ((a) => a.id !== "prov"));   // Ångra överlever ombyggnaden efter att en möbel sparats: lägena är absoluta och tas i tur och ordning
    clearTimeout(this._entMedT);
    if (this._styr) this._styr.stopp();
    this._igang = false;
    if (this._fn) this._fn.stoppaAlla();
    clearInterval(this._fnTimer); this._fnHamtad = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
    clearTimeout(this._ltTimer);
    if (this._ro) this._ro.disconnect();
    if (this._io) this._io.disconnect();
    document.removeEventListener("visibilitychange", this._vis);
    if (this._controls) this._controls.dispose();
    if (this._scen) {
      this._scen.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      for (const m of this._allaMat || []) m.dispose();
      for (const t of this._texturer || []) t.dispose();
    }
    if (this._real) { this._real.stopp(); this._real = null; }
    if (this._composer) { this._composer.dispose(); this._composer = null; }
    if (this._renderer) { this._renderer.dispose(); this._renderer.forceContextLoss(); this._renderer = null; this._canvasSlut = this._canvas; }
    this._scen = null; this._controls = null; this._modellData = null; this._anim = null; this._kam = null;
    if (this._scen5) { this._scen5.stada(); this._scen5 = null; }
    if (this._vilo) { this._vilo.stada(); this._vilo = null; }
    if (this._ror6) { this._ror6.stada(); this._ror6 = null; }
    this._mark = null; this._morkMesh = null; this._foremalC = null; this._objB = null; this._hoverObj = null; this._entValjer = null;
    this._zbRes = null; this._zbGrupp = null; this._zbMesh = null; this._entGrupp = null; this._entMesh = null; this._entByggd = false;
  }

  _initGL() {
    let q = bestamKvalitet(this._config.quality), sparad = null;
    try { sparad = localStorage.getItem(LS_KVAL); } catch (e) {}
    this._qAuto = (!this._config.quality || this._config.quality === "auto") && !(sparad && sparad in NIVA);   // bara Auto får sänkas av vakten
    if (this._qAuto && this._autoTak && NIVA_ORDNING.indexOf(q) > NIVA_ORDNING.indexOf(this._autoTak)) q = this._autoTak;
    if (q === "ultra" && this._ingenUltra) q = "high";   // Ultra startade inte (shaderfel) – Hög resten av sidvisningen
    this._fpsVakt = this._qAuto && AUTO_STEG[q] ? { tid: 0, ramar: 0, drag: 0 } : null;
    this._q = q; this._niva = NIVA[q]; this.setAttribute("data-kvalitet", q);
    const r = new THREE.WebGLRenderer({ canvas: this._canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = this._niva.skuggor;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this._renderer = r;
    // iPad/Safari: rendermål och skuggkartor hålls ≤ 2048 px
    this._maxTex = Math.min(this._niva.tex, r.capabilities.maxTextureSize || 2048);
  }

  _lyssna() {
    const c = this._canvas;
    this._ro = new ResizeObserver(() => { this._storlek(); this._ritaNu(); });
    this._ro.observe(this._ram_el);
    this._synlig = true;
    this._io = new IntersectionObserver((es) => {
      this._synlig = es[es.length - 1].isIntersecting && !document.hidden;
      if (this._synlig) this._ritaNu();
    });
    this._io.observe(c);
    this._vis = () => { this._synlig = !document.hidden; if (this._synlig) this._ritaNu(); };
    document.addEventListener("visibilitychange", this._vis);
    // tryck (klick utan drag) och hover (bara mus, strypt)
    let ner = null;
    let hallT = 0; const slapp = () => { clearTimeout(hallT); ner = null; };   // U5: håll = snabbmenyn; rörelse, två fingrar eller avbrott räknas inte
    c.addEventListener("pointerdown", (e) => {
      slapp(); if (!e.isPrimary || e.button > 0) return;
      ner = { x: e.clientX, y: e.clientY, t: performance.now() };
      const ev = { clientX: e.clientX, clientY: e.clientY };
      hallT = setTimeout(() => { if (!ner) return; if (this._hall(ev)) ner = null; }, HALL_MS);
    });
    c.addEventListener("pointermove", (e) => { if (ner && e.isPrimary && Math.hypot(e.clientX - ner.x, e.clientY - ner.y) >= RORELSE_PX) slapp(); });
    c.addEventListener("pointercancel", slapp);
    c.addEventListener("pointerup", (e) => {
      clearTimeout(hallT); if (!ner) return;
      const rorde = Math.hypot(e.clientX - ner.x, e.clientY - ner.y), tid = performance.now() - ner.t;
      ner = null;
      if (rorde < RORELSE_PX && tid < 600) {
        const nu = performance.now(), f = this._sistaTryck;
        if (f && nu - f.t < 380 && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 28) { this._sistaTryck = null; if (!f.styrt) this._centreraPa(e); return; }   // U5: andra trycket på en lampa växlar inte tillbaka och centrerar inte
        this._sistaTryck = { x: e.clientX, y: e.clientY, t: nu };
        const tr = this._sistaTryck; tr.styrt = this._tryckPa(e) === true;
      }
    });
    c.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || e.buttons) return;
      if (this._vaxtFlytt || this._zbFlytt || this._lampFlytt || this._entFlytt) return;   // flyttläget sköter pekaren och konturen själv (nedan) – två som satte pekaren fick den att flimra
      const nu = performance.now();
      if (nu - (this._hoverT || 0) < 80) return;
      this._hoverT = nu;
      const vx = this._plockaVaxt(e) || this._plockaZb(e) || (this._natLager && this._natLager.plocka(e)) || (this._robotLager && this._robotLager.plocka(e)) || (this._kamLager && this._kamLager.plocka(e)) || this._plockaEnt(e);
      const tr = vx ? null : this._plocka(e);
      const g = vx ? null : this._grupp(tr);
      const kl = !vx && tr && this._klickbartForemal(tr.object.name) ? tr.object.name : null;
      let lamp = null;
      if (!vx && !kl) { const en = this._plockaEntitet(e); if (en && en.startsWith("light.")) lamp = en; }
      const hk = kl || (lamp ? "L:" + lamp : null);
      if (hk !== this._hoverObj) { this._hoverObj = hk; if (lamp) this._markeraLampa(lamp); else this._markera("hover", kl); }
      c.style.cursor = vx || g || kl || lamp || (tr && /^trad_\d+_/.test(tr.object.name)) ? "pointer" : "";
      if (g !== this._hover) { this._hover = g; this._golvFarg(); this._ritaNu(); }
    });
    c.addEventListener("pointerleave", () => { if (this._flyttHov) this._flyttHover(); if (this._hoverObj) { this._hoverObj = null; this._markera("hover", null); } if (this._hover) { this._hover = null; c.style.cursor = ""; this._golvFarg(); this._ritaNu(); } });
  }

  // ---------- scen ----------
  _byggScen(d) {
    const scen = new THREE.Scene();
    this._scen = scen;
    this._allaMat = []; this._texturer = [];
    this._rum = d.rum.map((r) => Object.assign({}, r));
    const bas = {};
    const mat = (namn, klon) => {
      const m = d.material[namn] || { c: "#999999" };
      if (!klon && bas[namn]) return bas[namn];
      const o = m.o != null ? m.o : 1;
      const eg = { color: m.c, side: THREE.DoubleSide, transparent: o < 1, opacity: o, depthWrite: o >= 1 };
      const x = this._real ? this._real.material(namn, eg) : new THREE.MeshLambertMaterial(eg);
      x.userData.basFarg = new THREE.Color(m.c); x.userData.namn = namn; x.userData.basTrans = o < 1; x.userData.basOp = o;
      this._allaMat.push(x);
      if (!klon) bas[namn] = x;
      return x;
    };
    const skugga = this._niva.skuggor;
    const grp = { hus: new THREE.Group(), tak: new THREE.Group(), vagg: new THREE.Group(), bilU: new THREE.Group(), bilG: new THREE.Group() };
    scen.add(grp.hus, grp.tak, grp.vagg, grp.bilU, grp.bilG);
    this._tak = grp.tak; this._vagg = grp.vagg; this._bilU = grp.bilU; this._bilG = grp.bilG;
    const iTak = new Set(d.grupper.tak), iVagg = new Set(d.grupper.vagg);
    const golvAv = {}, fonsterAv = {};
    for (const r of this._rum) { golvAv[r.golv] = r; for (const f of r.fonster) fonsterAv[f] = r; }
    this._rumGrupp = {};                       // rum-id -> grupp
    for (const g of d.rumgrupper) for (const id of g.rum) this._rumGrupp[id] = g;
    const lampAv = d.krokar.lampobjekt;
    const snoMal = d.sno;
    const oppNamn = new Set();
    for (const o of d.oppningar) for (const n of o.objekt) oppNamn.add(n);
    const portNamn = new Set(Object.values(d.entiteter.garageport));
    this._golv = []; this._fonster = []; this._lampor = []; this._sno = []; this._takMat = [];
    this._meshPerNamn = {}; this._pickMal = []; this._lampM = null; this._lampLast = false; this._lampVald = null; this._glodL = null;
    const hink = {};     // sammanslagna nät per grupp + material
    this._armMesh = [];
    const lagg = (mesh, g, kasta, ta) => { mesh.castShadow = kasta && skugga; mesh.receiveShadow = ta && skugga; g.add(mesh); this._pickMal.push(mesh); };

    const dekal = (n, m) => { if (!/^skylt_/.test(n)) return; const s = n === "skylt_svart" ? 2 : 1; m.polygonOffset = true; m.polygonOffsetFactor = -2 * s; m.polygonOffsetUnits = -4 * s; };   // sopkärlens skyltar och bokstäver (HM-33) ligger mm framför ytan: flimrade på avstånd (16-bitars djup); bokstaven vinner över skylten
    const PA_MARKEN = /^(mark_(?!tomt)|utekok_golv|stigplatta|navimow_station)/;   // ytor som ligger strax över gräset (uppfart, plattor, laddarens platta)
    const tvNamn = new Set((d.tv || []).flatMap((t) => t.obj));
    const medTrad = new Set((d.trad || []).flatMap((t) => t.med || []));   // objekt som följer ett kopplat träd (tallens strålkastare): eget nät   // TV-skärmarna får egen mesh (lyser när TV:n används)
    // #29a2: var varje möbel (hus.json "mobler") ligger i de sammanslagna näten, så att den kan gömmas medan den flyttas (_mobDolj)
    this._mobDel = {}; const mobAv = d.mobler ? (n) => { const g = mobelAv(d, n); return Object.prototype.hasOwnProperty.call(d.mobler, g) ? g : null; } : () => null;
    const zbFm = Object.fromEntries(Object.values(zigbee3d.ZB_FOREMAL).map((n) => [n, 1]));
    for (const o of d.objekt) {
      if (/^golv_.+_fog$/.test(o.n)) continue;   // HM-52: fogen finns i texturen
      const bil = o.n.startsWith("bilg_") ? grp.bilG : o.n.startsWith("bil_") ? grp.bilU : null;
      const g = bil || (iTak.has(o.n) ? grp.tak : iVagg.has(o.n) ? grp.vagg : grp.hus);
      const platt_ = /^(mark_|golv_|dack_|sockel|utekok_golv|stigplatta)/.test(o.n);
      const eget = platt_ || g === grp.tak || /^trad_\d+_/.test(o.n) || medTrad.has(o.n) || o.n in golvAv || o.n in fonsterAv || o.n in lampAv || o.n in snoMal
        || oppNamn.has(o.n) || portNamn.has(o.n) || tvNamn.has(o.n) || o.n === d.entiteter.las_objekt || (d.klickbara && o.n in d.klickbara) || o.fm || o.n in zbFm || GRANNE.test(o.n);   // GRANNE: följer Grannskapet. zbFm: UTM-3 sensorns föremål. o.fm: föremål tillagt i kortet (#27) – eget nät, kan döljas medan det ändras
      if (!eget && ARM_RE.test(o.n)) {
        const fam = armFamilj(o.n);
        for (const del of o.d) (hink["a|" + (g === grp.vagg ? "v|" : "h|") + fam + "|" + del.m] ||= { g, m: del.m, l: [], namn: fam }).l.push(platt(del));
        continue;
      }
      for (const del of o.d) {
        const arr = platt(del);
        if (!eget) {
          const k = (g === grp.vagg ? "v|" : bil ? (bil === grp.bilG ? "g|" : "u|") : "h|") + del.m, h = (hink[k] ||= { g, m: del.m, l: [], n: 0 });
          const mob = g === grp.hus && !bil ? mobAv(o.n) : null;
          if (mob) (h.r ||= []).push([mob, h.n, arr.pos.length]);
          h.l.push(arr); h.n += arr.pos.length;
          continue;
        }
        const m = mat(del.m, true);
        if (PA_MARKEN.test(o.n)) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; }   // ligger 1–5 cm över gräset: ingen flimmer
        dekal(del.m, m);
        if (del.po) { m.polygonOffset = true; m.polygonOffsetFactor = -del.po; m.polygonOffsetUnits = -2 * del.po; }   // mattor (fn/byggsats.js mattLager): den översta vinner alltid
        const mesh = new THREE.Mesh(geometri([arr]), m);
        mesh.name = o.n; if (o.s) mesh.geometry.userData.sidor = o.s;   // KOK-2: listens sträckor ur exporten
        (this._meshPerNamn[o.n] ||= []).push(mesh);
        const glas = m.transparent;
        lagg(mesh, g, !glas && !platt_, g !== grp.tak);   // taken tar inte emot skugga (annars skuggar plattans egen undersida)
        if (o.n in golvAv) this._golv.push({ m, rum: golvAv[o.n], grupp: this._rumGrupp[golvAv[o.n].id] || null });
        if (o.n in fonsterAv || /^(fonster_|altandorr_)/.test(o.n)) this._fonster.push({ m, rum: fonsterAv[o.n] || null });
        if (o.n in lampAv && !del.mork) this._lampor.push({ m, ent: lampAv[o.n] });
        if (o.n in snoMal) this._sno.push({ m, snow: new THREE.Color(snoMal[o.n]), gra: /^mark_u/.test(o.n) });
        if (o.n === d.entiteter.las_objekt) this._lasMat = m;
        if (g === grp.tak) this._takMat.push(m);
      }
    }
    for (const k in hink) {
      const h = hink[k];
      const mesh = new THREE.Mesh(geometri(h.l), mat(h.m, false));
      dekal(h.m, mesh.material);
      mesh.name = h.namn || "samling_" + k;
      if (h.namn) { (this._meshPerNamn[h.namn] ||= []).push(mesh); this._armMesh.push(mesh); }
      for (const [mob, s, len] of h.r || []) (this._mobDel[mob] ||= []).push({ mesh, s, len });
      lagg(mesh, h.g, !mat(h.m, false).transparent, true);
    }
    this._grannSyn();   // grannens bod m.m. (granne_*) bara med Grannskapet
    this._byggOppningar(d);
    this._byggUte(d);
    this._lat("golvtextur", "koppla");   // HM-52
    this._byggPolar(d, golvAv, fonsterAv);

    // ljus
    this._himmelCanvas = document.createElement("canvas");
    this._himmelCanvas.width = 4; this._himmelCanvas.height = 256;
    this._himmel = new THREE.CanvasTexture(this._himmelCanvas);
    this._himmel.colorSpace = THREE.SRGBColorSpace;
    this._texturer.push(this._himmel);
    scen.background = this._himmel;
    this._hemi = new THREE.HemisphereLight(0xdfeeff, 0xbfb59a, 1.0);
    scen.add(this._hemi);
    this._sol = new THREE.DirectionalLight(0xffffff, 1);
    this._sol.target.position.copy(MITT);
    scen.add(this._sol, this._sol.target);
    this._mane = new THREE.DirectionalLight(0xbfcfff, 0.3);
    this._mane.position.set(26, 42, -30);   // månen bakom huset (nordost) – huset blir en mörk siluett mot kameran
    scen.add(this._mane);
    if (this._niva.skuggor) {
      const s = this._sol.shadow, k = 28;
      s.mapSize.set(Math.min(2048, this._maxTex), Math.min(2048, this._maxTex));
      s.camera.left = -k; s.camera.right = k; s.camera.top = k; s.camera.bottom = -k;
      s.camera.near = 5; s.camera.far = 180;
      s.bias = -0.0015; s.normalBias = 0.3; s.radius = 2;
      this._sol.castShadow = true;
    }
    if (this._real) this._real.scen();
    this._ljusPool(scen, this._niva.punkt);   // fn/lampor3d.js + fn/ljusbudget.js (N9 L3)

    // kamera och kontroller
    this._cam = new THREE.PerspectiveCamera(30, 1.6, 2.5, 320)   // större near = bättre djupprecision (ingen z-fighting på platta/telefon med 16-bitars djup);
    this._aterstallVy(true);
    const c = new OrbitControls(this._cam, this._canvas);
    c.enableDamping = true; c.dampingFactor = 0.12;
    c.minDistance = 1.5; c.maxDistance = 120;   // nära går bra: kamerans near följer avståndet (_ram)
    c.keyPanSpeed = 10;   // piltangenterna: lite snabbare än standard 7 (ägaren 2026-12-10)
    c.minPolarAngle = 0.08; c.maxPolarAngle = Math.PI / 2 - 0.06;
    c.screenSpacePanning = false;
    c.target.copy(MITT);
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };   // FX-e: som Google Maps – dra flyttar, höger/Ctrl-dra vrider
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    c.zoomToCursor = true;
    c.listenToKeyEvents(this._canvas);
    c.addEventListener("change", () => { this._begransa(); this._ritaNu(); });
    c.addEventListener("start", () => { this._ror = true; this._kam = null; this._ritaNu(); });
    c.addEventListener("end", () => { this._ror = false; this._ritaNu(); this._fpsBeslut(); });
    this._controls = c;
    if (this._niva.bloom) this._byggComposer();
  }

  // öppningar (magnetsensorer): bågen/dörrbladet svänger kring en gångjärnslinje
  _byggOppningar(d) {
    this._opp = [];
    for (const o of d.oppningar) {
      const meshes = o.objekt.flatMap((n) => this._meshPerNamn[n] || []);
      if (!meshes.length) continue;
      const box = new THREE.Box3();
      for (const m of meshes) box.union(m.geometry.boundingBox);
      const mn = box.min, mx = box.max;
      const langs = o.axel;                              // väggens riktning (x eller z)
      let norm = langs === "x" ? new THREE.Vector3(0, 0, o.ut) : new THREE.Vector3(o.ut, 0, 0);
      let hinge, axis, ang;
      if (o.led) {
        // ritade väggar i valfri vinkel (husritaren): gångjärnspunkt p, riktning längs bladet u och utåt n kommer med öppningen (m)
        const u = new THREE.Vector3(o.led.u[0], 0, o.led.u[1]);
        norm = new THREE.Vector3(o.led.n[0], 0, o.led.n[1]);
        if (o.hang === "topp") {
          hinge = new THREE.Vector3(o.led.p[0] + u.x * o.led.b / 2, mx.y, o.led.p[1] + u.z * o.led.b / 2);
          axis = u.clone(); ang = (35 * Math.PI) / 180;
          if (new THREE.Vector3(0, -(mx.y - mn.y), 0).applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        } else {
          hinge = new THREE.Vector3(o.led.p[0], 0, o.led.p[1]);
          axis = new THREE.Vector3(0, 1, 0); ang = ((o.dorr ? 80 : 55) * Math.PI) / 180;
          if (u.clone().applyAxisAngle(axis, ang).dot(norm) < 0) axis.negate();
        }
      } else if (o.hang === "topp") {
        // överkantshängt: gångjärnet i överkanten, nederkanten svänger ut ca 35°
        hinge = new THREE.Vector3((mn.x + mx.x) / 2, mx.y, (mn.z + mx.z) / 2);
        axis = langs === "x" ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
        const nere = new THREE.Vector3(0, -(mx.y - mn.y), 0);
        ang = (35 * Math.PI) / 180;
        const prov = nere.clone().applyAxisAngle(axis, ang);
        if (prov.dot(norm) < 0) axis.negate();
      } else {
        // sidohängt: gångjärn i ena ändan (öster/norr), bladet svänger ut
        hinge = langs === "x" ? new THREE.Vector3(mx.x, 0, (mn.z + mx.z) / 2) : new THREE.Vector3((mn.x + mx.x) / 2, 0, mn.z);
        axis = new THREE.Vector3(0, 1, 0);
        const blad = langs === "x" ? new THREE.Vector3(mn.x - mx.x, 0, 0) : new THREE.Vector3(0, 0, mx.z - mn.z);
        ang = ((o.dorr ? 65 : 55) * Math.PI) / 180;
        const prov = blad.clone().applyAxisAngle(axis, ang);
        if (prov.dot(norm) < 0) axis.negate();
      }
      const pivot = new THREE.Group();
      pivot.position.copy(hinge);
      const foralder = meshes[0].parent;
      foralder.add(pivot);
      for (const m of meshes) { pivot.add(m); m.position.sub(hinge); }
      this._opp.push({ ent: o.ent, pivot, axis, ang, k: 0, mal: 0 });
    }
    // garageportar: glider upp och in i taket (skalas ihop mot överkanten)
    this._portar = [];
    for (const [ent, namn] of Object.entries(d.entiteter.garageport)) {
      const meshes = this._meshPerNamn[namn] || [];
      if (meshes.length) this._portar.push({ ent, meshes, k: 0, mal: 0, h: 2.0 });
    }
  }

  _setOppning(o) {
    o.pivot.quaternion.setFromAxisAngle(o.axis, o.ang * o.k * (2 - o.k) );
  }

  _setPort(p) {
    const s = 1 - 0.93 * p.k;
    for (const m of p.meshes) { m.scale.y = s; m.position.y = p.h * (1 - s); }
  }

  // utelampor: små glödande punkter / ljuspölar
  _byggUte(d) {
    const tex = glodTextur(255, 255, 255);        // vit textur – färgen sätts live av lampans egen färg
    this._texturer.push(tex);
    this._ute = [];
    const storlek = { slinga: 0.6, list: 0.4, vagglist: 0.4, sken: 2.2, punkt: 1.0, vitlist: 0.4, kall: 2.2, lykta: 1.0, vagglykta: 0.85, altanslinga: 0.38, vitvagg: 1.3 };
    // ljuspöl på marken per lampa (radie i m): det som gör att man ser på håll att utebelysningen är tänd (som i husbilden)
    const POL = { slinga: 1.5, list: 0.8, vagglist: 1.0, punkt: 1.6, vitlist: 1.2, kall: 4.5, lykta: 2.2, vagglykta: 2.0, altanslinga: 1.0, vitvagg: 2.8 };
    const marky = (d.mark && d.mark.niva) || 0, boxar = (d.rum || []).map((r) => r.box);
    const hx = boxar.length ? [Math.min(...boxar.map((b) => b[0])), Math.max(...boxar.map((b) => b[2]))] : [0, 0];
    const hz = boxar.length ? [Math.min(...boxar.map((b) => b[1])), Math.max(...boxar.map((b) => b[3]))] : [0, 0];
    const ut = (x, z) => {   // ut från huset: lampor på fasaden får pölen framför väggen, inte under taket
      const dx = x < hx[0] ? -1 : x > hx[1] ? 1 : 0, dz = z < hz[0] ? -1 : z > hz[1] ? 1 : 0;
      if (dx || dz) return [dx, dz];
      const ax = Math.min(x - hx[0], hx[1] - x), az = Math.min(z - hz[0], hz[1] - z);
      return ax < az ? [x - hx[0] < hx[1] - x ? -1 : 1, 0] : [0, z - hz[0] < hz[1] - z ? -1 : 1];
    };
    const polGeo = new THREE.PlaneGeometry(1, 1); polGeo.rotateX(-Math.PI / 2);
    const polM4 = new THREE.Matrix4(), polQ = new THREE.Quaternion();
    const vita = { vitlist: true, kall: true, vitvagg: true };   // utan färguppgift lyser dessa kallvitt (foto), övriga 2700 K
    this._uteBygg = (u) => {   // en post i utelampor -> posten i _ute; används även av fn/slinga.js
      const std = vita[u.stil] ? [240, 244, 255] : VARM;
      if (u.stil === "sken") {
        // ljus som faller på marken/trappan (t.ex. entrélampan under verandataket): platt mjuk ljuspöl,
        // inte en sprite – en sprite vänder sig mot kameran och ser ut som en svävande genomskinlig boll
        const grupp = new THREE.Group(), mats = [];
        for (const [x, h, z] of u.p) {
          const geo = new THREE.PlaneGeometry(1.9, 1.5); geo.rotateX(-Math.PI / 2);
          const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85, color: 0xffd470 });
          this._allaMat.push(m); m.userData.bas = 0.85; mats.push(m);
          const pol = new THREE.Mesh(geo, m);
          pol.position.set(x, h + 0.01, z); pol.renderOrder = 5;
          grupp.add(pol);
        }
        grupp.visible = false;
        this._scen.add(grupp);
        this._ute.push({ pts: grupp, stil: u.stil, ent: u.ent, std, mat: mats, folj: u.folj, d0: u.d0 });
        return this._ute[this._ute.length - 1];
      }
      const pos = new Float32Array(u.p.length * 3);
      u.p.forEach(([x, h, z], i) => { pos[i * 3] = x; pos[i * 3 + 1] = h < 0.3 ? h + 0.12 : h; pos[i * 3 + 2] = z; });
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const m = new THREE.PointsMaterial({ map: tex, size: storlek[u.stil] || 0.8, sizeAttenuation: true, transparent: true, depthWrite: false, color: tillHex(std) });
      this._allaMat.push(m); m.userData.bas = 1;
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 6;
      this._scen.add(pts);
      // pölarna: högst 6 per lampa (slingor glesas ut och får större pölar som flyter ihop), en InstancedMesh = ett ritanrop
      const R = POL[u.stil] || 1.4, steg = Math.max(1, Math.ceil(u.p.length / 6)), r = R * Math.min(2.4, Math.sqrt(steg));
      const lagen = []; for (let i = 0; i < u.p.length; i += steg) if (u.p[i][1] <= 6) lagen.push(u.p[i]);
      let pol = null, pm = null;
      if (lagen.length) {
        pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: tillHex(std) });   // vanlig blandning mot snön, som fönstrens pölar
        this._allaMat.push(pm);
        pol = new THREE.InstancedMesh(polGeo, pm, lagen.length);
        lagen.forEach(([x, , z], i) => { const [ox, oz] = ut(x, z); polM4.compose(new THREE.Vector3(x + ox * r * 0.55, marky + 0.03, z + oz * r * 0.55), polQ, new THREE.Vector3(r * 2, 1, r * 2)); pol.setMatrixAt(i, polM4); });
        pol.instanceMatrix.needsUpdate = true; pol.frustumCulled = false; pol.visible = false; pol.renderOrder = 5;
        this._scen.add(pol);
      }
      // vagglist: ledlist under takfoten som tvättar fasaden nedåt (foto förrådet 2026-12-06) – ljust band under listen som tonar ut mot marken
      let vm = null;
      if (u.stil === "vagglist" && u.p.length > 1) {
        if (!this._tvattTex) {
          const cv = document.createElement("canvas"); cv.width = 4; cv.height = 128;
          const cx = cv.getContext("2d"), gr = cx.createLinearGradient(0, 0, 0, 128);
          gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,0.55)"); gr.addColorStop(0.7, "rgba(255,255,255,0.15)"); gr.addColorStop(1, "rgba(255,255,255,0)");
          cx.fillStyle = gr; cx.fillRect(0, 0, 4, 128);
          this._tvattTex = new THREE.CanvasTexture(cv); this._texturer.push(this._tvattTex);
        }
        vm = new THREE.MeshBasicMaterial({ map: this._tvattTex, transparent: true, depthWrite: false, opacity: 0, color: tillHex(std), side: THREE.DoubleSide });
        this._allaMat.push(vm);
        const mx = u.p.reduce((a, q) => a + q[0], 0) / u.p.length, mz = u.p.reduce((a, q) => a + q[2], 0) / u.p.length;
        const korn = []; let run = [u.p[0]];   // dela i raka sträckor (en per vägg) där punkterna hoppar
        for (let i = 1; i < u.p.length; i++) { const a = u.p[i - 1], b = u.p[i]; if (Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.3) { korn.push(run); run = []; } run.push(b); }
        korn.push(run);
        const vpos = [], vuv = [];
        for (const r of korn) {
          if (r.length < 2) continue;
          const a = r[0], b = r[r.length - 1], dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1;
          let nx = -dz / L, nz = dx / L; if (nx * ((a[0] + b[0]) / 2 - mx) + nz * ((a[2] + b[2]) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
          const o = 0.03, A = [a[0] + nx * o, a[2] + nz * o], B = [b[0] + nx * o, b[2] + nz * o];
          vpos.push(A[0], a[1], A[1], A[0], marky, A[1], B[0], b[1], B[1], B[0], b[1], B[1], A[0], marky, A[1], B[0], marky, B[1]);
          vuv.push(0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0);
        }
        if (vpos.length) {
          const vg = new THREE.BufferGeometry();
          vg.setAttribute("position", new THREE.Float32BufferAttribute(vpos, 3)); vg.setAttribute("uv", new THREE.Float32BufferAttribute(vuv, 2));
          const tv = new THREE.Mesh(vg, vm); tv.renderOrder = 5; tv.frustumCulled = false;
          pts.add(tv);   // följer lampans synlighet och flytt
        } else vm = null;
      }
      this._ute.push({ pts, pol, pm, vm, br: 0, stil: u.stil, p: u.p, ent: u.ent, std, mat: [m], folj: u.folj, d0: u.d0, enskilda: u.enskilda, form0: u.kropp });
      const ny = this._ute[this._ute.length - 1]; ny.kropp = byggKropp(this, ny);
      return ny;
    };
    for (const u of d.utelampor) this._uteBygg(u);
  }

  // mjuka varma ljuspölar utanför tända fönster (vanlig blandning mot snön, ingen additiv rosa)
  _byggPolar(d, golvAv, fonsterAv) {
    const tex = glodTextur(255, 255, 255);
    this._texturer.push(tex);
    const boxar = this._rum.map((r) => r.box);
    const inom = (px, pz) => boxar.some(([x1, z1, x2, z2]) => px > x1 && px < x2 && pz > z1 && pz < z2);
    this._polar = [];
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    this._polGeo = geo;
    const marky = (d.mark && d.mark.niva) || 0;   // gräsets överkant (pölarna ligger på marken, inte på husets nivå 0)
    for (const o of d.objekt) {
      const rum = fonsterAv[o.n];
      if (!rum || !/^(fonster_|altandorr_)/.test(o.n)) continue;
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const del of o.d) for (let i = 0; i < del.p.length; i += 3) for (let k = 0; k < 3; k++) {
        mn[k] = Math.min(mn[k], del.p[i + k] / 100); mx[k] = Math.max(mx[k], del.p[i + k] / 100);
      }
      const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2, bx = mx[0] - mn[0], bz = mx[2] - mn[2];
      const langsX = bx > bz;
      const sida = (s) => langsX ? [cx, cz + s * 1.0] : [cx + s * 1.0, cz];
      let s = 1;
      if (inom(...sida(1))) s = -1;
      if (inom(...sida(s))) continue;              // vetter mot ett annat rum, ingen pöl
      const bredd = (langsX ? bx : bz) + 1.8, djup = 2.6;
      const m = new THREE.MeshBasicMaterial({ map: tex, color: 0xffd060, transparent: true, opacity: 0, depthWrite: false });
      this._allaMat.push(m);
      const mesh = new THREE.Mesh(geo, m);
      const off = djup * 0.35;
      mesh.position.set(langsX ? cx : cx + s * off, marky + 0.04, langsX ? cz + s * off : cz);
      mesh.scale.set(langsX ? bredd : djup, 1, langsX ? djup : bredd);
      mesh.renderOrder = 5; mesh.visible = false;
      this._scen.add(mesh);
      this._polar.push({ mesh, m, rum });
    }
  }

  _polSyn() {
    // utelampornas pölar: syns i mörker och när taket är på, som fönstrens (dagtid vore det en gul fläck på snön)
    for (const u of this._ute || []) if (u.vm) u.vm.opacity = u.br * 0.4 * (this._natt || 0) * (1 - Math.min(1, this._e * 2));
    for (const u of this._ute || []) if (u.pol) { u.pm.opacity = u.br * 0.5 * (this._natt || 0) * (1 - Math.min(1, this._e * 2)); u.pol.visible = u.pm.opacity > 0.01; }
    for (const p of this._polar || []) {
      const s = p.rum.styrka || 0;
      p.m.opacity = s * 0.55 * (this._natt || 0) * (1 - Math.min(1, this._e * 2));
      if (p.rum.farg != null) p.m.color.set(p.rum.farg);
      p.mesh.visible = p.m.opacity > 0.01;
    }
  }

  _byggComposer() {
    const r = this._renderer;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    if (this._real) rt.depthTexture = new THREE.DepthTexture(4, 4);   // AO läser djupet
    const c = new EffectComposer(r, rt);
    if (this._real && !c.renderTarget2.depthTexture) c.renderTarget2.depthTexture = new THREE.DepthTexture(4, 4);
    c.addPass(new RenderPass(this._scen, this._cam));
    if (this._real) c.addPass(this._real.aoPass());
    this._bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.5, designPa(this) ? 1.3 : 1.1);   // N9 L4 (LJN-9/19): med flaggan blommar bara lampkropparna, inte en upplyst vit vägg
    c.addPass(this._bloom);
    c.addPass(new OutputPass());
    this._composer = c;
  }

  _begransa() {
    const t = this._controls.target;
    const tl = this._arLgh() && this._data.mark && this._data.mark.tomt;   // lägenhet: ritningens ram + 2 m (+ 3 m marginal)
    const g = this._panGrans || (tl ? [tl[0] - 8, tl[1] - 8, tl[2] + 8, tl[3] + 8] : [-60, -60, 70, 55]);   // _panGrans vidgas av fn/buss.js (gatan och hållplatsen ligger utanför tomten)
    const fx = t.x, fz = t.z;
    t.x = klamp(t.x, g[0], g[2]); t.z = klamp(t.z, g[1], g[3]); t.y = klamp(t.y, 0, 8);
    if ((this._fmUpp || this._vy2d) && (t.x !== fx || t.z !== fz)) { this._cam.position.x += t.x - fx; this._cam.position.z += t.z - fz; }   // vyn rakt uppifrån (fn/inred.js) lutar inte vid tomtgränsen
  }

  // ställer kameran direkt (används av testsidan): pos och mål som [x, y, z] i meter
  sattVy(pos, mal) {
    if (!this._cam) return;
    this._cam.position.set(...pos); this._controls.target.set(...mal);
    this._cam.lookAt(...mal); this._controls.update(); this._ritaNu();
  }

  _arLgh() { return !!(this._data && this._data.typ === "lagenhet"); }   // PLAN-LAGENHET: ritad lägenhet (fn/planbygge.js)
  // lägenhet: startvyn ramar in ritningen (ramen + 2 m) i stället för originalhusets tomt
  _startAvst() { const t = this._arLgh() && this._data.mark && this._data.mark.tomt; return t ? klamp(Math.max(t[2] - t[0], t[3] - t[1]) / 26, 0.4, 1) : 1; }
  _aterstallVy(tyst) {
    if (this._vy2d) this._vy2dAv(1);
    const mal = MITT.clone(), pos = MITT.clone().add(KAMERA_START.clone().multiplyScalar(this._startAvst()));
    if (!tyst && this._controls && !this._utanRorelse()) { this._flyg(mal, pos); return; }
    this._cam.position.copy(pos);
    this._cam.lookAt(mal);
    if (this._controls) { this._controls.target.copy(mal); this._controls.update(); }
    if (!tyst) this._ritaNu();
  }

  // mjuk kameraglidning till (mal, pos); reducerad rörelse = direkt
  _flyg(mal, pos) {
    if (this._gaPa) return;   // gåläget (fn/ga.js) styr kameran
    if (this._vy2d) this._vy2dAv(1);   // VY2D-1: en annan flygning lämnar 2D
    if (this._utanRorelse() || !this._controls) {
      this._controls.target.copy(mal); this._cam.position.copy(pos); this._controls.update(); this._ritaNu(); return;
    }
    this._kam = { t0: performance.now(), dur: 650, t: this._controls.target.clone(), p: this._cam.position.clone(), mt: mal, mp: pos };
    if (this._ror6) { this._kam.dur = KAMERA_MS; this._kam.ease = easeUt; }   // PR-6: glider och bromsar in
    this._ritaNu();
  }

  _storlek() {
    if (!this._renderer || !this._ram_el) return;
    const w = Math.max(1, this._ram_el.clientWidth), h = Math.max(1, this._ram_el.clientHeight);
    this._kort.classList.toggle("smal", this._kort.clientWidth < 600);
    let pr = Math.min(window.devicePixelRatio || 1, this._niva.prMax);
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
  visa(lage) {
    const mal = lage === "inomhus" ? 1 : 0;
    this._visningNr = (this._visningNr || 0) + 1;   // fn/klimat.js: sätter bara tillbaka taket om ingen bytt sedan
    this._sattVisning(mal, !this._utanRorelse());
  }

  _sattVisning(mal, animera) {
    if (this._gaPa && mal === 1) return;   // gåläget: taket ligger kvar
    const byt_ = this._visning !== mal; this._visning = mal;
    if (byt_ && designPa(this) && this._scen) queueMicrotask(() => this._scen && this._tillamp());   // LJ-DORR: kvällsljuset inne dämpas annorlunda än ute
    if (this.shadowRoot) {
      const io = this.shadowRoot.querySelector(".io"), inne = mal === 1;   // U6b: chipet säger vad som visas, etiketten vad trycket gör
      if (io) io.classList.toggle("lgh", this._arLgh());   // BETA-13
      if (io && this._arLgh()) { io.title = "Sänk väggarna"; io.querySelector("span").textContent = "Sänk väggarna"; io.setAttribute("aria-label", "Sänk väggarna"); io.setAttribute("aria-pressed", String(inne)); }   // LG-3: utan tak och tomt betyder Ute/Inne inget
      else if (io) { io.removeAttribute("title"); io.querySelector("span").textContent = inne ? "Inne" : "Ute"; io.setAttribute("aria-label", inne ? "Visar inne. Byt till ute" : "Visar ute. Byt till inne"); io.removeAttribute("aria-pressed"); }
    }
    if (!this._scen) return;
    if (animera) {
      this._anim = { fran: this._e, till: mal, t0: performance.now() };
      for (const m of this._takMat) { m.transparent = true; m.needsUpdate = true; }
      this._tak.visible = true;
    } else {
      this._anim = null;
      this._e = mal;
      this._tillampaE();
    }
    this._etikett();
    if (this._fn && this._fn.visning) this._fn.visning();   // lager som visar olika med taket på/av (fn/robotar.js)
    this._ritaNu();
  }

  _tillampaE() {
    const e = this._e;
    const ease = e * e * (3 - 2 * e);
    this._tak.position.y = FLYTT * ease;
    this._tak.visible = e < 0.999;
    const klar = e <= 0.001 || e >= 0.999;
    for (const m of this._takMat) {
      m.opacity = m.userData.basOp * (1 - ease);
      const trans = m.userData.basTrans || !(klar && e <= 0.001);
      if (m.transparent !== trans) { m.transparent = trans; m.needsUpdate = true; }
      m.depthWrite = !trans || ease < 0.5;
    }
    this._vagg.scale.y = 1 - (1 - VAGG_INNE) * ease;
    this._polSyn();   // pölarna försvinner när taket lyfts
  }

  // ---------- tillstånd från HA ----------
  _entiteter() {
    if (this._entLista) return this._entLista;
    const d = this._data, s = new Set([d.entiteter.sol, d.entiteter.sno, d.entiteter.las, d.entiteter.bil_plats, d.entiteter.bil_val]);
    for (const g of d.rumgrupper) { for (const e of g.ljus) s.add(e); if (g.temp) s.add(g.temp); }
    for (const u of d.utelampor) for (const e of u.ent) s.add(e);
    for (const e of Object.values(d.krokar.lampobjekt)) s.add(e);
    for (const e of Object.keys(d.entiteter.garageport)) s.add(e);
    for (const o of d.oppningar) s.add(o.ent);
    for (const t of d.tv || []) for (const e of t.spelare) s.add(e);
    for (const m of d.musik || []) for (const e of m.spelare) s.add(e);
    return (this._entLista = [...s]);
  }

  _signatur() {
    const h = this._hass;
    if (!h || !h.states) return "";
    const st = h.states, ut = [];
    const sol = this._data.entiteter.sol;
    for (const e of this._entiteter()) {
      const x = st[e];
      if (!x) { ut.push("-"); continue; }
      if (e === sol) ut.push(Math.round((x.attributes.elevation || 0) * 4) + "/" + Math.round((x.attributes.azimuth || 0) * 2));
      else if (x.state === "on" && e.startsWith("light.")) { const f = lampFarg(st, [e]); ut.push("on" + tillHex(f.c) + "/" + f.br); }
      else ut.push(x.state);
    }
    return ut.join("|");
  }

  _stat(e) { const st = this._hass && this._hass.states; return st ? st[e] : undefined; }
  _pa(e) { const x = this._stat(e); return !!x && x.state === "on"; }

  _ljusStyrka(ljus) {
    let b = 0;
    for (const e of ljus) {
      const x = this._stat(e);
      if (x && x.state === "on") {
        const br = x.attributes && x.attributes.brightness;
        b = Math.max(b, br != null ? klamp(br / 255, 0.05, 1) : 1);
      }
    }
    return b;
  }

  // enhetsvektor mot solen. azimut: grader medurs från norr. Utan Riktig sol: som förut (norr = -z). Med: verklig norr ur hus.json (huset är vridet ~133°).
  _solRiktning(elev, az) {
    const e2 = elev * Math.PI / 180, a = az * Math.PI / 180;
    const nr = this._solVerklig && this._data.omgivning && this._data.omgivning.geo && this._data.omgivning.geo.norr;
    const N = nr || [0, -1], O = [-N[1], N[0]];
    return new THREE.Vector3((Math.sin(a) * O[0] + Math.cos(a) * N[0]) * Math.cos(e2), Math.sin(e2), (Math.sin(a) * O[1] + Math.cos(a) * N[1]) * Math.cos(e2));
  }

  _solPunkt(elev, az, r) { return MITT.clone().addScaledVector(this._solRiktning(elev, az), r); }   // solskivan och solbanan (fn/sol.js)

  // ---------- årstid (PLAN-3D fas 3c) ----------
  // _arstid: null = nu (verklig dag och HA:s snö), annars "var" | "sommar" | "host" | "vinter". Bara ett visningsval, sparas inte.
  // Datumet byts till årstidens typdag, klockslaget behålls (Tidsresans eller nu).
  _arstidDatum(t) {
    const d = new Date(t == null ? Date.now() : t), a = ARSTID[this._arstid];
    if (a) d.setMonth(a.m - 1, a.d);
    return d;
  }
  _arstidManad() { return this._arstidDatum(this._solTid).getMonth() + 1; }   // följer Tidsresans dag (eller testsidans låsta klocka)
  _sattArstid(id) {
    this._arstid = ARSTID[id] ? id : null;
    if (this._vaxtFil && this._vaxtGrupp) {   // löv och blom efter månaden – lagret behåller sin synlighet
      const syn = this._vaxtGrupp.visible;
      this._byggVaxter(this._vaxtFil, this._vaxtPos);
      this._vaxtGrupp.visible = syn;
    }
    if (this._alltidGrupp) { this._alltidByggModeller(); this._alltidUppdatera(); }
    if (this._statik) this._statikBygg();
    const am = this._fn && this._fn.aktiva.get("arstid"); if (am && am.rita && am.rad) am.rita();   // raden och skylten
    this._arstidFarger();
    this._sasongTillamp();
    const sm = this._fn && this._fn.aktiva.get("sol");
    if (sm && sm.tick && sm.g) sm.tick();
    else { const tm = this._fn && this._fn.aktiva.get("tid"); if (tm && tm.sol) tm.sol(tm.t); }
    this._tillamp();
  }
  // gräs, mark och lövträd efter månaden (gulnat, vårgrönt, höstlöv, kala grenar). Ändrar basfärgen – snön och allt annat bygger på den.
  _arstidFarger() {
    if (!this._allaMat) return;
    const m = this._arstidManad(), gr = GRAS_MANAD[m - 1], lov = LOV_MANAD[m - 1];
    for (const x of this._allaMat) {
      const n = x.userData.namn; if (!n || !x.userData.basFarg) continue;
      const ur = x.userData.urFarg || (x.userData.urFarg = x.userData.basFarg.clone());
      if (n === "gras" || n === "mark") x.userData.basFarg.copy(arstidTon(ur, gr));
      else if (/^lov_\d/.test(n)) x.userData.basFarg.copy(lov ? new THREE.Color(lov).lerp(ur, 0.06) : ur);
      else continue;
      if (!(n === "mark" && this._sno_pa)) x.color.copy(x.userData.basFarg);
    }
  }

  _tillamp() {
    if (!this._scen) return;
    if (this._nyaKlar && this._hass && this._hass.entities && this._hass.entities !== this._entRef && !this._slingE && !(this._senare && this._senare.has("lamp"))) this._nyaLampor();
    this._tvMusik();
    const d = this._data, E = d.entiteter;
    const sol = this._stat(E.sol), ext = this._solExt;   // _solExt = {elev, az} från funktionen Riktig sol (fn/sol.js), annars sun.sun
    const elev = ext ? ext.elev : sol && sol.attributes.elevation != null ? Number(sol.attributes.elevation) : 35;
    const az = ext ? ext.az : sol && sol.attributes.azimuth != null ? Number(sol.attributes.azimuth) : 180;
    this._elev = elev;
    this._sno_pa = this._snoProv != null ? this._snoProv : this._arstid ? this._arstid === "vinter" : this._pa(E.sno);
    const mn = this._arstidManad(); if (mn !== this._arstidM) { this._arstidM = mn; this._arstidFarger(); }   // gräs och löv efter månaden

    // dag/natt
    const [elevV, azV] = this._scen5 ? this._scen5.dagsljus(elev, az) : [elev, az];   // PR-7: ljust läge = dagsljusscen (himmel och sol), lamporna som de är
    const dag = mjuk(-6, 10, elevV);
    const skymn = Math.exp(-Math.pow((elevV - 2) / 7, 2));
    const bgNer = lerpF(0x14244f, 0xdcefff, dag).lerp(new THREE.Color(0xf2b08a), skymn * 0.55 * (1 - 0.3 * dag));
    const bgUpp = lerpF(0x040a1e, 0x9ccaf0, dag).lerp(new THREE.Color(0x7d8fc4), skymn * 0.35);
    if (this._scen5) this._scen5.himmel(bgUpp, bgNer, dag, skymn);   // PR-5: natten i grafit, inte marinblå
    const cx = this._himmelCanvas.getContext("2d"), gr = cx.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#" + bgUpp.getHexString(THREE.SRGBColorSpace)); gr.addColorStop(1, "#" + bgNer.getHexString(THREE.SRGBColorSpace));
    cx.fillStyle = gr; cx.fillRect(0, 0, 4, 256);
    this._himmel.needsUpdate = true;
    this._natt = 1 - dag;
    this._hemi.color.copy(lerpF(0x5a6a9c, 0xe3f0ff, dag));
    this._hemi.groundColor.copy(lerpF(0x1a2036, 0xcfc4a8, dag));
    this._hemi.intensity = (0.26 + 0.24 * dag) * Math.PI;
    if (this._scen5) this._scen5.hemi(this._hemi, dag);
    if (this._real) this._real.himmel(bgUpp, bgNer, this._hemi.groundColor);
    const solStyrka = mjuk(-1.5, 12, elevV);
    this._sol.intensity = 1.15 * Math.PI * solStyrka * (1 - 0.6 * klamp(this._moln || 0, 0, 1));   // _moln (0–1) sätts av fn/vader.js
    this._sol.color.copy(lerpF(0xffa65c, 0xfff4e2, mjuk(2, 28, elevV)));
    this._sol.position.copy(MITT).addScaledVector(this._solRiktning(Math.max(elevV, 5), azV), 90);
    this._mane.intensity = (0.5 * (1 - dag) + 0.03) * Math.PI;
    if (this._astro) this._astro(this, dag);   // SL-44
    // LJ-DORR: inne på kvällen dämpas grundljuset, så att lampornas ljus och skuggor syns (som ljuskartan ritar dem)
    if (this._ljusSkugga !== false && designPa(this) && this._visning > 0.5) { const n = 1 - dag; this._hemi.intensity *= 1 - 0.55 * n; this._mane.intensity *= 1 - 0.7 * n; }

    // rumsgrupper, golv, fönster, punktljus
    this._styrkaGrupp = {};
    for (const g of d.rumgrupper) this._styrkaGrupp[g.id] = this._ljusStyrka(g.ljus);
    const st = this._hass && this._hass.states;
    for (const r of this._rum) { r.styrka = this._ljusStyrka(r.ljus); const f = lampFarg(st, r.ljus); r.farg = glodFarg(f); r.golvFarg = golvTon(f); }
    this._golvFarg();
    for (const f of this._fonster) {
      const s = f.rum ? f.rum.styrka : 0;
      if (s > 0) {
        f.m.color.set(f.rum.farg); f.m.emissive.set(f.rum.farg); f.m.emissiveIntensity = 1.1 + 0.5 * s;   // sänkt från 2,4 + 0,8 (ägaren 2026-12-05: fönstren lyste för starkt)
        f.m.opacity = 1;
      } else {
        f.m.color.copy(f.m.userData.basFarg); f.m.emissive.set(0x000000); f.m.emissiveIntensity = 0;
        f.m.opacity = 0.55;
      }
    }
    for (const l of this._lampor) {
      const pa = this._pa(l.ent);
      l.m.emissive.set(pa ? tillHex(lampFarg(st, [l.ent]).c) : 0x000000); l.m.emissiveIntensity = pa ? (designPa(this) ? 1.0 + 1.2 * lampFarg(st, [l.ent]).br : 0.4 + lampFarg(st, [l.ent]).br) : 0;   // följer ljusstyrkan
    }
    this._polSyn();
    const lit = this._rum.filter((r) => r.styrka > 0).sort((a, b) => b.styrka - a.styrka);
    const unika = [], sett = new Set();
    for (const r of lit) { const k = r.ljus.join(); if (!sett.has(k)) { sett.add(k); unika.push(r); } }
    this._lampLjus(st, unika);

    // snö (utan självlysning – natten ska vara blågrå och mörk)
    // På natten dras snön mot ett djupt månljusblått, så att den inte ser ut som en mulen dag och de tända fönstren lyser mot den.
    const nattSno = 0.62 * this._natt;
    for (const s of this._sno) {
      if (this._sno_pa) s.m.color.copy(s.snow).lerp(NATT_SNO, nattSno);
      else { s.m.color.copy(s.m.userData.basFarg); if (this._frostF) s.m.color.lerp(FROST, this._frostF).lerp(NATT_SNO, nattSno * this._frostF); }
      if (s.gra) s.m.color.offsetHSL(0, -1, 0);   // SL-37: uppfarten neutralgrå, inte vattenblå
    }

    // utelampor
    for (const u of this._ute) {
      const f = lampFarg(st, u.ent, u.std);
      u.pts.visible = !!f;
      if (f) for (const m of u.mat) { m.color.set(tillHex(f.c)); m.opacity = m.userData.bas * (0.15 + 0.85 * f.br); }
      u.br = f ? 0.15 + 0.85 * f.br : 0; if (u.pm && f) u.pm.color.set(tillHex(f.c)); if (u.vm && f) u.vm.color.set(tillHex(f.c));
      if (u.kropp) u.kropp.satt(f ? tillHex(f.c) : 0, u.br);
    }
    this._polSyn();   // utelampornas pölar (efter att u.br satts)
    // garageportar
    for (const p of this._portar) {
      const x = this._stat(p.ent);
      p.mal = x && (x.state === "open" || x.state === "opening") ? 1 : 0;
      if (this._forsta || this._utanRorelse()) { p.k = p.mal; this._setPort(p); }
    }
    // bil: 'home' + bilens_plats 'Garaget' → i garaget, annars på uppfarten, borta → ingen
    const tr = this._stat(E.bil_plats), plats = this._stat(E.bil_val);
    const hemma = !tr || tr.state === "home";
    const igaraget = !!plats && plats.state === E.bil_garage_varde;
    this._bilU.visible = hemma && !igaraget;
    this._bilG.visible = hemma && igaraget;
    // öppna fönster/dörrar
    for (const o of this._opp) {
      o.mal = this._pa(o.ent) ? 1 : 0;
      if (this._forsta || this._utanRorelse()) { o.k = o.mal; this._setOppning(o); }
    }
    // ytterdörren olåst: diskret röd markering
    const las = this._stat(E.las);
    this._olast = !!las && !["locked", "unavailable", "unknown"].includes(las.state);
    if (this._lasMat) this._lasMat.color.copy(this._olast ? new THREE.Color(0xe0605a) : this._lasMat.userData.basFarg);

    this._uppdateraChips();
    if (this._vald) this._renderaPanel();
    this._etikett();
    this._ritaNu();
  }

  // golvfärg: tänt = lampornas färg, valt/hover = ljusare kontur-effekt
  _golvFarg() {
    if (!this._golv) return;
    if (this._ultraVal) this._ultraVal();   // N9 L6: skuggspoten följer valt rum (fn/ultraljus.js)
    for (const g of this._golv) {
      const s = g.rum.styrka || 0;
      const vald = g.grupp && this._vald === g.grupp.id, hov = g.grupp && this._hover === g.grupp.id;
      let c = 0x000000, i = 0, dampa = 1;
      const ex = this._golvExtra && g.grupp && this._golvExtra[g.grupp.id];   // fn/hemma.js (rörelse), fn/klimat.js (värmekartan, over = vinner över tänt)
      if (ex && ex.over) { c = ex.c; i = ex.i; }
      else if (s > 0 && this._gaPa) { c = g.rum.farg; i = 0.35 + 0.4 * s; }   // inifrån (Gå runt, Åk med roboten): dämpat, där lyser lamporna själva
      else if (s > 0) { c = g.rum.golvFarg; i = this._ljusSkugga !== false && this._ljk && this._visning > 0.5 ? (0.12 + 0.1 * s) * (this._natt || 0) + (0.6 + 0.35 * s) * (1 - (this._natt || 0)) : 0.6 + 0.35 * s; dampa = 1 - 0.6 * (1 - (this._natt || 0)); }   // dagsljuset dämpas så att lampans färg syns
      else if (ex) { c = ex.c; i = ex.i; }
      if (vald || hov) {
        const lyft = vald ? 0.55 : 0.28;
        c = ex && ex.over && ex.i > 0 ? new THREE.Color(ex.c).lerp(new THREE.Color(0xffffff), lyft * 0.6)   // värmekartan: behåll temperaturfärgen
          : s > 0 ? new THREE.Color(c).lerp(new THREE.Color(0xffffff), lyft) : new THREE.Color(0x8fc0ff);
        i = Math.max(i, vald ? 0.7 : 0.4);
      }
      if (this._scen5 && !this._gaPa && !(ex && ex.over)) [c, i, dampa] = this._scen5.fokus(g, !!this._vald, vald, hov, c, i, dampa, s > 0);   // PR-5 (I28): valt rum i fokus, övriga tonas
      g.m.emissive.set(c); g.m.emissiveIntensity = i;
      if (g.m.userData.basFarg) g.m.color.copy(g.m.userData.basFarg).multiplyScalar(dampa);   // jämnt över r/g/b: fn/ytor.js folj() gömmer egna ytor om kulören ändras
    }
  }

  // golvglöd från flera funktioner: en karta per källa {rumsgrupp: {c, i, over?}}, senare i PRIO vinner (hemma < klimat)
  _golvSatt(kalla, karta) {
    const K = this._golvKallor || (this._golvKallor = {});
    if (karta && Object.keys(karta).length) K[kalla] = karta; else delete K[kalla];
    const PRIO = ["hemma", "klimat", "energi"], ut = {};
    for (const k of Object.keys(K).sort((a, b) => PRIO.indexOf(a) - PRIO.indexOf(b))) Object.assign(ut, K[k]);
    this._golvExtra = Object.keys(ut).length ? ut : null;
    if (this._scen) { this._golvFarg(); this._ritaNu(); }
  }

  _etikett() {
    if (!this._canvas) return;
    const namn = [];
    for (const r of this._rum || []) {
      if (!(r.styrka > 0)) continue;
      const n = r.namn.replace(/\s*\(.*\)\s*/, "").trim();
      if (!namn.includes(n)) namn.push(n);
    }
    if ((this._data || {}).ritad) {   // HX-3b-F2: ritade hus har inga lampor per rum i modellen – tänt rum ur lampans område i HA
      const H = this._hass || {}, E = H.entities || {}, D = H.devices || {};
      for (const [id, s] of Object.entries(H.states || {})) {
        const e = id.startsWith("light.") && s.state === "on" && E[id]; if (!e) continue;
        const rid = (this._data.omraden || {})[e.area_id || (D[e.device_id] || {}).area_id], r = (this._rum || []).find((q) => q.id === rid);
        const n = r && r.namn.replace(/\s*\(.*\)\s*/, "").trim(); if (n && !namn.includes(n)) namn.push(n);
      }
    }
    const t = [], u = (s, v) => t.push(tr(this._hass, s, v));   // HX-3b
    u("Huset i 3D.");
    u(namn.length ? "Tända rum: {a}." : "Inga rum är tända.", { a: namn.join(", ") });
    u(this._elev != null && this._elev < -2 ? "Det är natt." : this._elev != null && this._elev < 6 ? "Det skymmer eller gryr." : "Det är dag.");
    if (this._sno_pa) u(this._arLgh() ? "Snö ute." : "Snö på marken.");
    if (this._olast) u("Ytterdörren är olåst.");
    const oppna = [];
    for (const p of this._portar || []) if (p.mal) oppna.push(p.ent.endsWith("_1") ? "vänster garageport" : "höger garageport");
    if (oppna.length) u("Öppen: {a}.", { a: oppna.map((o) => tr(this._hass, o)).join(", ") });
    u(this._arLgh() ? (this._visning === 1 ? "Väggarna är sänkta." : "Väggarna står uppe.") : this._visning === 1 ? "Visar inomhus, taket är lyft." : "Visar utomhus.");
    if (this._vaxtPa && this._vaxtMesh) u("Växter visas: {n} på tomten.", { n: this._vaxtMesh.size });
    this._canvas.setAttribute("aria-label", t.join(" "));
  }

  // ---------- rum: val, chips, panel ----------
  _byggChips() {
    const d = this._data;
    this._chipsEl.innerHTML = "";
    this._chips = {};
    for (const g of d.rumgrupper) {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.g = g.id; b.setAttribute("aria-pressed", "false");
      b.innerHTML = `<span class="prick" aria-hidden="true"></span><span class="nm">${esc(g.namn)}</span><span class="dolt"></span>`;
      b.addEventListener("click", () => this._valjGrupp(g.id, true));
      this._chipsEl.appendChild(b);
      this._chips[g.id] = b;
    }
    this._profilTillamp();
  }

  _uppdateraChips() {
    for (const g of this._data.rumgrupper) {
      const b = this._chips && this._chips[g.id];
      if (!b) continue;
      const tand = (this._styrkaGrupp[g.id] || 0) > 0;
      b.classList.toggle("tand", tand);
      b.setAttribute("aria-pressed", String(this._vald === g.id));
      const mu = this._musikIGrupp(g.id);
      b.querySelector(".dolt").textContent = (tand ? " tänt" : " släckt") + (mu ? " · ♪ musik" : "");
    }
    if (this._vanliga) { this._vanliga.lasFraga(); this._vanliga.uppdatera(); }
    if (this._styrPanel) this._styrPanel.uppdatera();   // PR-3 (flaggan)
    if (this._lagesrad) this._lagesrad.uppdatera();   // U6b: märket på Styr, rumsradens ordning
  }

  _gruppData(id) { return this._data.rumgrupper.find((g) => g.id === id); }

  // vilken rumsgrupp ligger under pekaren/träffen
  _plocka(e) {
    if (!this._scen) return null;
    this._stral(e);
    const traff = this._ray.intersectObjects(this._pickMal.filter((m) => m.visible && m.parent && m.parent.visible !== false), false).filter((x) => !this._genomVagg(x));
    return traff.length ? traff[0] : null;
  }

  // tryck på en enskild sak i modellen -> HA:s more-info (ägaren 2026-12-05: "klicka på alla entiteter vi visar").
  // 1) lampor: närmaste lampa/utelampa inom 24 px från trycket (44 px tryckyta), även släckta; 2) föremål med entitet
  //    (spabadet, garageportarna, TV:n, dörrar/fönster med sensor, bilen ...) via hus.json -> klickbara och lampobjekt.
  // val (gåläget, fn/ga.js): { ljus: bara lampor, radie: px, max: högst så många meter bort, ejSling: hoppa över uteslingor med många punkter }
  _plockaEntitet(e, val = {}) {
    if (!this._scen || !this._data) return null;
    const d = this._data, tr = this._plocka(e);
    // föremål med egen entitet (spabadet, portarna, TV, dörrar/fönster med sensor) vinner om man träffar det direkt
    if (!val.ljus && tr && d.klickbara && d.klickbara[tr.object.name]) return d.klickbara[tr.object.name];
    const r = this._canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    const kand = [], rad2 = (val.radie || 24) ** 2, max = val.max || Infinity;
    const prova = (x, y, z, ent) => {
      if (val.ljus && !String(ent).startsWith("light.")) return;
      const v = new THREE.Vector3(x, y, z); if (v.distanceTo(this._cam.position) > max) return;
      const p = v.clone().project(this._cam);
      if (p.z > 1 || p.z < -1) return;
      const sx = (p.x + 1) / 2 * r.width, sy = (1 - p.y) / 2 * r.height, dd = (sx - px) ** 2 + (sy - py) ** 2;
      if (dd < rad2) kand.push({ dd, v, ent });
    };
    for (const u of this._ute || []) {
      const o = u.pts.position;
      if (val.ejSling && (u.pts.isPoints ? u.pts.geometry.attributes.position.count : u.pts.children.length) > 3) continue;
      if (u.pts.isPoints) {
        const a = u.pts.geometry.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) prova(a[i] + o.x, a[i + 1] + o.y, a[i + 2] + o.z, u.ent[0]);
      } else for (const c of u.pts.children) prova(c.position.x + o.x, c.position.y + o.y, c.position.z + o.z, u.ent[0]);
    }
    this._lampInit();
    for (const [ent, L] of [...this._lampM, ...this._lampFm]) {
      const m0 = L.meshes[0];
      if (val.ljus && L.ute) continue;   // redan provad punkt för punkt ovan
      if (!m0 || !m0.visible || (m0.parent && m0.parent.visible === false)) continue;
      prova(L.c0.x + m0.position.x, L.c0.y + m0.position.y, L.c0.z + m0.position.z, ent);
    }
    // närmast trycket först; hoppa över lampor som skyms (t.ex. av taket när det syns)
    kand.sort((x, y) => x.dd - y.dd);
    const syns = this._pickMal.filter((m) => m.visible && m.parent && m.parent.visible !== false);
    const vagg = val.ljus ? new Set((d.grupper && d.grupper.vagg) || []) : null, prov = {};   // gåläget: aldrig en lampa på andra sidan en vägg, och högst 3 strålar per slinga
    for (const k of kand) {
      if (val.ljus && (prov[k.ent] = (prov[k.ent] || 0) + 1) > 3) continue;
      const fran = this._cam.position, dir = k.v.clone().sub(fran), langd = dir.length();
      this._ray.set(fran, dir.normalize());
      const h = this._ray.intersectObjects(syns, false)[0];
      if (!h || h.distance > langd - (vagg && vagg.has(h.object.name) && !h.object.name.startsWith("armatur_") ? 0.05 : 0.35) || d.krokar.lampobjekt[h.object.name] === k.ent) return k.ent;
    }
    return tr && tr.distance <= max ? d.krokar.lampobjekt[tr.object.name] || null : null;
  }

  _grupp(traff) {
    if (!traff) return null;
    const nm = traff.object.name;
    const rum = this._rum.find((r) => r.golv === nm || r.fonster.includes(nm));
    if (rum && this._rumGrupp[rum.id]) return this._rumGrupp[rum.id].id;
    const p = traff.point;
    for (const r of this._rum) {
      const [x1, z1, x2, z2] = r.box, m = 0.12;
      if (p.x > x1 - m && p.x < x2 + m && p.z > z1 - m && p.z < z2 + m && this._rumGrupp[r.id]) return this._rumGrupp[r.id].id;
    }
    return null;
  }

  _hallEnt(e) {   // U5: vad håller man på? Växter, nät och robotar har egna paneler (tryck)
    if (this._tryckKrok || this._entValjer || this._entFlytt || this._lampFlytt || this._vaxtFlytt || this._zbFlytt || this._gaPa) return null;   // null = inget håll här, "" = ingen sak (golvet)
    if (this._plockaVaxt(e) || this._plockaZb(e) || (this._natLager && this._natLager.plocka(e)) || (this._robotLager && this._robotLager.plocka(e))) return null;
    return this._plockaEnt(e) || (this._plockaAlltid(e) ? null : this._plockaEntitet(e) || "");
  }

  // håll eller högerklick: en sak → snabbmenyn, golvet → rummets ark med "Tänd alla" i fokus (U5 p7). true = något öppnades
  _hall(e) {
    const en = this._hallEnt(e); if (en === null) return false;
    if (en) { this._meny.oppna(en); return true; }
    if (this._lagesrad && this._lagesrad.aktiv && this._lage.lage === "planera") return false;
    const g = this._grupp(this._plocka(e)); if (!g) return false;
    this._valjGrupp(g, false);
    setTimeout(() => { const b = this._lagesrad && this._lagesrad.rumArk() && this._ark.el.querySelector("[data-key=alla]"); if (b) b.focus({ preventScroll: true }); }, 120);
    return true;
  }

  _tryckPa(e) {
    if (this._flyttAlla && this._tryckKrok && this._panel && !this._panel.hidden && (this._lampVald || this._vaxtVald || this._zbVald || this._entVald || this._natPanel)) this._stangPanel(false);   // NAV-N4d: möbeln tar över trycket – en panel åt gången
    if (this._tryckKrok && this._tryckKrok(e)) return;   // en funktion väntar på ett tryck i 3D (fn/varme.js: flytta givaren)
    if (this._entValjer) {   // "Välj föremål i 3D": nästa tryck på ett föremål knyter sensorn dit
      const tr = this._plocka(e), n = tr && (this._arForemal(tr.object.name) ? tr.object.name : this._foremalVidPunkt(tr.point));
      if (n && this._arForemal(n)) { const id = this._entValjer; this._entValjer = null; this._entKoppla(id, n); }
      else { this._meddelande("Inget föremål där. Tryck på en dörr, ett fönster eller en sak – Esc avbryter."); clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), 3500); }
      return;
    }
    if (this._valjTomt()) return;   // Placera: ett tryck bredvid det valda avmarkerar (fn/valj.js)
    const vx = this._plockaVaxt(e);
    if (vx) return this._visaVaxt(vx);
    const zb = this._plockaZb(e);
    if (zb) return this._visaZb(zb);
    const nt = this._natLager && this._natLager.plocka(e);   // nätlagret (fn/nat.js): Wi-Fi-noder m.m.
    if (nt) return this._natLager.visa(nt);
    const ro = this._robotLager && this._robotLager.plocka(e);   // dammsugaren eller dess skylt (fn/robotar.js)
    if (ro) return this._robotLager.visa(ro);
    const ka = this._kamLager && this._kamLager.plocka(e);   // KAM-1: kamerasymbolen → livebild och PTZ i arket (fn/kameror.js)
    if (ka) return this._kamLager.visa(ka);
    const en = this._plockaEnt(e);
    if (en) return this._entFlytt ? this._visaEnt(en) : this._styr.tryck(en);
    const al = this._plockaAlltid(e);
    if (al) return this._visaAlltid(al);
    const ent = this._plockaEntitet(e);
    if (ent) return this._styr.tryck(ent);
    const tr = this._plocka(e), tm = tr && /^trad_(\d+)_/.exec(tr.object.name);
    if (tm) return this._visaTrad(Number(tm[1]));
    const g = this._grupp(this._plocka(e));
    if (g) this._valjGrupp(g, true);
    else if (this._vald) this._stangPanel(false);
  }

  _valjGrupp(id, flyg) {
    const g = this._gruppData(id);
    if (!g) return;
    if (this._fn && this._fn.profil() === "barn" && !this._fn.barnGrupper().includes(g)) return this._sparrMedd();   // barnprofilen: bara barnets rum
    const L = this._lagesrad;
    if (L && L.aktiv && this._lage.lage !== "styr") { this._lage.byt("styr").then((ok) => { if (ok) this._valjGrupp(id, flyg); }, (e) => console.error("sg-hus-3d: lägesbyte", e)); return; }   // U6b: rummen styrs i Styr
    if (L) L.noteraVal(id);
    this._vald = id; this._lampOrd = null;
    if (flyg) {
      if (this._visning !== 1) this._sattVisning(1, !this._utanRorelse());
      // rummets mitt och storlek ur rummens boxar
      let x1 = 1e9, z1 = 1e9, x2 = -1e9, z2 = -1e9;
      for (const r of this._rum) if (g.rum.includes(r.id)) { x1 = Math.min(x1, r.box[0]); z1 = Math.min(z1, r.box[1]); x2 = Math.max(x2, r.box[2]); z2 = Math.max(z2, r.box[3]); }
      const mal = new THREE.Vector3((x1 + x2) / 2, 0.4, (z1 + z2) / 2);
      const dist = Math.max(17, Math.max(x2 - x1, z2 - z1) * 2.8);
      const riktning = this._cam.position.clone().sub(this._controls.target).normalize();
      riktning.y = Math.max(riktning.y, 0.72); riktning.normalize();
      this._flyg(mal, mal.clone().addScaledVector(riktning, dist));
    }
    this._golvFarg();
    this._uppdateraChips();
    this._renderaPanel(true);
    this._ritaNu();
  }

  // flyger kameran till en plats (x, z i meter) med behållen blickriktning
  _flygTill(x, z, dist) {
    const mal = new THREE.Vector3(x, 0.4, z);
    const r = this._cam.position.clone().sub(this._controls.target).normalize();
    r.y = Math.max(r.y, 0.55); r.normalize();
    this._flyg(mal, mal.clone().addScaledVector(r, dist));
  }

  // dubbelklick/dubbeltryck: flyttar vridpunkten till det som träffades (ägaren 2026-12-06: "bara navigera runt, inte flyga in").
  // Kameran behåller avstånd och vinkel och glider i sidled, så att man sedan vrider runt just den punkten. Tillbaka tar en till vyn före.
  _centreraPa(e) {
    this._stral(e);
    const p = new THREE.Vector3();
    const hit = this._plocka(e);
    if (hit) p.copy(hit.point);
    else if (!this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -((this._vaxtG0) || 0)), p)) return;
    p.y = Math.max(0, Math.min(p.y, 3));
    const rum = this._rumVid(p.x, p.z);
    if (!this._tillbakaVy) this._tillbakaVy = { t: this._controls.target.clone(), p: this._cam.position.clone() };
    this._flyg(p, this._cam.position.clone().add(p.clone().sub(this._controls.target)));
    this._visaTillbaka(true);
    const sr = this.shadowRoot.querySelector(".nav-sr");   // skärmläsare: vad vyn vrids runt och att Tillbaka finns
    if (sr) sr.textContent = `Vyn vrids nu runt ${rum && rum.namn ? rum.namn : "punkten du valde"}. Tillbaka med knappen Tillbaka eller Backsteg.`;
  }
  _visaTillbaka(pa) { const b = this.shadowRoot && this.shadowRoot.querySelector(".tbk"); if (b) b.hidden = !pa; }
  // fn/genomvagg.js: väggen som tonats bort stoppar inte trycket
  _genomVagg(x) { const g = this._fn && this._fn.aktiva.get("genomvagg"); return !!(g && g.borta && g.borta(x)); }
  _tillbakaRensa() { this._tillbakaVy = null; this._narSenast = null; this._visaTillbaka(false); }
  _tillbaka() {
    const v = this._tillbakaVy; if (!v) return;
    this._tillbakaRensa();
    this._flyg(v.t, v.p);
    this._canvas.focus();
  }
  _zooma(f) {   // tangentbordets + och −
    const c = this._controls, off = this._cam.position.clone().sub(c.target);
    off.setLength(klamp(off.length() * f, c.minDistance, c.maxDistance));
    this._kam = null; this._cam.position.copy(c.target).add(off); c.update(); this._ritaNu();
  }

  _stangPanel(fokus) {
    queueMicrotask(() => this._flerSynk());   // gruppen släpps om inget nytt väljs (fn/flera.js)
    this._natPanel = false; if (this._natLager) this._natLager.stangd(); if (this._robotLager) this._robotLager.stangd();
    this._vald = null; this._vaxtVald = null; this._zbVald = null; this._lampVald = null; this._entVald = null;
    this._entValjer = null; this._markera("vald", null);
    this._panel.hidden = true;
    if (this._lagesrad && this._lagesrad.rumArk()) this._ark.stang({ tyst: true });   // U6b: rummets ark
    this._golvFarg();
    this._uppdateraChips();
    if (fokus) this._canvas.focus();
    this._ritaNu();
  }

  _namn(e) {
    const sp = /^(.+)#(\d+)$/.exec(e), L = sp && this._lampM && this._lampM.get(e);   // en av flera spotar (fn/spotar3d.js)
    if (sp) return `${this._namn(sp[1])}, spot ${sp[2]}${L && L.spot ? " av " + L.spot.n : ""}`;
    const x = this._stat(e);
    return (x && x.attributes && x.attributes.friendly_name) || e.split(".")[1].replace(/_/g, " ");
  }

  _renderaPanel(fokusera) { if (this._lagesrad) this._lagesrad.visa(fokusera); }   // U6b: rummets ark (fn/lagesrad.js)

  _panelKlick(e) {
    if (this._langtryckat) { this._langtryckat = false; if (e.detail) return; }
    const b = e.target.closest("button[data-act]");
    if (!b) return;
    const act = b.dataset.act, ent = b.dataset.e;
    if (act === "stang") this._stangPanel(true);
    else if (act === "vflytt") this._vaxtSteg(b.dataset.d);
    else if (act === "zflytt") this._zbSteg(b.dataset.d);
    else if (act === "znat") { if (this._zbNat) this._zbNat.panelKlick(b); }
    else if (act === "nat") { if (this._natLager) this._natLager.panelKlick(b); }
    else if (act === "robot") { if (this._robotLager) this._robotLager.panelKlick(b); }
    else if (act === "dolj") this._doldKlick(b);   // fn/dolda.js
    else if (act === "vbort") this._vaxtBort(b.dataset.id, b.dataset.namn);
    else if (act === "lflytt") this._lampSteg(b.dataset.d);
    else if (act === "lreset") this._lampNollstall();
    else if (act === "lrikt") this._lampRiktSteg(b.dataset.d);   // LJN-23 (fn/lampor3d.js)
    else if (act === "lljus") this._lampLjusSteg(b.dataset.d);   // N9 L1 (fn/lampor3d.js + fn/ljusdata.js)
    else if (act === "llage") this._lampSattLage(b.dataset.l);   // #26 steg 1 (fn/lampor3d.js + fn/placering.js)
    else if (act === "lhojd") this._lampSattHojd();
    else if (act === "lmfam" || act === "lmlangd") this._lampModAkt(b);   // 29b2 (fn/lampor3d.js + fn/lampmodeller.js)
    else if (act === "eflytt") this._entSteg(b.dataset.d);
    else if (act === "ereset") this._entNollstall();
    else if (act === "elage") this._entSattLage(b.dataset.l);   // #26 steg 2 (fn/enheter3d.js + fn/sensorplats.js)
    else if (act === "ehojd") this._entSattHojd();
    else if (act === "enasta") this._entNasta();
    else if (act === "evalj") { this._entValjer = this._entVald; this._meddelande("Tryck på föremålet som sensorn sitter på (Esc avbryter)."); }
    else if (act === "elossa") this._entKoppla(this._entVald, null);
    else if (act === "nspara") this._namnSpara(this._panel.querySelector("#nnamn").value);
    else if (act === "nater") this._namnSpara("");
    else if (act === "toggle") this._styr.vaxla(ent);
    else if (act === "info") this._moreInfo(ent);
    else if (act === "meny") this._meny.oppna(ent);
    else if (act === "alla") {
      const g = this._gruppData(this._vald);
      this._styr.satt(g.ljus, !g.ljus.some((e2) => this._pa(e2)), { namn: g.namn, angra: true });
    }
  }

  // profilens spärr (PLAN-3D fas 6): barnvakt/barn styr inte lås, kameror, larm eller portar och öppnar inte deras more-info
  // behörighet (GENOMGANG #7): det ENDA stället som läser HA:s admin-flagga och profilens spärr – moduler (fn/*, tvilling.js) frågar kortet
  arAdmin() { const h = this._hassLive || this._hass; return !!(h && h.user && h.user.is_admin); }
  // husets namn och filnamn (GENOMGANG #15): YAML `namn:` före hus.json `namn`; inget ortnamn hårdkodat i kortet eller fn/*
  husNamn() { return String((this._config && this._config.namn) || (this._data && this._data.namn) || "Huset"); }
  filnamn(del) { const s = this.husNamn().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); return (s || "huset") + "-" + del; }
  _vaxtUrl() { return (this._config && this._config.vaxter_url) || VAXT_URL; }   // YAML `vaxter_url:` för ett annat hus än originalhusets mapp
  profilTillater(ent) { return !this._fn || this._fn.tillats(ent); }
  _barnlage() { return !!this._fn && this._fn.profil() === "barn"; }
  _sparrMedd() {
    this._meddelande(this._fn && this._fn.bara() ? "Den här skärmen visar bara huset. Den styr ingenting." : this._fn && this._fn.profil() === "barn" ? "Det här styr en vuxen. Du kan tända och släcka i ditt rum." : "Lås, kameror och portar styrs inte i barnvaktsläget.");
    clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), 3500);
  }
  _anrop(dom, tjanst, entity_id, extra) {
    return this._styr.tjanst(dom, tjanst, entity_id, extra);   // U5: spärrar, bekräftelse och fel på ett ställe
  }

  _moreInfo(entityId) {
    if ((this._fn && this._fn.bara()) || !this.profilTillater(entityId)) return this._sparrMedd();   // HA:s ruta kan styra
    const tid = this._styr.tidsresa();   // Tidsresa: HA:s more-info-ruta styr på riktigt och visar nu – kortets egen panel i stället
    if (this._hass && (this._hass.demo || tid)) {   // utan HA finns ingen more-info-ruta: visa kortets egen panel i stället för att inget händer
      if (this._entMesh && this._entMesh.has(entityId)) return this._visaEnt(entityId);
      const g = this._data && this._data.rumgrupper.find((q) => q.ljus.includes(entityId));
      if (g && this._vald !== g.id) return this._valjGrupp(g.id, true);
      if (tid) { this._styr.sparrad(entityId); return; }   // vyns spärr säger "tryck Nu för att styra"
    }
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }

  // långt tryck på en lamprad öppnar HA:s more-info
  _langtryckStart(e) {
    this._langtryckat = false;
    const kn = e.target.closest("button"); if (kn && !kn.classList.contains("sg-brytare")) return;
    const rad = e.target.closest(".lamp");
    if (!rad) return;
    clearTimeout(this._ltTimer);
    this._ltTimer = setTimeout(() => { this._langtryckat = true; this._meny.oppna(rad.dataset.e); }, LANGTRYCK_MS);
  }
  _langtryckStopp() { clearTimeout(this._ltTimer); }

  // ---------- växter (lager, av/på) ----------
  // Växtregistret och lägena ur HA via vaxtdata.js (samma som trädgårdskartan sg-vaxter-karta), tomtgränsen och
  // gräsklipparens undantag ur vaxter.json. Ändringar från kartan eller en annan skärm följs live medan lagret är på. Samma färger per kategori som kartan. x = modellens x (öst), z = modellens y (syd).
  async _vaxter(pa, tyst) {
    this._vaxtPa = pa;
    try { localStorage.setItem(VAXT_LS, pa ? "1" : "0"); } catch (e) {}
    const b = this.shadowRoot && this.shadowRoot.querySelector(".vxk");
    if (b) { b.setAttribute("aria-pressed", String(pa)); b.setAttribute("aria-busy", "false"); }
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) fb.hidden = !(pa && this.arAdmin());
    if (!pa) {
      this._vaxtSlutaFolja();
      this._vaxtFlyttLage(false);
      if (this._vaxtGrupp) this._vaxtGrupp.visible = false;
      this._alltidUppdatera(); this._statikBygg();
      if (this._vaxtVald) this._stangPanel(false);
      this._etikett(); this._ritaNu();
      return;
    }
    if (!this._scen) return;
    if (b) b.setAttribute("aria-busy", "true");
    let data, pos = {};
    try {
      this._D = this._D || await import(VAXT_MODUL);
      const r = await this._D.ladda(this._hass, this._vaxtUrl());
      data = { ...(r.fil || {}), vaxter: r.vaxter }; pos = r.pos;
    } catch (e) {
      if (b) b.setAttribute("aria-busy", "false");
      if (!tyst) this._meddelande("Kunde inte läsa växtlistan.");
      setTimeout(() => this._meddelande(""), 3000);
      return;
    }
    if (b) b.setAttribute("aria-busy", "false");
    if (!this._scen || !this._vaxtPa) return;
    this._vaxtFil = data; this._vaxtPos = pos;
    if (this._vaxtGrupp) this._vaxtGrupp.visible = true;
    this._byggVaxter(data, pos);
    this._etikett(); this._ritaNu();
    this._vaxtFolj();
  }

  _vaxtFolj() {
    if (this._vaxtAv || !this._D) return;
    let panelOm = false;   // panelen ritas om bara när uppgifterna ändrats (inte vid flytt – fokus ska stanna kvar)
    const omBygg = (uppg) => {   // vänta tills en pågående dragning är klar
      panelOm = panelOm || !!uppg;
      clearTimeout(this._vaxtOmT);
      this._vaxtOmT = setTimeout(() => {
        if (!this._vaxtPa || !this._scen) return;
        if (this._vaxtDrag) return omBygg();
        this._byggVaxter(this._vaxtFil, this._vaxtPos);
        if (this._vaxtVald) { if (!this._vaxtData[this._vaxtVald]) this._stangPanel(false); else if (panelOm) this._visaVaxt(this._vaxtVald); }
        panelOm = false;
        this._etikett(); this._ritaNu();
      }, 250);
    };
    let forstaR = true, forstaP = true;   // första beskedet är det vi redan har
    this._vaxtAv = [
      this._D.folj(this._hass, this._D.KEY_VAXTER, (v) => { if (forstaR) { forstaR = false; return; } this._vaxtFil = { ...this._vaxtFil, vaxter: this._D.lista(v, this._vaxtFil) }; this._vaxtAlla = null; omBygg(true); }),
      this._D.folj(this._hass, this._D.KEY_POS, (v) => { if (forstaP) { forstaP = false; return; } this._vaxtPos = this._D.rensaPos(v); omBygg(); }),
    ];
  }

  _vaxtSlutaFolja() { (this._vaxtAv || []).forEach((f) => f()); this._vaxtAv = null; clearTimeout(this._vaxtOmT); }

  _byggVaxter(data, pos) {
    if (this._vaxtGrupp) {
      this._scen.remove(this._vaxtGrupp);
      this._vaxtGrupp.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const g0 = (this._data.mark && this._data.mark.niva) || 0;
    const grupp = new THREE.Group(); grupp.name = "vaxter";
    this._vaxtData = {}; this._vaxtMesh = new Map(); this._vaxtPick = [];
    this._vaxtFast = data.klipp_fast || []; this._vaxtG0 = g0;
    // tomten som mark (strax under modellens egen gräsyta, så att den bara syns där modellen slutar)
    if (data.tomtgrans && data.tomtgrans.length > 2) {
      const sh = new THREE.Shape(data.tomtgrans.map(([x, y]) => new THREE.Vector2(x, -y)));
      const geo = new THREE.ShapeGeometry(sh); geo.rotateX(-Math.PI / 2);
      const m = new THREE.MeshLambertMaterial({ color: (this._data.material.mark || { c: "#6f8f4e" }).c, side: THREE.DoubleSide });
      m.userData.basFarg = m.color.clone(); m.userData.namn = "mark";
      this._allaMat.push(m); this._arstidFarger();
      const mark = new THREE.Mesh(geo, m); mark.position.y = g0 - 0.04; mark.receiveShadow = this._niva.skuggor;
      grupp.add(mark);
      this._sno.push({ m, snow: new THREE.Color("#e6eefa") });
    }
    // ungefärliga modeller per sort (vaxt3d.js): storlek efter planteringsår (högst 4 år), kala på vintern, blom på sommaren.
    // Växter som redan finns som träd i husmodellen (hus.json -> trad[].vaxt) får bara en osynlig träffyta.
    const iModell = new Set((this._data.trad || []).map((t) => t.vaxt).filter(Boolean));
    const cache = this._vaxtCache || (this._vaxtCache = {});
    const nu = this._arstidDatum();
    for (const v of data.vaxter) {
      const p = v.id in pos ? pos[v.id] : v.gissning;
      if (!p) continue;
      const [x, z] = p;
      let del = vaxtModell(THREE, v, { ar: nu.getFullYear(), manad: nu.getMonth() + 1, cache });
      if (iModell.has(v.id)) { const hit = del.children[del.children.length - 1]; del = new THREE.Group(); del.add(hit); }
      this._alltidSkala(del, v.id);
      del.position.set(x, g0, z);
      del.traverse((o) => { if (o.isMesh) { o.castShadow = this._niva.skuggor && o.material.opacity !== 0; this._vaxtPick.push(o); } });
      grupp.add(del);
      this._vaxtData[v.id] = v; this._vaxtMesh.set(v.id, del);
    }
    for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allaMat.push(m); }
    this._vaxtGrupp = grupp;
    this._scen.add(grupp);
    this._vridTillampa();
    this._alltidUppdatera();
    this._tillamp();
  }

  // ---------- TV som lyser när den används, och musik som spelas ----------
  _byggTvMusik() {
    const d = this._data;
    this._tvDel = (d.tv || []).map((t) => {
      const meshes = t.obj.flatMap((n) => this._meshPerNamn[n] || []);
      if (!meshes.length) return null;
      const mat = new THREE.MeshBasicMaterial({ color: 0x1a1c22 });
      for (const m of meshes) m.material = mat;
      return { t, mat, pa: false };
    }).filter(Boolean);
    const g0 = (d.mark && d.mark.niva) || 0;
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const cx = cv.getContext("2d");
    const cs = getComputedStyle(this), tok = (n) => cs.getPropertyValue(n).trim();   // PR-3 (PRODUKT-I55): färgerna ur tokens (bildlägets punkt)
    cx.fillStyle = tok("--sg-bild-list"); cx.beginPath(); cx.arc(64, 64, 58, 0, 7); cx.fill();
    cx.lineWidth = 6; cx.strokeStyle = tok("--sg-bild-pa"); cx.stroke();
    cx.fillStyle = tok("--sg-bild-pa"); cx.font = "bold 78px system-ui, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("♪", 64, 70);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; this._texturer.push(tex);
    this._musikDel = (d.musik || []).map((m) => {
      const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
      const sp = new THREE.Sprite(mat); sp.scale.set(1.1, 1.1, 1); sp.position.set(m.x, (m.id === "ute" ? g0 : 0) + m.h, m.z); sp.renderOrder = 30; sp.visible = false;
      this._scen.add(sp);
      return { m, sp, pa: false };
    });
    this._tvMusik();
  }

  _tvMusik() {
    if (!this._tvDel && !this._musikDel) return;
    const igang = (e) => { const x = this._stat(e); return !!x && ["on", "playing", "paused", "buffering"].includes(x.state); };
    let andrat = false;
    for (const t of this._tvDel || []) {
      const pa = this._styr ? this._styr.tvIgang(t.t) : t.t.spelare.some(igang);   // TV-LJ: skärmen följer TV:n, inte Apple TV/Music Assistant
      if (pa !== t.pa) { t.pa = pa; t.mat.color.set(pa ? 0xcfe4ff : 0x1a1c22); andrat = true; }
    }
    for (const m of this._musikDel || []) {
      const pa = m.m.spelare.some((e) => { const x = this._stat(e); return !!x && x.state === "playing"; });
      if (pa !== m.pa) { m.pa = pa; m.sp.visible = pa; andrat = true; }
    }
    if (andrat) { this._uppdateraChips(); this._ritaNu(); }
  }

  _musikIGrupp(id) { return (this._musikDel || []).some((m) => m.pa && m.m.grupp === id); }

  // ---------- Rudolph och syrénen: bor i växtregistret, ritas alltid (även när Växter är av) på registrets läge ----------
  _alltidSkala(del, id) {   // full höjd (modellens uppgift), inte planteringsårets storlek
    const a = this._data.alltid && this._data.alltid[id];
    if (!a) return;
    const h = new THREE.Box3().setFromObject(del).getSize(new THREE.Vector3()).y;
    if (h > 0.05) del.scale.setScalar(a.hojd / h);
  }

  async _alltidStart() {
    try {
      this._D = this._D || await import(VAXT_MODUL);
      const r = await this._D.ladda(this._hass, this._vaxtUrl());
      this._alltidReg = { fil: r.fil || {}, vaxter: r.vaxter }; this._alltidPos = r.pos || {};
    } catch (e) { this._alltidReg = { fil: {}, vaxter: [] }; this._alltidPos = {}; }
    if (!this._scen) return;
    this._alltidByggModeller();
    this._alltidUppdatera();
    this._statikBygg();
    this._ritaNu();
    if (!this._alltidAv && this._D && this._D.folj) {
      this._alltidAv = this._D.folj(this._hass, this._D.KEY_POS, (v) => { this._alltidPos = this._D.rensaPos(v); this._alltidUppdatera(); if (!this._vaxtPa) this._statikBygg(); this._ritaNu(); });
    }
  }

  _alltidByggModeller() {
    if (!this._data.alltid) return;
    if (this._alltidGrupp) { this._scen.remove(this._alltidGrupp); this._alltidGrupp.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const grupp = new THREE.Group(); grupp.name = "alltid";
    this._alltidMesh = {}; this._alltidPick = [];
    const nu = this._arstidDatum(), cache = this._vaxtCache || (this._vaxtCache = {});
    for (const id of Object.keys(this._data.alltid)) {
      const a = this._data.alltid[id];
      const v = this._alltidReg.vaxter.find((q) => q.id === id) || { id, typ: a.typ, kategori: a.typ === "buske" ? "Buske" : "Träd", namn: a.namn };
      const del = vaxtModell(THREE, v, { ar: nu.getFullYear(), manad: nu.getMonth() + 1, cache });
      this._alltidSkala(del, id);
      del.traverse((o) => { if (o.isMesh) { o.castShadow = this._niva.skuggor && o.material.opacity !== 0; o.userData.alltid = id; this._alltidPick.push(o); } });
      grupp.add(del); this._alltidMesh[id] = del;
    }
    for (const [k, m] of Object.entries(cache)) if (!k.startsWith("g_") && !m.userData.reg) { m.userData.reg = true; this._allaMat.push(m); }
    this._alltidGrupp = grupp; this._scen.add(grupp);
    this._vridTillampa();
    this._tillamp();
  }

  _alltidLage(id, x0, z0) {   // [x, z]: växtlagrets markör (Växter på, även medan den dras), registrets läge, gissningen, läget när huset byggdes
    const a = this._data.alltid && this._data.alltid[id], v = this._alltidReg && this._alltidReg.vaxter.find((q) => q.id === id);
    const m = this._vaxtPa && this._vaxtMesh && this._vaxtMesh.get(id);
    if (m) return [m.position.x, m.position.z];
    const pos = this._vaxtPa && this._vaxtPos ? this._vaxtPos : this._alltidPos || {};
    return pos[id] || (v && v.gissning) || (a ? [a.x0, a.z0] : [x0, z0]);
  }

  // alla träd på tomten är kopplade till växtregistret: ALLTID-träden (hus.json alltid) ritas med växtmodellen, övriga (trad[].vaxt)
  // med husmodellens former, som flyttas hit tillsammans med fn/trad.js-formen, svajet (fn/vader.js), lamporna (folj) och t.med.
  _alltidUppdatera() {
    if (!this._data) return;
    const g0 = (this._data.mark && this._data.mark.niva) || 0, flytt = {};
    if (this._alltidGrupp) this._alltidGrupp.visible = !this._vaxtPa;   // med Växter på ritas de i växtlagret i stället
    if (this._statik) this._statik.visible = !this._vaxtPa;
    for (const id of Object.keys(this._data.alltid || {})) {
      const [x, z] = flytt[id] = this._alltidLage(id), del = this._alltidMesh && this._alltidMesh[id];
      if (del) del.position.set(x, g0, z);
    }
    const mp = this._meshPerNamn || {};
    if (!this._tradMs || this._tradMs.mp !== mp) {   // trädets egna nät, en gång per bygge
      this._tradMs = { mp, n: {} };
      for (const t of this._data.trad || []) if (t.vaxt) this._tradMs.n[t.n] = Object.entries(mp).filter(([namn]) => namn.startsWith(`trad_${t.n}_`) || (t.med || []).includes(namn)).flatMap(([, l]) => l);
    }
    for (const t of this._data.trad || []) {
      if (!t.vaxt) continue;
      const [x, z] = flytt[t.vaxt] = this._alltidLage(t.vaxt, t.x, t.z);
      for (const m of this._tradMs.n[t.n] || []) { m.position.set(x - t.x, 0, z - t.z); m.updateMatrix(); }
      const f = this._scen && this._scen.getObjectByName(`trad_${t.n}_grp`);
      if (f) f.position.set(x, 0, z);
    }
    for (const u of this._ute || []) if (u.folj && flytt[u.folj]) u.pts.position.set(flytt[u.folj][0] - u.d0[0], 0, flytt[u.folj][1] - u.d0[1]);
  }

  _plockaAlltid(e) {
    if (!this._alltidGrupp || !this._alltidGrupp.visible || !this._alltidPick || !this._alltidPick.length) return null;
    this._stral(e);
    const t = this._ray.intersectObjects(this._alltidPick, false);
    if (!t.length) return null;
    const hus = this._plocka(e);
    if (hus && hus.distance < t[0].distance - 0.05 && !/^mark_/.test(hus.object.name)) return null;
    return t[0].object.userData.alltid;
  }

  async _visaAlltid(id) {
    const a = this._data.alltid[id];
    try { const r = await this._D.ladda(this._hass, this._vaxtUrl()); this._alltidReg = { fil: r.fil || {}, vaxter: r.vaxter }; } catch (e) { this._fel("växterna", e); }
    const v = this._alltidReg.vaxter.find((q) => q.id === id) || null;
    this._vald = null; this._vaxtVald = null; this._zbVald = null; this._lampVald = null;
    this._golvFarg(); this._uppdateraChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    const namn = v ? [v.typ, v.namn].filter(Boolean).join(" ") : a.namn;
    this._panel.setAttribute("aria-label", namn);
    this._panel.innerHTML = `${phHtml(esc(namn))}
      <div class="vx"><dl>${v ? rad("Kategori", v.kategori) + rad("Latin", v.latin) + rad("Platsbeskrivning", v.plats) + rad("Bra att veta", v.bra) + rad("Planterad", v.planterad) : rad("Växtlistan", "Hittades inte")}
      ${rad("Flytta", VXF)}</dl></div>
      ${this._lampRader(a.lampor || [])}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }

  _plockaVaxt(e) {
    if (!this._vaxtPa || !this._vaxtPick || !this._vaxtPick.length || !this._cam) return null;
    this._stral(e);
    const t = this._ray.intersectObjects(this._vaxtPick, false);
    if (!t.length) return null;
    // huset får inte skymmas bort: en vägg/ett tak närmare kameran vinner
    const hus = this._plocka(e);
    if (hus && hus.distance < t[0].distance - 0.05 && !/^mark_/.test(hus.object.name)) return null;
    return t[0].object.userData.vaxt;
  }

  _visaVaxt(id) {
    const v = this._vaxtData && this._vaxtData[id];
    if (!v) return;
    this._vald = null; this._vaxtVald = id;
    this._golvFarg(); this._uppdateraChips();
    const rad = (t, d) => (d ? `<dt>${t}</dt><dd>${esc(d)}</dd>` : "");
    const namn = [v.typ, v.namn].filter(Boolean).join(" ") || v.id;
    this._panel.setAttribute("aria-label", namn);
    this._panel.innerHTML = `${phHtml(esc(namn))}
      ${this._vaxtFlytt ? this._finHtml("vaxt", id, "Flytta växten", 'data-act="vflytt"', "Dra växten längs marken, eller använd pilarna och måtten. Släpps den nära en av gräsklipparens ringar fästs den där.") : ""}
      <div class="vx"><dl>${rad("Kategori", v.kategori)}${rad("Latin", v.latin)}${rad("Platsbeskrivning", v.plats)}${rad("Bra att veta", v.bra)}${rad("Övrigt", v.ovrigt)}${rad("Planterad", v.planterad)}</dl></div>
      ${this._vaxtBortKnapp(id, namn)}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }

  // ---------- flytta växter i 3D (samma lagring som kartan: frontend system data sg_vaxt_pos) ----------
  _vaxtFlyttLage(pa) {
    if (pa && this._lage) this._lage.oppnar("placera-vaxter");   // U6a: ett verktyg i taget
    this._vaxtFlytt = !!pa;
    const fb = this.shadowRoot && this.shadowRoot.querySelector(".vxf");
    if (fb) { fb.setAttribute("aria-pressed", String(this._vaxtFlytt)); fb.textContent = this._vaxtFlytt ? "Klar med växterna" : "Flytta växter"; }
    if (this._canvas) this._canvas.style.cursor = "";
    if (this._vaxtVald) this._visaVaxt(this._vaxtVald);
    else if (pa) this._meddelande("Tryck på en växt och dra den, eller använd pilarna i panelen.");
    if (pa) setTimeout(() => this._meddelande(""), 3500);
  }

  _markPunkt(e, hojd) {   // var på marken (höjd g0, eller angiven höjd) pekaren pekar
    this._stral(e);
    const p = new THREE.Vector3();
    const y = hojd == null ? (this._vaxtG0 || 0) : hojd;
    return this._ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), p) ? p : null;
  }

  _vaxtFasta(x, z) {   // närmaste av gräsklipparens undantag inom 0,6 m
    let bast = null, d = 0.6;
    for (const q of this._vaxtFast || []) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < d) { d = e; bast = q; } }
    return bast;
  }

  _fastVisa(f) {   // FX-a: växten fäster mot klippundantaget bara med synlig markering
    if (!f) { if (this._fastRing && this._fastRing.visible) { this._fastRing.visible = false; this._meddelande(""); this._ritaNu(); } return; }
    if (!this._fastRing) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: 0xffd400, depthTest: false, transparent: true, toneMapped: false }));
      m.rotation.x = Math.PI / 2; m.renderOrder = 31; m.name = "markering"; this._fastRing = m;
    }
    if (this._fastRing.parent !== this._scen) this._scen.add(this._fastRing);
    if (!this._fastRing.visible || this._fastRing.userData.f !== f) this._meddelande("Fäster mot klippundantaget. Håll Alt för att släppa fritt.");
    this._fastRing.userData.f = f; this._fastRing.visible = true;
    this._fastRing.position.set(f[0], (this._vaxtG0 || 0) + 0.06, f[1]);
  }

  _vaxtLyssna() {   // fångar pekaren före OrbitControls när en växt dras
    const c = this._canvas; this._pekInit(c);   // meny och två fingrar (fn/pek.js)
    c.addEventListener("pointerdown", (e) => {
      const pa = this._vaxtDrag; let id = null, typ = null;
      if (this._slingE && this._slingTryck(e)) return;   // fn/slinga.js
      if (this._handDrag || this._flerStaller) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      if (pa && pa.pid !== e.pointerId && !e.isPrimary) {   // ett andra finger: lägg tillbaka saken och vänta tills fingrarna lyfts
        e.stopImmediatePropagation(); e.preventDefault(); if (!pa.dod) { this._valjAvbryt(); if (pa.fore && !this._pekT) this._pekTva({ id: pa.pid, x: pa.nx == null ? pa.sx : pa.nx, y: pa.ny == null ? pa.sy : pa.ny }, { id: e.pointerId, x: e.clientX, y: e.clientY }, pa.fore.y || 0); this._vaxtDrag = { ...pa, flyttad: false, dod: true, vant: null }; } return;
      }
      if (pa) this._valjAvbryt();   // ett drag som aldrig fick sitt slut
      if (this._vaxtFlytt && this._vaxtPa && (id = this._plockaVaxt(e))) typ = "vaxt";
      else if (this._zbFlytt && this._zbPa && (id = this._plockaZb(e))) typ = "zb";
      else if (this._natLager && ((this._natLager.flytt && (id = this._natLager.plocka(e))) || (this._natLager.prov && (id = this._natLager.plocka(e, "prov"))))) typ = "nat";
      else if (this._lampFlytt && (id = this._plockaLamp(e))) typ = "lamp";
      else if (this._entFlytt && (id = this._plockaEnt(e))) typ = "ent";
      if (!typ) { if (this._flerRuta(e)) { e.stopImmediatePropagation(); e.preventDefault(); } return; }
      e.stopImmediatePropagation(); e.preventDefault();
      if (this._flyttAlla && this._flytt && this._flytt.mobelSlapp && !this._flytt.mobelSlapp()) return;   // NAV-N4d: en möbel med osparade ändringar går före
      if (this._flerTryck(e, typ, id)) { this._vaxtDrag = { id, typ, pid: e.pointerId, dod: true, fore: null }; try { c.setPointerCapture(e.pointerId); } catch (x) {} return; }
      const medForr = !!(this._flerPa && this._flerIds() && this._fler.ids.has(id));
      this._meddelande("");   // tipset har gjort sitt och skulle ligga över panelen
      this._vaxtDrag = { id, typ, pid: e.pointerId, flyttad: false, sx: e.clientX, sy: e.clientY, fore: this._angraPos(typ, id), vant: this._sparVanta(id), last: this._arLast(typ, id) };
      try { c.setPointerCapture(e.pointerId); } catch (x) {}
      if (typ === "nat") this._natLager.visa(id); else if (typ === "vaxt") this._visaVaxt(id); else if (typ === "lamp") this._visaLamp(id); else if (typ === "ent") this._visaEnt(id); else this._visaZb(id);
      this._vaxtDrag.fler = this._flerFore(); this._vaxtDrag.medForr = medForr; { const d = this._vaxtDrag; this._pekHall(e, () => this._vaxtDrag === d && !d.igang && !d.dod, () => { d.dod = true; d.vant(); }); }   // flera valda flyttas tillsammans (fn/flera.js)
    }, { capture: true });
    c.addEventListener("pointermove", (e) => {
      const d = this._vaxtDrag;
      if (!d) { if (e.pointerType === "mouse" && !e.buttons) { let t = null; const h = (this._vaxtFlytt && this._vaxtPa && (t = "vaxt") && this._plockaVaxt(e)) || (this._zbFlytt && this._zbPa && (t = "zb") && this._plockaZb(e)) || (this._lampFlytt && (t = "lamp") && this._plockaLamp(e)) || (this._entFlytt && (t = "ent") && this._plockaEnt(e));   // NAV-N4d: alla sorter som är på
          if (this._vaxtFlytt || this._zbFlytt || this._lampFlytt || this._entFlytt) { const g = h ? "grab" : ""; if (c.style.cursor !== g) c.style.cursor = g; this._flyttHover(t, h || null); } else if (this._flyttHov) this._flyttHover(); } return; }
      if (this._flyttHov) this._flyttHover();   // under dragningen: bara det valda markeras
      e.stopImmediatePropagation();
      if (d.pid === e.pointerId) { d.nx = e.clientX; d.ny = e.clientY; }
      if (d.dod || d.pid !== e.pointerId || !this._valjRort(d, e)) return;
      if (d.last) { d.dod = true; d.vant(); this._lasStopp(d.typ, d.id); return; }   // ett tryck flyttar ingenting
      if (d.typ === "nat") {
        const p = this._markPunkt(e, this._natLager.hojd(d.id));
        if (p) { this._natLager.dra(d.id, p); this._finVisa("nat", d.id); d.flyttad = true; if (d.fler) this._flerDra(d); c.style.cursor = "grabbing"; this._ritaNu(); }
        return;
      }
      if (d.typ === "lamp") {
        const L = this._lampM.get(d.id), p = L && this._markPunkt(e, L.mark ? L.mark.position.y : L.c0.y);
        if (p && L.ute && !L.enkel) {   // en slinga kan tas var som helst: den hoppar inte så att mitten hamnar under pekaren
          if (!d.grepp) { const q = this._markPunkt({ clientX: d.sx, clientY: d.sy }, L.mark.position.y) || p, o = L.meshes[0].position; d.grepp = [q.x - L.c0.x - o.x, q.z - L.c0.z - o.z]; }
          p.x -= d.grepp[0]; p.z -= d.grepp[1];
        }
        if (p) { this._lampSatt(d.id, p.x, p.z); this._finVisa("lamp", d.id); d.flyttad = true; if (d.fler) this._flerDra(d); c.style.cursor = "grabbing"; this._ritaNu(); }
        return;
      }
      const del = d.typ === "zb" ? this._zbMesh.get(d.id) : d.typ === "ent" ? this._entMesh.get(d.id) : this._vaxtMesh.get(d.id), h = (d.typ === "zb" || d.typ === "ent") && del ? del.userData.y : null, p = this._markPunkt(e, h);   // enheten dras i sin egen höjd
      if (!p || !del) return;
      if (!d.grepp) { const q = this._markPunkt({ clientX: d.sx, clientY: d.sy }, h) || p; d.grepp = [q.x - del.position.x, q.z - del.position.z]; }   // FX-a: saken hoppar inte till pekaren
      p.x -= d.grepp[0]; p.z -= d.grepp[1];
      if (d.typ === "vaxt") { const f = this._snappNu(e) && !d.fler && this._vaxtFasta(p.x, p.z); if (f) { p.x = f[0]; p.z = f[1]; } d.fastnad = !!f; this._fastVisa(f || null); }
      del.position.x = p.x; del.position.z = p.z; this._finVisa(d.typ, d.id); d.flyttad = true; if (d.fler) this._flerDra(d); c.style.cursor = "grabbing";
      if (d.typ === "vaxt") this._alltidUppdatera();   // kopplade modellträd och deras lampor följer med medan man drar
      this._ritaNu();
    }, { capture: true });
    const slut = (e) => {
      const d = this._vaxtDrag;
      if (!d) return;
      e.stopImmediatePropagation(); if (d.pid !== e.pointerId) return;
      this._fastVisa(null);
      if (d.dod) { this._vaxtDrag = null; return; }
      if (e.type === "pointercancel") return this._valjAvbryt();   // systemet tog över pekaren: spara inte ett halvt drag
      if (d.fler && d.flyttad) { this._vaxtDrag = null; c.style.cursor = ""; d.vant(); if (this._finEl) this._finEl.hidden = true; this._flerSpara(d.fler, "Flyttade"); return; }
      if (d.medForr) { this._vaxtDrag = null; d.vant(); return this._flerVaxla(d.typ, d.id); }   // Välj flera: ett tryck på en vald tar bort den
      this._vaxtDrag = null; c.style.cursor = ""; d.vant(d.flyttad ? [d.typ, d.typ + "vrid"].filter((x) => x !== "lampvrid") : []);
      if (d.flyttad && !(d.typ === "ent" && (this._entMesh.get(d.id) || { userData: {} }).userData.plats === "kopplad")) this._angraNotera(d.typ, d.id, d.fore);   // en kopplad symbol flyttas inte
      if (d.flyttad) this._finVisa(d.typ, d.id);   // FX-b: alla mått efter släpp
      if (d.flyttad) { if (d.typ === "nat") this._natLager.spara(d.id); else if (d.typ === "ent") this._entSpara(d.id, this._snappNu(e)); else if (d.typ === "zb") this._zbSpara(d.id); else if (d.typ === "lamp") this._lampSpara(d.id); else this._vaxtSpara(d.id, d.fastnad); }
    };
    c.addEventListener("pointerup", slut, { capture: true });
    c.addEventListener("pointercancel", slut, { capture: true });
    c.addEventListener("keydown", (e) => {   // + / − zoomar, Backsteg = tillbaka (PLAN-3D fas 3c; pilarna panorerar via OrbitControls)
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "−") { e.preventDefault(); this._zooma(e.key === "-" || e.key === "−" ? 1.25 : 0.8); }
      else if (e.key === "Backspace" && this._tillbakaVy) { e.preventDefault(); this._tillbaka(); }
    });
    c.addEventListener("keydown", (e) => {
      const map = { ArrowUp: "fram", ArrowDown: "bak", ArrowLeft: "vanster", ArrowRight: "hoger" };
      if (!map[e.key]) return;
      if (this._zbFlytt && this._zbVald) { e.stopImmediatePropagation(); e.preventDefault(); return this._zbSteg(map[e.key]); }
      if (this._natLager && ((this._natLager.flytt && this._natLager.vald && this._natLager.vald !== "prov") || (this._natLager.prov && this._natLager.vald === "prov"))) { e.stopImmediatePropagation(); e.preventDefault(); return this._natLager.steg(map[e.key]); }
      if (this._lampFlytt && this._lampVald) { e.stopImmediatePropagation(); e.preventDefault(); return this._lampSteg(map[e.key]); }
      if (this._entFlytt && this._entVald) { e.stopImmediatePropagation(); e.preventDefault(); if (e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (this._flerIds() || this._entKanVrida())) return this._valjVrid(e.key === "ArrowLeft" ? -15 : 15); return this._entSteg(map[e.key]); }
      if (!this._vaxtFlytt || !this._vaxtVald) return;
      e.stopImmediatePropagation(); e.preventDefault();
      this._vaxtSteg(map[e.key]);
    }, { capture: true });
  }

  _riktning(riktning) {   // enhetsvektor på marken relativt kameran
    const f = this._controls.target.clone().sub(this._cam.position); f.y = 0;
    if (f.lengthSq() < 1e-6) f.set(0, 0, -1);
    f.normalize();
    const h = new THREE.Vector3(-f.z, 0, f.x);
    return { fram: f, bak: f.clone().negate(), hoger: h, vanster: h.clone().negate() }[riktning];
  }

  // ---------- Ångra och Gör om: fn/redigera.js (fas R1) ----------

  _vaxtSteg(riktning) {   // ett steg längs väggarna, sett från kameran
    const id = this._vaxtVald, del = this._vaxtMesh && this._vaxtMesh.get(id);
    if (!del) return;
    this._angraSteg("vaxt", id);
    del.position.addScaledVector(this._finRikt(riktning), this._finSteg()); this._finVisa("vaxt", this._vaxtVald);
    this._alltidUppdatera(); this._ritaNu();
    this._sparSen("vaxt", id, () => this._vaxtSpara(id, false));
  }

  async _vaxtSpara(id, fast) {
    const del = this._vaxtMesh.get(id);
    if (!del || !this._hass) return;
    const f = fast && this._vaxtFasta(del.position.x, del.position.z);
    if (f) { del.position.x = f[0]; del.position.z = f[1]; this._ritaNu(); }
    const r2 = (x) => Math.round(x * 100) / 100;
    let txt;
    try {   // läser om först så att en samtidig ändring från kartan inte skrivs över (vaxtdata.js)
      this._vaxtPos = await this._vaxtSkrivPos(id, [r2(del.position.x), r2(del.position.z)]);
      txt = f ? "Sparat – fäst vid ett av gräsklipparens undantag." : "Sparat.";
    } catch (e) { txt = "Kunde inte spara. Försök igen."; }
    this._alltidUppdatera(); this._ritaNu();
    const p = this._panel.querySelector(".sam");
    if (p) p.textContent = txt; else { this._meddelande(txt); setTimeout(() => this._meddelande(""), 2500); }
    return txt.startsWith("Sparat");
  }

  // ---------- träden i modellen: namn, växtinfo (Excel) och lampor ----------
  _lampRader(ents) {
    return ents.filter((e) => this._stat(e)).map((e) => {
      const pa = this._pa(e), n = esc(this._namn(e));
      return `<div class="lamp sg-rad" data-e="${e}"><span class="namn sg-namn">${n}</span>
        <button type="button" class="${pa ? "pa" : ""}" data-act="toggle" data-e="${e}" data-key="t-${e}" aria-pressed="${pa}" aria-label="${n}, ${pa ? "tänd" : "släckt"}. Växla">${pa ? "På" : "Av"}</button>
        <button type="button" class="info" data-act="info" data-e="${e}" data-key="i-${e}" aria-label="Mer information om ${n}">⋯</button></div>`;
    }).join("");
  }

  async _visaTrad(n) {
    const t = (this._data.trad || []).find((x) => x.n === n);   // n = trädets nummer (trad_<n>_), inte platsen i listan (borttagna träd lämnar luckor)
    if (!t) return;
    let v = null;
    if (t.vaxt) {
      if (!this._vaxtAlla) {
        try { this._D = this._D || await import(VAXT_MODUL); this._vaxtAlla = (await this._D.ladda(this._hass, this._vaxtUrl())).vaxter; } catch (e) { this._vaxtAlla = []; }
      }
      v = this._vaxtAlla.find((x) => x.id === t.vaxt) || null;
    }
    this._vald = null; this._vaxtVald = null; this._zbVald = null; this._lampVald = null;
    this._golvFarg(); this._uppdateraChips();
    const rad = (k, d) => (d ? `<dt>${k}</dt><dd>${esc(d)}</dd>` : "");
    await this._namnLas();
    // nyckel = modellens namn; flera träd med samma namn (två "Ungt träd vid uppfarten") får "#<ordning bland dem>" så att bara det valda döps om
    const samma = (this._data.trad || []).filter((x) => x.namn === t.namn);
    const nyckel = "trad:" + t.namn + (samma.length > 1 ? "#" + (samma.indexOf(t) + 1) : "");
    const eget = NAMN[nyckel], std = v ? [v.typ, v.namn].filter(Boolean).join(" ") : t.namn, namn = eget || std;
    const admin = this.arAdmin();
    this._namnMal = { nyckel, aterVisa: () => this._visaTrad(n), std };
    this._panel.setAttribute("aria-label", namn);
    this._panel.innerHTML = `${phHtml(esc(namn))}
      <div class="vx"><dl>${v ? rad("Kategori", v.kategori) + rad("Latin", v.latin) + rad("Platsbeskrivning", v.plats) + rad("Bra att veta", v.bra) + rad("Planterad", v.planterad)
          + rad("Flytta", VXF)
        : rad("Höjd i modellen", String(t.hojd).replace(".", ",") + " m") + rad("Växtlistan", "Finns inte i Excel-listan")}${eget ? rad("Namn i modellen", t.namn) : ""}</dl></div>
      ${this._lampRader(t.lampor || [])}${admin ? this._namnRuta(namn, !!eget) : ""}`;
    this._panel.hidden = false;
    this._panel.querySelector(".x").focus({ preventScroll: true });
    this._ritaNu();
  }

  // ---------- Zigbee-enheterna i 3D: fn/zigbee3d.js (GENOMGANG #16) ----------
  // ---------- lamporna i 3D (armaturer, flytta, spara, glöd, ljus): fn/lampor3d.js (GENOMGANG #16) ----------
  // ---------- enhetssymbolerna (Visa:-lagren, _ent*): fn/enheter3d.js (GENOMGANG #16) ----------
  _rumVid(x, z) { return (this._data.rum || []).find((r) => r.box && x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]) || null; }
  // föremål som bara finns under en säsong (hus.json "sasong"): klipparen står inte på laddstationen utanför klippsäsongen.
  // Läses om varannan minut, så att en väggplatta som står på i veckor byter av sig själv.
  _sasongTillamp() {
    const s = this._data && this._data.sasong; if (!s || !this._meshPerNamn) return;
    const vinter = utanforKlippsasong(this._config.klippsasong, this._arstidDatum());
    let andrat = false;
    for (const n of s.klippsasong || []) for (const m of this._meshPerNamn[n] || []) if (m.visible === vinter) { m.visible = !vinter; andrat = true; }
    for (const p of Object.values(s.perioder || {})) {   // t.ex. sommarmöblerna: dolda utanför sina månader (osynligt går inte att trycka på)
      const ute = utanforKlippsasong(p.man, this._arstidDatum());
      for (const n of p.namn || []) for (const m of this._meshPerNamn[n] || []) if (m.visible === ute) { m.visible = !ute; andrat = true; }
    }
    if (andrat) this._ritaNu();
  }
  _iRum(x, z) { return !!this._rumVid(x, z); }
  _starI(x, z, areaId) {   // rummet där något står, bara om det inte är HA-områdets rum (samma uppgift två gånger är brus)
    const r = this._rumVid(x, z); if (!r) return "";
    const omr = (this._data.omraden || {})[areaId], g = this._data.rumgrupper.find((q) => q.rum.includes(r.id));
    if (omr && (omr === r.id || (g && g.rum.includes(omr)))) return "";
    return String(r.namn).replace(/\s*\(.*\)$/, "");
  }

  // ---------- husritaren (GENOMGANG #6, fn/planbygge.js + fn/ritare.js) ----------
  // ritat hus (sg_planritning.anvand) i stället för hus.json – annars hus.json med egna rumsnamn (sg_namn) och områden (planens omraden)
  async _modellVal(bas) {
    if (this._demoLaddar) await this._demoLaddar;
    for (let i = 0; i < 30 && !this._kallaObj && !this._hass; i++) await new Promise((ok) => setTimeout(ok, 100));   // HA ger hass strax efter start
    let plan = null;
    try { plan = normPlan(await this._lasa(PLAN_NYCKEL)); } catch (e) { if (this._hass || this._kallaObj) this._fel("husritningen", e); }
    this._plan = plan;
    try { await this._namnLas(true); } catch (e) {}
    let d = null;
    if (planAnvands(plan)) {
      try { const c = (this._hass && this._hass.config) || {}; d = byggHus(plan, { lat: c.latitude, lon: c.longitude }); }
      catch (e) { this._fel("det ritade huset", e); this._meddelande("Det ritade huset gick inte att bygga – modellen visas i stället."); }
    }
    if (!d && !bas && this._utanHus) {   // beta (10-minutersprovet): inget hus ritat än → exempelhuset + vägen vidare, aldrig ett fel
      const p = normPlan(await (await fetch(MODELL_URL.replace("/hus.json", "/demohus/lagenhet-2rok.json"))).json()); p.anvand = true; d = byggHus(p, {});
    }
    return this._fmLager(d || rumAndringar(bas, NAMN, plan && plan.omraden));
  }
  // #27: föremålen som lagts till, bytts ut eller dolts i kortet (sg_foremal) läggs på modellen innan scenen byggs (fn/byggsats.js)
  async _fmLager(d) {
    let v = {};
    try { v = (await this._lasa(FM_NYCKEL)) || {}; } catch (e) { if (this._hass || this._kallaObj) this._fel("föremålen", e); }
    this._fmLagring = v;
    try { const r = lagerPa(d, v); FM_NAMN = Object.assign({}, d && d.mobelnamn, r.namn); this._fmDolda = r.dolda; this._fmFlyttade = r.flyttade || {}; return r.d; }
    catch (e) { console.error("sg-hus-3d: föremålen", e); FM_NAMN = {}; this._fmDolda = new Set(); this._fmFlyttade = {}; return d; }
  }
  // namnen ändrade (här, på en annan skärm eller i ritaren): modellens rum, kortets kopior och rumsknapparna följer med
  _rumNamnUppd() {
    const d = this._data; if (!d || !d.rumgrupper) return;
    if (!d.ritad) rumAndringar(d, NAMN, this._plan && this._plan.omraden);
    for (const r of this._rum || []) { const o = d.rum.find((q) => q.id === r.id); if (o) r.namn = o.namn; }
    for (const g of d.rumgrupper) { const nm = this._chips && this._chips[g.id] && this._chips[g.id].querySelector(".nm"); satt(nm, g.namn); }
  }
  async _byggOm() {   // byte mellan ritat hus och hus.json: hela scenen byggs om på en ny canvas (som _kvalByt)
    this._stopp();
    this._nyCanvas();
    await this._start();
  }

  // ---------- egna namn (admin): sparas i HA "sg_namn", gäller alla skärmar ----------
  async _namnLas(tvinga) {
    if (!tvinga && this._namnT && performance.now() - this._namnT < 120000) return;   // läs om varannan minut: namn ändrade på en annan skärm syns utan omladdning
    try { const r = await this._lasa(NAMN_KEY); NAMN = r || {}; this._namnT = performance.now(); this._rumNamnUppd(); } catch (e) { this._fel("namnen", e); }
  }
  _namnRuta(namn, eget) {
    return `<div class="kopp"><label for="nnamn">Byt namn:</label><input id="nnamn" maxlength="60" value="${esc(namn)}" autocomplete="off" data-key="nn">
      <button type="button" class="alla" data-act="nspara" data-key="ns">Spara namnet</button>${eget ? `<button type="button" class="alla" data-act="nater" data-key="na">Återställ modellens namn</button>` : ""}
      <p class="sam" role="status" aria-live="polite">${esc(this._namnMed || "")}</p></div>`;
  }
  async _namnSpara(namn) {
    const m = this._namnMal; if (!m || !this._hass) return;
    namn = String(namn || "").trim().slice(0, 60);
    try {
      NAMN = await this._andra(NAMN_KEY, (v) => { if (namn && namn !== m.std) v[m.nyckel] = namn; else delete v[m.nyckel]; });
      this._namnMed = namn && namn !== m.std ? "Namnet sparat (gäller alla skärmar)." : "Modellens namn återställt.";
    } catch (e) { this._namnMed = "Kunde inte spara namnet."; }
    await m.aterVisa(); this._namnMed = "";
    const f = this._panel.querySelector("#nnamn"); if (f) f.focus({ preventScroll: true });
  }

  // ---------- sensorer knutna till föremål + gul kontur (markering) ----------
  _objBox() {   // namn -> Box3 ur modellens rådata (många föremål slås ihop till gemensamma nät när huset ritas och har då inget eget nät)
    if (!this._objB) {
      this._objB = new Map();
      for (const o of this._data.objekt || []) {
        if (!o.n || !o.d) continue;
        const b = new THREE.Box3(), v = new THREE.Vector3();
        for (const del of o.d) for (let j = 0; j < del.p.length; j += 3) b.expandByPoint(v.set(del.p[j] / 100, del.p[j + 1] / 100, del.p[j + 2] / 100));
        if (!b.isEmpty()) this._objB.set(o.n, b);
      }
    }
    return this._objB;
  }
  _foremalBox(n) {   // världsläge: egna nät (dörrar/portar sitter i grupper som vrids), annars rådata
    const ms = this._meshPerNamn[n];
    if (ms && ms.length) { const b = new THREE.Box3(); for (const m of ms) b.union(new THREE.Box3().setFromObject(m)); if (!b.isEmpty()) return b; }
    const b = this._objBox().get(n); return b ? b.clone() : null;
  }
  _mobDolj(g, dolj) {   // #29a2: möbelns trianglar i de sammanslagna näten nollas (syns inte, träffas inte) och läggs tillbaka
    const andrade = new Set();
    for (const p of (this._mobDel && this._mobDel[g]) || []) {
      const a = p.mesh.geometry.attributes.position;
      if (dolj && !p.spar) { p.spar = a.array.slice(p.s, p.s + p.len); a.array.fill(0, p.s, p.s + p.len); andrade.add(a); }
      else if (!dolj && p.spar) { a.array.set(p.spar, p.s); p.spar = null; andrade.add(a); }
    }
    for (const a of andrade) a.needsUpdate = true;
    if (andrade.size) this._ritaNu();
  }
  _foremalNamn(n) { return foremalNamn(n); }   // för fn/-moduler (planera.js)
  // R6: altanmöbler, spaljé, insynsskydd, plattor och tujor går att ta i när de är en hel sak i hus.json "mobler"
  _ejForemal(n) { const m = this._data && this._data.mobler; return FOREMAL_EJ.test(n) && !(m && TOMTSAK.test(n) && Object.prototype.hasOwnProperty.call(m, mobelAv(this._data, n))); }
  _arForemal(n) { return !!(n && !this._ejForemal(n) && (this._meshPerNamn[n] || this._objBox().has(n))); }
  _foremalVidPunkt(p) {   // minsta föremålet vars låda ligger inom 15 cm från punkten (träff på ett sammanslaget nät)
    let bast = null, bv = Infinity;
    for (const [n, b] of this._objBox()) {
      if (b.distanceToPoint(p) > 0.15 || this._ejForemal(n)) continue;
      const s = b.getSize(new THREE.Vector3()), vol = (s.x + 0.01) * (s.y + 0.01) * (s.z + 0.01) + (n.startsWith("fm_") && s.y < 0.05 ? 1e6 : 0);   // en tillagd matta (tunn = liten volym) vinner aldrig över möbeln som står på den
      if (vol < bv) { bv = vol; bast = n; }
    }
    return bast;
  }
  _klickbartForemal(n) {
    if (!n || !this._data) return false;
    if (this._data.klickbara && this._data.klickbara[n]) return true;
    return !!(this._entKopp && Object.values(this._entKopp).includes(n));
  }
  _tomtsak(n) { const d = this._data, g = d && d.mobelnamn ? mobelAv(d, n) : null; return g && Object.prototype.hasOwnProperty.call(d.mobelnamn, g) ? g : null; }   // R6: hela saken som en del hör till
  _sakBox(n) {   // hela tomtsaken, annars föremålet
    const g = this._tomtsak(n); if (!g) return this._foremalBox(n);
    const b = new THREE.Box3(); for (const x of this._data.mobler[g] || []) { const q = this._foremalBox(x); if (q) b.union(q); } return b.isEmpty() ? this._foremalBox(n) : b;
  }
  _armNat(g) {   // armaturnät som bara består av möbelns delar (förrådets vägglampa): göms med den medan den flyttas
    const del = new Set(this._data.mobler && this._data.mobler[g]), F = new Set([...del].filter((n) => ARM_RE.test(n)).map(armFamilj));
    for (const o of F.size ? this._data.objekt : []) if (ARM_RE.test(o.n) && !del.has(o.n)) F.delete(armFamilj(o.n));
    return [...F].flatMap((f) => this._meshPerNamn[f] || []);
  }
  _foremalMitt(n) {
    const c = (this._foremalC ||= new Map());
    if (!c.has(n)) { const b = this._foremalBox(n); c.set(n, b ? b.getCenter(new THREE.Vector3()) : null); }
    return c.get(n);
  }
  _foremalNara(p, antal = 25) {   // [namn, avstånd] närmast p (på marken)
    const ut = [];
    for (const n of new Set([...Object.keys(this._meshPerNamn), ...this._objBox().keys()])) {
      if (!this._arForemal(n)) continue;
      const m = this._foremalMitt(n); if (!m) continue;
      ut.push([n, Math.hypot(m.x - p.x, m.z - p.z)]);
    }
    const sett = new Set();   // en rad per sak på tomten (närmaste delen), inte 30 ribbor
    return ut.sort((a, b) => a[1] - b[1]).filter(([n]) => { const g = this._tomtsak(n); return !g || (!sett.has(g) && !!sett.add(g)); }).slice(0, antal);
  }
  async _entKoppLas() {
    try { const r = await this._lasa(ENT_KOPP); this._entKopp = r || {}; }
    catch (e) { this._entKopp = this._entKopp || {}; }
  }
  async _entKoppla(id, obj) {   // obj = null lossar
    if (!id || !this._hass) return;
    let txt;
    this._sparGlom([id]);
    try {
      this._entKopp = await this._andra(ENT_KOPP, (k) => { if (obj) k[id] = obj; else delete k[id]; });
      if (obj) await this._entSkriv((pos) => { delete pos[id]; });   // läget följer föremålet; "Lossa" ger då automatiskt läge
      this._angraRensa((s) => !(s.typ === "ent" && s.id === id)); this._redStd("ent", id);   // äldre steg gäller läget före kopplingen
      txt = obj ? `Knuten till ${foremalNamn(obj)}.` : "Lossad. Symbolen står på sitt automatiska läge.";
    } catch (e) { console.error("sg-hus-3d: koppling", e); txt = "Kunde inte spara. Försök igen."; }
    this._meddelande("");
    for (let i = 0; this._entBygger && i < 50; i++) await new Promise((ok) => setTimeout(ok, 100));   // en pågående ombyggnad hoppar annars över vår
    this._entByggd = false; await this._entBygg(); await this._entVisa(null);
    this._visaEnt(id, txt);
    const f = this._panel.querySelector("#ekopp"); if (f) f.focus({ preventScroll: true });
  }
  // typ "hover" (muspekaren över ett klickbart föremål) eller "vald" (föremålet den valda sensorn sitter på): gul kontur som ritas ovanpå
  _markera(typ, n, ram) {
    const M = (this._mark ||= {});
    if (M[typ]) {
      this._scen && this._scen.remove(M[typ]);
      if (M[typ].userData.slang) M[typ].userData.slang();   // fn/lampmark.js
      if (M[typ].isBox3Helper || M[typ].type === "Box3Helper") { M[typ].geometry.dispose(); M[typ].material.dispose(); }   // konturens kanter är cachade och delas, ramen är ny varje gång
      M[typ] = null;
    }
    if (ram && ram.isObject3D) { if (this._scen) { this._scen.add(ram); M[typ] = ram; } this._ritaNu(); return; }
    if (!n && ram && this._scen) n = " ram";
    if (n && this._scen && (ram || (!this._meshPerNamn[n] && this._objBox().has(n)))) {   // sammanslaget föremål/ljuspunkt: ram runt lådan
      const h = new THREE.Box3Helper(ram || this._objBox().get(n).clone().expandByScalar(0.03), 0xffd27a);
      h.material.depthTest = false; h.material.transparent = true; h.material.toneMapped = false; h.renderOrder = 30; h.name = "markering";
      this._scen.add(h); M[typ] = h;
    } else if (n && this._scen && this._meshPerNamn[n]) {
      const g = new THREE.Group(); g.name = "markering";
      const km = (this._kantMat ||= {});
      km[typ] ||= new THREE.LineBasicMaterial({ color: typ === "vald" ? 0xffd27a : 0xffe7a8, depthTest: false, transparent: true, toneMapped: false });
      const kanter = (this._kanter ||= new WeakMap());
      this._scen.updateMatrixWorld(true);
      for (const m of this._meshPerNamn[n]) {
        if (!m.geometry || m.isInstancedMesh) continue;
        if (!kanter.has(m.geometry)) kanter.set(m.geometry, new THREE.EdgesGeometry(m.geometry, 25));
        const l = new THREE.LineSegments(kanter.get(m.geometry), km[typ]);
        l.matrixAutoUpdate = false; l.matrix.copy(m.matrixWorld); l.renderOrder = 30;
        g.add(l);
      }
      this._scen.add(g); M[typ] = g;
    }
    this._ritaNu();
  }

  // ---------- export: modellen som den ser ut nu (flyttade lampor/armaturer/utelampor, växter, träd), med taket på, som glTF-binär (.glb).
  // Meter, y uppåt (glTF-standard), x öster, z söder. Symboler, Zigbee-lagret, glöd och markeringar tas inte med; entiteter knutna till
  // föremål följer med som extras (scenens sg_sensorer, föremålets sensorer) och som markörer sensor_<entitet>. ----------
  async _exportera() {
    const b = this.shadowRoot.querySelector(".export");
    if (!this._scen || b.getAttribute("aria-busy") === "true") return;
    b.setAttribute("aria-busy", "true"); b.textContent = "Förbereder 3D-filen …";
    const e0 = this._e;
    try {
      const { GLTFExporter } = await import("./GLTFExporter.js");
      const vader = this._fn && this._fn.aktiva.get("vader"); if (vader && vader.vila) vader.vila();   // träden raka (svajet är en skjuvning som glTF inte kan spara); svajar igen vid nästa bild
      this._e = 0; this._tillampaE(); this._scen.updateMatrixWorld(true);
      const ut = new THREE.Scene(); ut.name = this.husNamn();
      const synlig = (o) => { for (let x = o; x; x = x.parent) if (!x.visible || x.name === "zigbee" || x.name === "enheter" || x.name === "markering" || EXPORT_EJ.has(x.name) || x === this._cam) return false; return true; };
      this._scen.traverse((m) => {
        if (!m.isMesh || m.isSprite || !synlig(m) || !m.geometry || !m.geometry.attributes.position) return;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || mat.blending === THREE.AdditiveBlending || mat.colorWrite === false || mat.isShaderMaterial) return;   // glöd, ljuspölar, himmel, hjälpobjekt
        const k = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, m.material, m.count) : new THREE.Mesh(m.geometry, m.material);
        if (m.isInstancedMesh) { k.instanceMatrix = m.instanceMatrix; if (m.instanceColor) k.instanceColor = m.instanceColor; }
        m.matrixWorld.decompose(k.position, k.quaternion, k.scale); k.name = m.name || "del";
        ut.add(k);
      });
      // sensorer och andra entiteter knutna till föremål följer med som data (glTF extras) och som små markörer "sensor_<entitet>"
      if (this._hass && !this._entKopp) await this._entKoppLas();
      const ank = this._entAnkare(), sensorer = [], st = (this._hass && this._hass.states) || {};
      const markMat = new THREE.MeshStandardMaterial({ color: 0xffb020 }), markGeo = new THREE.SphereGeometry(0.05, 12, 8);
      for (const [ent, c] of Object.entries(ank)) {
        const namn = (st[ent] && st[ent].attributes && st[ent].attributes.friendly_name) || ent;
        const rad = { entity_id: ent, namn, foremal: c.obj, foremal_namn: foremalNamn(c.obj), knuten: !!(this._entKopp && this._entKopp[ent] === c.obj), lage: [c.x, c.y, c.z].map((v) => Math.round(v * 100) / 100) };
        sensorer.push(rad);
        const mk = new THREE.Mesh(markGeo, markMat); mk.name = "sensor_" + ent.replace(/[^a-z0-9_]/gi, "_"); mk.position.copy(c); mk.userData = rad; ut.add(mk);
        for (const k of ut.children) if (k.name === c.obj) (k.userData.sensorer ||= []).push(ent);
      }
      ut.userData = { sg_sensorer: sensorer };
      const data = await new GLTFExporter().parseAsync(ut, { binary: true, onlyVisible: true, maxTextureSize: 2048 });
      const url = URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      const a = document.createElement("a"); a.href = url; a.download = this.filnamn(`3d-${new Date().toISOString().slice(0, 10)}.glb`);
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
      this._meddelande(`3D-filen är klar (${ut.children.length} delar, ${(data.byteLength / 1e6).toFixed(1).replace(".", ",")} MB).`);
    } catch (x) {
      console.error("sg-hus-3d: export", x);
      this._meddelande("Kunde inte skapa 3D-filen. Försök igen i en webbläsare på datorn.");
    } finally {
      this._e = e0; this._tillampaE(); this._ritaNu();
      b.setAttribute("aria-busy", "false"); b.textContent = "Ladda ner 3D-modellen (.glb)";
      clearTimeout(this._entMedT); this._entMedT = setTimeout(() => this._meddelande(""), 4000);
    }
  }

  // ---------- tvillingfilen (PLAN-3D fas 0.5): tvilling.js laddas först vid tryck ----------
  async _tvilling(handling, knapp) {
    if (!this._scen) return;
    let m;
    try { m = await import(TVILLING_MODUL); }
    catch (e) { console.error("sg-hus-3d: tvilling.js", e); this._meddelande("Kunde inte ladda tvillingfunktionen. Ladda om sidan."); setTimeout(() => this._meddelande(""), 4000); return; }
    return m[handling](this, knapp);
  }
  _tvillingHjalp() { return { foremalStd: (n) => { const e = NAMN["foremal:" + n]; if (e) delete NAMN["foremal:" + n]; const s = foremalNamn(n); if (e) NAMN["foremal:" + n] = e; return s; }, ENT_HOJD, esc }; }
  async _tvillingOmbygg() {   // efter import: läs om allt som importen kan ha ändrat och bygg om lagren som är på
    this._foremalC = null;
    await this._namnLas(true);
    await this._entKoppLas();
    if (this._hass) { this._lampLast = false; await this._lampLas(); }
    if (this._entByggd) {
      for (let i = 0; this._entBygger && i < 50; i++) await new Promise((ok) => setTimeout(ok, 100));
      this._entByggd = false; await this._entBygg(); await this._entVisa(null);
    }
    if (this._zbPa) await this._zigbee(true);
    if (this._vaxtPa && this._D && this._vaxtFil) {
      try { const r = await this._D.ladda(this._hass, this._vaxtUrl()); this._vaxtPos = r.pos; this._byggVaxter(this._vaxtFil, this._vaxtPos); } catch (e) { this._fel("växternas platser", e); }
    }
    if (this._vald || this._entVald || this._zbVald || this._vaxtVald || this._lampVald) this._stangPanel(false);
    this._uppdateraChips(); this._ritaNu();
  }

  // ---------- funktioner per skärm (PLAN-3D fas 0): modulerna i fn/ laddas först när de slås på ----------
  async _fnStart() {
    if (!this._fnLib) {
      try { this._fnLib = await import(FN_MODUL); }
      catch (e) { console.error("sg-hus-3d: funktioner.js", e); this._meddelande("Kunde inte ladda funktionsvalen. Ladda om sidan."); return; }
    }
    if (!this._scen) return;
    if (!this._fn) this._fn = new this._fnLib.Funktioner(this);
    if (this._hass && !this._fnHamtad) { this._fnHamtad = true; await this._fn.hamta(); } else await this._fn.tillampa();
    clearInterval(this._fnTimer);
    this._fnTimer = setInterval(() => { if (this._hass && this._synlig !== false) this._fn.hamta(); this._sasongTillamp(); }, 120000);   // admin kan ha ändrat valen från en annan skärm
  }

  _fnAndrad() {
    const p = this._fn && this._fn.profil(), ny = p !== this._fnProfSen; this._fnProfSen = p;
    this._profilTillamp();
    this._inst.andrad(ny);   // profilen bytt (t.ex. fullt läge slut): dialogen ritas om
    this._ritaNu();
  }

  // profilen syns i kortet: kugghjulet bara för admin i barnvakt/barn, barnets rum som enda rumsknappar
  _profilTillamp() {
    const F = this._fn, s = this.shadowRoot; if (!F || !s) return;
    const p = F.profil(), begr = p !== "alla";
    this.dataset.profil = p; this.dataset.skarm = F.typ();   // U8: plattans utseende (fn/profilvy.js)
    if (begr && this._lage && this._lage.lage !== "styr") this._lage.byt("styr").catch(() => {});   // PR3-13: barnvakt/barn har ingen lägesrad – öppet Planera-ark stängs
    const c = this._controls, lv = F.las_("vinkel");
    if (c && (lv ? c.enableRotate : this._vinkelLast)) { this._vinkelLast = lv; c.enableRotate = !lv; c.touches.ONE = THREE.TOUCH.PAN; c.mouseButtons.LEFT = THREE.MOUSE.PAN; }   // U8: låst vinkel, dra flyttar i stället. Rör inte Inreds vy uppifrån (fn/inred.js), som också stänger av vridningen
    ordna(this, OV_ORDNING);
    const k = s.querySelector(".fnk"), dolj = begr && !F.admin;
    if (k) { if (dolj && (this._fnOppen || s.activeElement === k)) { this._inst.stang(true); this._canvas.focus(); } k.hidden = dolj; }
    const rum = p === "barn" ? F.barnGrupper().map((g) => g.id) : null;
    for (const [id, b] of Object.entries(this._chips || {})) b.hidden = !!(rum && !rum.includes(id));
    if (this._lagesrad) { this._lagesrad.profil(); this._lagesrad.begransa(); }   // U6b
    if (this._lagerPanel) this._lagerPanel.synka();   // NAV N2/G10
    if (this._sokPanel) this._sokPanel.synka();   // NAV N3
  }

  get _fnOppen() { return !!(this._inst && this._inst.oppen); }   // panelen Inställningar (fn/installningar.js)

  // Auto-vakten: efter minst 2 s vridning under 30 bilder/s byggs scenen om ett steg lägre när man släpper (sparat val ändras inte)
  _fpsBeslut() {
    const v = this._fpsVakt;
    if (!v || v.tid < 2000) return;
    const fps = v.ramar / v.tid * 1000;
    if (fps >= AUTO_MIN_FPS) { this._fpsVakt = null; return; }
    const ny = AUTO_STEG[this._q]; if (!ny) { this._fpsVakt = null; return; }
    this._autoTak = ny; this._fpsVakt = null;
    console.info(`sg-hus-3d: ${Math.round(fps)} bilder/s i ${this._q} – Auto byter till ${ny}.`);
    this._stopp();
    this._nyCanvas();
    this._start().then(() => {
      const t = `Bytte till ${KVAL_NAMN[ny]} för jämnare rörelse. Ändra under Inställningar (kugghjulet) → Skärm och profil.`;
      this._meddelande(t); clearTimeout(this._autoMedT);
      this._autoMedT = setTimeout(() => { if (!this._med.hidden && this._medT === t) this._meddelande(""); }, 8000);
    });
  }

  // Ultra gick inte att köra (shader kompilerade inte eller scenbygget kastade): bygg om i Hög, utan att ändra sparat val
  _ultraFel() {
    if (this._ingenUltra) return;
    this._ingenUltra = true;
    console.warn("sg-hus-3d: Ultra fungerar inte i den här webbläsaren – byter till Hög.");
    this._stopp();
    this._nyCanvas();
    this._start();
  }

  // byter kvalitet direkt: scenen byggs om på en ny canvas (den gamla kontexten släpps i _stopp)
  async _kvalByt(v) {
    try { if (v === "auto") localStorage.removeItem(LS_KVAL); else localStorage.setItem(LS_KVAL, v); } catch (e) {}
    this._stopp();
    this._nyCanvas();
    await this._start();
    this._inst.kvalKlar(KVAL_NAMN[this._q]);
  }

  // ---------- översikten (PLAN-3D fas 1): gemensam remsa under 3D-ytan, en rad per funktion i fast ordning ----------
  _ovRad(id) {
    const ov = this.shadowRoot.querySelector(".oversikt");
    let r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`);   // U6d: raden kan vara lånad till ett ark
    if (!r) {
      r = document.createElement("div"); r.className = "ovrad"; r.dataset.fn = id;
      ovLagg(this, r, OV_ORDNING);
    }
    ov.hidden = false; r._bort = false;
    return r;
  }
  // hopfälld verktygsrad (GENOMGANG #1): bara ikon, text och knappen "Namn ▸" tills man öppnar. Returnerar oppna(bool) – öppnas av sig själv när verktyget är i bruk.
  _ovVik(rad, namn, inre) {
    const b = document.createElement("button"); b.type = "button"; b.className = "ovvik";
    inre.id = inre.id || "ovvik-" + rad.dataset.fn; inre.dataset.vikt = ""; b.setAttribute("aria-controls", inre.id);
    rad.insertBefore(b, inre);
    const satt = (o) => { inre.hidden = !o; b.setAttribute("aria-expanded", String(o)); b.innerHTML = `${namn}<span aria-hidden="true"> ${o ? "▾" : "▸"}</span>`; };
    b.addEventListener("click", (e) => { e.stopPropagation(); satt(inre.hidden); });
    satt(false);
    return (o) => { if (o && inre.hidden) { satt(true); ovOppna(inre); } };
  }
  _ovTaBort(id) {
    const ov = this.shadowRoot && this.shadowRoot.querySelector(".oversikt"); if (!ov) return;
    const r = this.shadowRoot.querySelector(`.ovrad[data-fn="${id}"]`); if (r) { r._bort = true; r.remove(); }   // U6d: även en lånad rad (_bort: arket lägger inte tillbaka den bredvid en ny)
    ov.hidden = !ov.children.length;
  }
  // rum-id för ett HA-område (hus.json omraden) eller för en entitet (område, annars rumsgruppens lampor/termometer)
  _entOmrade(id) {
    const h = this._hass, e = h && h.entities && h.entities[id], dv = e && e.device_id && h.devices && h.devices[e.device_id];
    return (e && e.area_id) || (dv && dv.area_id) || null;
  }
  _entRum(id) {
    const d = this._data; if (!d) return null;
    const rum = (d.omraden || {})[this._entOmrade(id)];
    if (rum) return rum;
    const g = d.rumgrupper.find((q) => q.ljus.includes(id) || q.temp === id);
    return g ? g.rum[0] : null;
  }
  _rumMitt(rumId) {
    const r = (this._rum || []).find((q) => q.id === rumId);
    return r && r.box ? new THREE.Vector3((r.box[0] + r.box[2]) / 2, 1.3, (r.box[1] + r.box[3]) / 2) : null;
  }
  // var en entitet syns i 3D: symbolen i Visa:, föremålet den sitter på, annars mitten av rummet (null = ingen plats)
  _entPunkt(id) {
    if (!this._scen) return null;
    const m = this._entMesh && this._entMesh.get(id); if (m) return m.position.clone();
    const port = this._portar && this._portar.find((p) => p.ent === id);
    const a = this._entAnkare()[id]; if (a) return a;
    const opp = this._data.oppningar.find((o) => o.ent === id);
    const obj = (opp && opp.objekt[0]) || (port && this._data.entiteter.garageport[id]) || (id === this._data.entiteter.las ? this._data.entiteter.las_objekt : null);
    const b = obj && this._foremalBox(obj); if (b) return b.getCenter(new THREE.Vector3());
    const r = this._entRum(id); return r ? this._rumMitt(r) : null;
  }
  // tonar ner huset (Är allt OK? → Visa i 3D): mörk skiva framför kameran, symbolerna (renderOrder > 23) ritas ovanpå
  _morkna(pa) {
    if (!this._cam || !this._scen) return;
    if (pa && !this._morkMesh) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: 0x050812, transparent: true, opacity: 0.62, depthTest: false, depthWrite: false, toneMapped: false }));
      m.position.set(0, 0, -2.6); m.renderOrder = 23; m.frustumCulled = false;
      this._allaMat.push(m.material);
      this._cam.add(m); if (!this._cam.parent) this._scen.add(this._cam);
      this._morkMesh = m;
    }
    if (this._morkMesh) this._morkMesh.visible = !!pa;
    this._ritaNu();
  }

  // ---------- rendering på begäran ----------
  _grannSyn(pa = !!(this._fn && this._fn.aktiv("omgivning"))) {   // ägaren 2026-12-14: det som modellen märkt granne_* är grannens och följer lagret Grannskapet
    for (const [n, l] of Object.entries(this._meshPerNamn || {})) if (GRANNE.test(n)) for (const m of l) m.visible = pa;
    this._ritaNu && this._scen && this._ritaNu();
  }
  _ritaNu() {
    if (!this._scen || this._raf || this._synlig === false || this._pausad) return;   // _pausad: Bildläget (fn/bildlage.js) visar bilder
    this._raf = requestAnimationFrame((t) => this._ram(t));
  }

  _ram() {
    this._raf = 0;
    if (!this._scen || !this._renderer) return;
    const nu = performance.now();
    const v = this._fpsVakt;   // Auto: mät bildtakten medan någon vrider (de första 250 ms i varje drag räknas inte – shaders kompileras)
    if (v && this._ror) { if (!v.drag) v.drag = nu; else if (nu - v.drag > 250) { v.tid += nu - this._senast; v.ramar++; } } else if (v) v.drag = 0;
    const dt = Math.min(100, nu - (this._senast || nu));
    this._senast = nu;
    let fortsatt = false;
    if (this._anim) {
      const a = this._anim, k = klamp((nu - a.t0) / ANIM_MS, 0, 1);
      this._e = a.fran + (a.till - a.fran) * k;
      this._tillampaE();
      if (k >= 1) { this._anim = null; this._e = a.till; this._tillampaE(); } else fortsatt = true;
    }
    if (this._kam) {
      const k = klamp((nu - this._kam.t0) / this._kam.dur, 0, 1), s = this._kam.ease ? this._kam.ease(k) : k * k * (3 - 2 * k);
      if (this._kam.steg) this._kam.steg(s);   // egen bana (fn/inred.js: runt målet till vyn rakt uppifrån)
      else { this._controls.target.lerpVectors(this._kam.t, this._kam.mt, s); this._cam.position.lerpVectors(this._kam.p, this._kam.mp, s); }
      if (k >= 1) this._kam = null; else fortsatt = true;
    }
    for (const o of this._opp) {
      if (o.k !== o.mal) {
        const steg = dt / 550;
        o.k = o.mal > o.k ? Math.min(o.mal, o.k + steg) : Math.max(o.mal, o.k - steg);
        this._setOppning(o); fortsatt = true;
      }
    }
    for (const p of this._portar) {
      if (p.k !== p.mal) {
        const steg = dt / 900;
        p.k = p.mal > p.k ? Math.min(p.mal, p.k + steg) : Math.max(p.mal, p.k - steg);
        this._setPort(p); fortsatt = true;
      }
    }
    if (this._ljusSteg(dt)) fortsatt = true;   // N9 L3: övertoning av ljusen
    if (this._controls.update()) fortsatt = true;
    if (this._ror) fortsatt = true;
    if (this._entPuls && this._fnVisa && this._entGrupp && this._entGrupp.visible) fortsatt = true;   // larmande sensor pulserar (fn/enheter3d.js; inte vid reducerad rörelse)
    const nr = klamp(this._cam.position.distanceTo(this._controls.target) / 10, this._narMin || 0.2, 2.5);   // _narMin: gåläget (fn/ga.js)   // near följer avståndet: nära går, djupprecisionen på håll som förut
    if (Math.abs(nr - this._cam.near) > 0.04 * this._cam.near) { this._cam.near = nr; this._cam.updateProjectionMatrix(); }
    this._zbSkala(); this._lampSkala(); this._entSkala(); if (this._natLager) this._natLager.skala(); if (this._natpanel) this._natpanel.ram(); this._handSynk(); this._flerSynk();
    this._doldaFore();   // fn/dolda.js: dolda lampor hålls dolda oavsett vad lägena satt
    if (this._scen5) this._scen5.kvarter();   // VK-7a: avskuret kvarter (fn/scen.js)
    if (this._composer) this._composer.render(); else this._renderer.render(this._scen, this._cam);
    if (this._fn) this._fn.tidpunkt(nu);
    if (fortsatt) this._ritaNu(); else this._senast = 0;
  }
}

// GENOMGANG #16: delarnas metoder (fn/zigbee3d.js, fn/lampor3d.js, fn/enheter3d.js) läggs på klassen med samma namn som förut.
// Ett namn som redan finns stoppar starten (hellre ett tydligt fel än att en metod tyst skrivs över).
for (const del of [zigbee3d, lampor3d, enheter3d, dolda, redigera, finjustera, valj, handtag, las, flera, pek, redtips, ursprung, lampmark, slinga, vrid, vaxtstatik]) {
  del.beroenden({ CSS_escape, esc, foremalNamn, klamp, lampFarg, tillHex, rumTempFranHA, vaxtModul: VAXT_MODUL });
  const p = del.Metoder.prototype;
  for (const k of Object.getOwnPropertyNames(p)) {
    if (k === "constructor") continue;
    if (Object.prototype.hasOwnProperty.call(SgHus3d.prototype, k)) throw new Error(`sg-hus-3d: ${k} finns två gånger`);
    Object.defineProperty(SgHus3d.prototype, k, Object.getOwnPropertyDescriptor(p, k));
  }
}

// attributväljare med säkra tecken
function CSS_escape(s) { return String(s).replace(/["\\]/g, "\\$&"); }

if (!customElements.get("windowlit-card")) customElements.define("windowlit-card", SgHus3d);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "windowlit-card")) {
  window.customCards.push({ type: "windowlit-card", name: "Windowlit", description: "Miniatyr av huset med ljus, dag/natt, snö och rumsstyrning." });
}
