// PR-4b Snabbkortet (PLAN-PRODUKT §11, REGISTER SK-*): utan WebGL – bara design2/ikoner/text/berattelse, aldrig ../oversikt.js.
// Bild (foto eller plan) → 3D. Tre statusfrågor i fast ordning. Högst sex `handlingar:` på fasta platser: ljus växlas,
// skript körs, resten öppnar HA:s dialog. Ljus har "Visa i 3D" (?flyg=); `visa_3d: <lampa>` pekar ut plats, `false` döljer.
import { DESIGN2_CSS, laddaTypsnitt } from "./design2.js";
import { ikon } from "./ikoner.js";
import { esc } from "./text.js";
import { las } from "./halager.js";   // HX-1
import { t, lang, laddaSprak, arSv } from "./sprak.js";   // HX-3a: svenska = nyckel, engelska efter HA-språket
laddaSprak();
import { hemStatus as snabbStatus, nivaIkon, DOD, dom, namn, stor } from "./hemstatus.js";   // YT-3a: de tre frågorna, gemensamma med vilan och 3D
export { snabbStatus };

export const SVAR_MS = 5000;   // samma som fn/styr.js (importeras inte: styr.js drar in oversikt.js/three.js)
const MAX_HANDLINGAR = 6;
const VAXLA = new Set(["light", "switch", "input_boolean", "fan"]);
const IKON_DOM = { light: "lampa", switch: "lampa", fan: "vind", input_boolean: "bock", script: "spela", scene: "spela", vacuum: "robot", lock: "las", cover: "dorr", climate: "termometer", media_player: "tv" };

/** En handlings läge i text: "Tänd · 2 av 3", "Släckt", "Svarar inte", "I dockan" … */
export function handlingLage(h, e, over) {
  const s = h && h.states[e];
  if (!s) return { pa: false, dod: true, text: t(h, "Finns inte i Home Assistant") };
  if (DOD.has(s.state)) return { pa: false, dod: true, text: t(h, "Svarar inte") };
  const d = dom(e), vantar = over && over.e === e;
  if (VAXLA.has(d)) {
    const pa = vantar ? over.vill : s.state === "on";
    const medl = Array.isArray(s.attributes.entity_id) ? s.attributes.entity_id.filter((m) => h.states[m]) : null;
    const nTand = medl && !vantar ? medl.filter((m) => h.states[m].state === "on").length : 0;
    const text = t(h, vantar ? (pa ? "Tänder …" : "Släcker …") : d === "light" ? (pa ? (medl && medl.length > 1 && nTand ? "Tänd · {a} av {b}" : "Tänd") : "Släckt") : (pa ? "På" : "Av"), { a: nTand, b: medl && medl.length });
    return { pa, dod: false, vantar, text, vaxla: true };
  }
  if (d === "script") return { pa: s.state === "on", dod: false, vantar: vantar || s.state === "on", text: t(h, vantar || s.state === "on" ? "Körs …" : "Tryck för att köra"), kor: true };
  if (d === "scene") return { pa: false, dod: false, text: t(h, "Tryck för att välja"), kor: true };
  const ORD = { docked: "I dockan", cleaning: "Städar", returning: "På väg hem", paused: "Pausad", idle: "Väntar", error: "Fel", locked: "Låst", unlocked: "Olåst", open: "Öppen", closed: "Stängd", on: "På", off: "Av" };
  return { pa: false, dod: false, text: t(h, "{a} · visa", { a: ORD[s.state] ? t(h, ORD[s.state]) : stor(String(s.state)) }), visa: true };
}

const CSS = `
  :host{display:block}
  .sk{background:var(--sg-yta-1);color:var(--sg-text);border-radius:var(--sg-r-stor);overflow:hidden;border:1px solid var(--sg-linje);font-size:var(--sg-fs);line-height:1.35}
  .bild{display:block;position:relative;width:100%;padding:0;margin:0;border:0;background:var(--sg-yta-0);cursor:pointer;aspect-ratio:2/1;overflow:hidden;color:inherit;font:inherit}
  .bild img{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 55%}
  .bild.rum2 img{object-fit:fill}
  .bild .lj{-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;pointer-events:none}
  .bild>svg{position:absolute;inset:0;width:100%;height:100%}
  .bild polygon{fill:transparent;stroke:none;cursor:pointer;outline:none}
  .bild polygon:hover{stroke:var(--sg-p-grafit-100);stroke-width:2px;vector-effect:non-scaling-stroke}
  .bild polygon:focus-visible{fill:var(--sg-p-grafit-100);fill-opacity:.12;stroke:var(--sg-fokus);stroke-width:3px;vector-effect:non-scaling-stroke;filter:drop-shadow(0 0 1.5px var(--sg-p-grafit-a92)) drop-shadow(0 0 1.5px var(--sg-p-grafit-a92))}
  .bild.plan{aspect-ratio:auto;box-sizing:border-box;padding:12px 12px 68px;background:var(--sg-yta-1);cursor:default}
  .bild.plan>svg{position:static;height:auto;aspect-ratio:var(--pa,1)}
  .bild.plan polygon{fill:var(--sg-yta-3);stroke:transparent;stroke-width:12px;vector-effect:non-scaling-stroke;paint-order:stroke;pointer-events:all}
  .bild.plan polygon.pa{fill:var(--sg-tand);fill-opacity:.45}
  .bild.plan polygon:hover{stroke:var(--sg-kant)}
  .bild .nm{position:absolute;transform:translate(-50%,-50%);max-width:30%;padding:1px 6px;border-radius:var(--sg-r-pill);background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font-size:var(--sg-fs-s);font-weight:var(--sg-vikt-halv);line-height:1.3;text-align:center;pointer-events:none}
  .bild .nm.av{background:none;color:var(--sg-text-2);font-weight:var(--sg-vikt-normal,400)}
  .bild .oppna{position:absolute;z-index:1;left:12px;bottom:12px;display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0;border:0;cursor:pointer;padding:0 14px;border-radius:var(--sg-r-pill);
    background:var(--sg-p-grafit-a92);color:var(--sg-p-grafit-100);font:inherit;font-weight:var(--sg-vikt-halv);font-size:var(--sg-fs-s)}
  .bild .oppna .sg-i{--sg-ikon-storlek:18px}
  .bild .oppna:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .bild.utan img,.bild.utan svg{display:none}
  .bild.utan .oppna{position:static;margin:6px 12px}
  .bild.utan{aspect-ratio:auto;min-height:56px}
  .inne{padding:14px 16px 16px}
  h2{margin:0 0 8px;font:var(--sg-vikt-fet,600) var(--sg-fs-xl,1.5rem)/1.2 var(--sg-typ-text);letter-spacing:-.01em}
  .status{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:2px}
  .status li{display:grid;grid-template-columns:28px 1fr;gap:0 10px;align-items:start;padding:8px 0;border-top:1px solid var(--sg-linje)}
  .status li:first-child{border-top:0}
  .status:empty{display:none}
  .status .sg-i{margin-top:1px;color:var(--sg-text-3)}
  .status .f{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  .status .t{display:block;font-weight:var(--sg-vikt-halv)}
  .status .u{display:block;font-size:var(--sg-fs-s);color:var(--sg-text-3)}
  .status li.varning .sg-i,.status li.larm .sg-i{color:var(--sg-varning)}
  .status li.larm .t{color:var(--sg-fara-text);background:var(--sg-fara-yta);border-radius:var(--sg-r-data);padding:2px 6px;margin-left:-6px}
  .handl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .sk.bred .handl{grid-template-columns:repeat(3,minmax(0,1fr))}   /* bredd via ResizeObserver: container-frågor saknas i äldre WebView (lint_3dkort) */
  .ruta{position:relative;display:flex;min-width:0}
  .ruta>button.h{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-height:64px;padding:10px 12px 12px;hyphens:auto;-webkit-hyphens:auto;
    border-radius:var(--sg-r);border:1px solid var(--sg-kant-svag);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .ruta>button.h .sg-i{color:var(--sg-text-3);margin-bottom:6px}
  .ruta>button.h .n{font-weight:var(--sg-vikt-halv);overflow-wrap:break-word;max-width:100%}
  .ruta>button.h .l{font-size:var(--sg-fs-s);color:var(--sg-text-3);overflow-wrap:break-word;max-width:100%}
  .ruta.pa>button.h{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}
  :host([data-tema=ljust]) .ruta.pa>button.h{background:var(--sg-yta-3)}
  .ruta.pa>button.h .sg-i{color:var(--sg-ljus-pa)}
  .ruta.pa>button.h .l{color:var(--sg-ljus-text)}
  .ruta.dod>button.h{border-style:dashed}
  .ruta>button.v3{position:absolute;right:2px;top:2px;width:44px;height:44px;display:grid;place-items:center;border:0;border-radius:var(--sg-r);
    background:transparent;color:var(--sg-text-2);cursor:pointer}
  .ruta>button.v3:hover{background:var(--sg-yta-svag)}
  button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  button[aria-busy=true] .l::after{content:""}
  .kvitto{min-height:1.35em;margin:10px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .kvitto.fel{color:var(--sg-varning);font-weight:var(--sg-vikt-halv)}
  .kalla{margin:6px 0 0;font-size:var(--sg-fs-s);color:var(--sg-text-gra)}
  .tom{margin:0;padding:12px;border:1px dashed var(--sg-kant-svag);border-radius:var(--sg-r);color:var(--sg-text-3);font-size:var(--sg-fs-s)}
  @media (hover:hover){.ruta>button.h:hover{border-color:var(--sg-kant)}}
  @media (prefers-reduced-motion:no-preference){.ruta>button.h{transition:background-color var(--sg-t-snabb) var(--sg-ease-ut),border-color var(--sg-t-snabb) var(--sg-ease-ut)}}
`;

// VK-6a2: rummen i bilden (scripts/snabbkort_bilder.py → bild/snabbkort-rum.json). Ett rum utan plats för en 44 px tryckyta
// får ingen egen yta – det nås via rutorna. Polygonerna överlappar (golv→tak-hölje): stora först, små överst.
const BREDD_TELEFON = 343, TRYCK_PX = 44, LAMPA_PA = (s) => s && s.state === "on";
const rumCache = new Map();
// BETA-26: bild/-filerna får kortets ?v= – annars kan webbläsaren eller appen ha kvar en gammal rum.json (gammalt modell-id) och visa planen i stället för fotot
const BILD_V = new URL(import.meta.url).search;
const KV = "Bilden är en kvällsrendering ur 3D-modellen. ", LJ = "Rummen som lyser och läget kommer direkt från Home Assistant – tryck på ett rum för att se det i 3D.";
// plan och rum frågar alltid servern (HA:s filer cachas 31 dagar): annars kan en gammal fil ihop med en ny ge planen i stället för fotot
const HAMTA = { cache: "no-cache" };
function laddaRum(url) {
  if (!rumCache.has(url)) rumCache.set(url, fetch(url, HAMTA).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.format === 1 && Array.isArray(d.rum) ? d : null)).catch(() => null));
  return rumCache.get(url);
}
// SK-21c3: bilden ritad i webbläsaren (systemdata sg_snabbkort_<set>, fn/snabbrender.js spara) går före bild/-filerna: rum därifrån,
// filerna som signerade adresser (ett dygn, förnyas efter 20 h). Saknas posten → bild/-filerna som förut.
async function lasSd(h, set) {
  const v = await las(h, "sg_snabbkort_" + set).catch(() => null);
  if (!v || v.format !== 1 || !v.rum || !v.filer) return null;
  const { bildUrl } = await import("./media.js");
  return { set, rum: v.rum, t: Date.now(), url: new Map(await Promise.all(Object.entries(v.filer).map(async ([n, m]) => [n, await bildUrl(h, "sgbild", m, 86400)]))) };
}
function arKvall(h) {
  const s = h.states["sun.sun"];
  if (s) return s.state === "below_horizon";
  const t = new Date().getHours(); return t < 8 || t >= 16;   // ingen sol-entitet: grov decembergissning
}
function rumLage(h, rum, bredd, a) {
  const kvall = arKvall(h);
  const ut = rum.map((r) => {
    const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]), sp = (v) => Math.max(...v) - Math.min(...v);
    const ryms = sp(xs) * bredd >= TRYCK_PX && sp(ys) * bredd / a >= TRYCK_PX;
    const tanda = r.ljus.filter((e) => LAMPA_PA(h.states[e]));
    return { id: r.id, namn: r.namn, mask: r.mask, pa: tanda.length > 0, e: tanda[0] || r.ljus[0] || "", yta: ryms ? r.yta : 0,
      mitt: r.mitt || [xs, ys].map((v) => v.reduce((a, b) => a + b) / v.length), poly: r.poly.map((p) => `${+p[0].toFixed(4)},${+p[1].toFixed(4)}`).join(" ") };
  }).sort((a, b) => b.yta - a.yta);
  return { kvall, rum: ut };
}

// SK-21a: planvyn ur snabbkort-plan.json (scripts/snabbkort_plan.py): rummen som rutor, alltid i takt med modellen, inget foto behövs
const planCache = new Map();
function laddaPlan(url) {
  if (!planCache.has(url)) planCache.set(url, fetch(url, HAMTA).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.format === 1 && Array.isArray(d.grupper) && d.box ? d : null)).catch(() => null));
  return planCache.get(url);
}
function planLage(h, p) {
  const [x0, z0, x1, z1] = p.box, w = x1 - x0, hh = z1 - z0;
  const rum = p.grupper.map((g) => { const tanda = g.ljus.filter((e) => LAMPA_PA(h.states[e])), st = g.rum.map((r) => [(r[0] - x0) / w, (r[1] - z0) / hh, (r[2] - x0) / w, (r[3] - z0) / hh]);
    const stor = st.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
    const pp = (g.pp || []).map((q) => q.map(([x, z]) => [(x - x0) / w, (z - z0) / hh]));   // BETA-7: rummets polygon (ritningen)
    return { id: g.id, namn: g.namn, pa: tanda.length > 0, e: tanda[0] || g.ljus[0] || "", st, pp, mitt: [(stor[0] + stor[2]) / 2, (stor[1] + stor[3]) / 2], sb: [stor[2] - stor[0], stor[3] - stor[1]], yta: st.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) }; })
    .sort((a, b) => b.yta - a.yta);
  return { kvall: false, rum, aspekt: +(w / hh).toFixed(3) };
}

const rumAria = (h, r) => t(h, "Visa {n} i 3D ({s})", { n: r.namn, s: t(h, r.pa ? "tänt" : "släckt") });
// SK-19: namn på tända rum (plan och foto); för små rum får ingen lapp
const ater = (el, f) => { const x = f && el.querySelector(`[data-f="${f}"]`); if (x) x.focus(); };
const fok = (sr) => ((sr.activeElement || {}).dataset || {}).f;   // fokus överlever omritning
function namnLapp(b, rum, alla) {   // SK-PLAN-2: alla = planen, även släckta rum som får plats (utan platta)
  b.querySelectorAll(".nm").forEach((x) => x.remove());
  const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(), px = (v, a) => (a ? S.top - B.top + v * S.height : S.left - B.left + v * S.width).toFixed(1);
  b.insertAdjacentHTML("beforeend", rum.filter((r) => r.yta && (r.pa || (alla && r.sb[0] * S.width >= r.namn.length * 6.6 + 8 && r.sb[1] * S.height >= 18))).map((r) => `<span class="nm${r.pa ? "" : " av"}" aria-hidden="true" style="left:${px(r.mitt[0])}px;top:${px(r.mitt[1], 1)}px">${esc(r.namn)}</span>`).join(""));
  b.querySelectorAll(".nm").forEach((x) => { const r = x.getBoundingClientRect(), d = Math.max(0, B.left + 4 - r.left) - Math.max(0, r.right - B.right + 4); if (d) x.style.left = `${parseFloat(x.style.left) + d}px`; });
  const o = b.querySelector(".oppna").getBoundingClientRect(), t = b.getBoundingClientRect().bottom;   // lappen flyttas upp ovanför knappen
  b.querySelectorAll(".nm").forEach((x) => { const r = x.getBoundingClientRect(); if (r.bottom > o.top && r.left < o.right) x.style.top = `calc(100% - ${t - o.top + r.height / 2 + 4}px)`; });
}

class SgSnabbkort extends HTMLElement {
  static getStubConfig() { return { titel: t(null, "Huset"), handlingar: [] }; }
  static async getConfigForm() { return (await import("./redigerare.js")).snabbkortForm(); }   // GUI-1a
  setConfig(c) {
    if (!c) throw new Error(t(this._h, "Snabbkortet saknar konfiguration"));
    const h = (c.handlingar || []).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x && x.entity);
    if (h.length > MAX_HANDLINGAR) throw new Error(t(this._h, "Snabbkortet visar högst {m} handlingar (fått {n}). Ta bort några – fasta platser gör att handen hittar rätt.", { m: MAX_HANDLINGAR, n: h.length }));
    const f = c.foto; this._fotoOk = null; this._c = Object.assign({ vy3d: "/huset-3d/huset", bild: true }, Object.fromEntries(Object.entries(c).filter((x) => x[1] !== "")), { handlingar: h, foto: f === "foto" || f === true || (f === "plan" || f === false ? false : void 0) }, f === "ingen" ? { bild: false } : 0);   // GUI-1a: valen ur redigeraren
    this._sig = ""; this._sd = this._sdP = null; this._bygg();
  }
  set hass(h) {
    this._h = h;
    const L = lang(h);   // HX-3a: byt språk först när ordlistan finns; svenska ritas aldrig om
    if (L !== (this._lang || "sv")) { this._lang = L; laddaSprak(h).then(() => { if (this._lang === L && this._c) { this._sig = ""; this._bygg(); this._rita(); } }); }
    const set = this._c && this._c.tomt === "med" ? "tomt" : "hus";
    if (!this._sdP && h && h.callWS && this._c && this._c.bild === true) this._sdP = lasSd(h, set).then((d) => { if (d && this._sdP && set === d.set) { this._sd = d; this._fotoOk = null; this._bygg(); } }).catch(() => {});
    // YT-3b: innerdörrar ger aldrig "öppen" – samma hushållssvar (sg_dorrtyp) som 3D-vyn (fn/dorrtyp.js, AX-1)
    if (!this._dtP && h && h.callWS) this._dtP = las(h, "sg_dorrtyp").then((v) => { v = v || {}; this._inne = new Set(Object.keys(v).filter((e) => v[e] === "inne")); this._rita(); }).catch(() => {});
    const t = this._c && this._c.tema && this._c.tema !== "auto" ? this._c.tema : (h && h.themes && h.themes.darkMode === false ? "ljust" : "morkt");
    if (this.getAttribute("data-tema") !== t) this.setAttribute("data-tema", t);
    const o = this._over, s = o && o.vill != null && h && h.states[o.e];
    if (s && (s.state === "on") === o.vill) { this._over = null; clearTimeout(this._svarT); }   // enheten har svarat: kvittot är läget självt
    if (this._ritVanta && h && h.callWS) this._ritning(this._ritVanta);
    this._rita();
  }
  _om() { this._sig = ""; this._rita(); }
  _ritning(bas) {   // BETA-7: ingen snabbkort-plan.json → rita planen ur husritningen (sg_planritning); finns ingen: fäll ihop rutan
    if (!this._h || !this._h.callWS) { this._ritVanta = bas; return; }
    this._ritVanta = null;
    (this._ritP ||= import("./snabbplan.js").then((m) => m.lasRitningsPlan(this._h)).catch(() => null)).then((p) => { if (this._bas !== bas) return; if (p) { this._plan = p; this._om(); } else this._utanBild(); });
  }
  _utanBild() { const b = this.shadowRoot.querySelector(".bild"); if (b) b.classList.add("utan"); }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  connectedCallback() { this._tick = setInterval(() => { if (this._sd && Date.now() - this._sd.t > 72e6) this._sdP = null; this._om(); }, 60000); }   // "sedan …" åldras
  disconnectedCallback() { if (this._ro) this._ro.disconnect(); clearInterval(this._tick); clearTimeout(this._svarT); clearTimeout(this._kvT); }

  _bygg() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.setAttribute("data-design", "2"); laddaTypsnitt();
    const c = this._c, H = this._h, sd = this._sd, bas = (f) => (sd && (sd.url.get(f) || sd.url.get(f.replace(/webp$/, "png")))) || new URL(`../bild/${f}`, import.meta.url).href + BILD_V, rumP = () => (sd ? Promise.resolve(sd.rum) : laddaRum(bas(P + "-rum.json"))), P = this._p = "snabbkort-" + (c.tomt === "med" ? "tomt" : "hus");
    const auto = typeof c.foto != "boolean", foto = c.foto === true || (auto && this._fotoOk);   // SK-21b: auto = fotot bara om det är renderat ur samma modell som planen
    this._bas = bas;
    const bild = c.bild === false ? "" : !foto ? `<div class="bild plan"><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rummen i huset")}"></svg>
        <button class="oppna" type="button" data-g="3d">${ikon("lager")}${t(H, "Öppna i 3D")}</button></div>` : `<div class="bild" data-g="3d">
        <img class="grund" alt="" decoding="async" src="${esc(typeof c.bild === "string" ? c.bild : bas(P + "-kvall-av-960.webp"))}"${typeof c.bild === "string" ? "" : ` srcset="${bas(P + "-kvall-av-960.webp")} 960w, ${bas(P + "-kvall-av-1920.webp")} 1920w" sizes="(max-width:640px) 100vw, 640px"`}>
        <span class="ljus" aria-hidden="true"></span><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rummen i bilden")}"></svg>
        <button class="oppna" type="button" data-g="3d">${ikon("lager")}${t(H, "Öppna i 3D")}</button></div>`;
    this.shadowRoot.innerHTML = `<style>${DESIGN2_CSS}${CSS}</style><article class="sk" lang="${lang(H)}" aria-label="${esc(c.titel || t(H, "Huset"))}">${bild}<div class="inne">
      ${c.visa_rubrik === false ? "" : `<h2>${esc(c.titel || t(H, "Huset"))}</h2>`}<ul class="status" aria-label="${t(H, "Läget just nu")}"></ul>
      <div class="handl" role="group" aria-label="${t(H, "Snabbval")}"></div>
      <p class="kvitto" role="status" aria-live="polite"></p>
      ${c.visa_kalla === false ? "" : `<p class="kalla">${c.bild === false ? "" : foto ? t(H, KV) : ""}${t(H, "Läget kommer direkt från Home Assistant.")}</p>`}</div></article>`;
    const img = this.shadowRoot.querySelector(".bild img");
    if (img) img.addEventListener("error", () => img.parentElement.classList.add("utan"), { once: true });   // bilden saknas: knappen "Öppna i 3D" finns kvar
    this._rum = null;
    this._plan = null;
    if (c.bild === true && !foto) laddaPlan(bas("snabbkort-plan.json")).then((r) => { if (this._bas !== bas) return; if (r) { this._plan = r; this._om(); } else this._ritning(bas); });
    if (c.bild === true && foto) rumP().then((r) => { if (r && this._bas === bas) { this._rum = r.rum; this._fa = (r.bild || {}).bredd / (r.bild || {}).hojd || 2; this._om(); } });   // VK-6a2: saknas filen → kvällsbilden som förut
    if (c.bild === true && auto && this._fotoOk == null) Promise.all([laddaPlan(bas("snabbkort-plan.json")), rumP()]).then(([p, r]) => {
      if (this._bas !== bas) return;
      if (sd && p && r && r.modell !== p.modell) { this._sd = null; return this._bygg(); }   // BETA-29: bilden i HA är ur en äldre modell → bild/-filerna får avgöra
      if (!p && !r) return this._ritning(bas);   // beta: ny installation utan bilder → planen ur husritningen, annars ingen tom ruta
      this._fotoOk = !!r && (!p || r.modell === p.modell); this._gammal = !!(p && r && !this._fotoOk);   // ingen plan (äldre publicering) → fotot som förut
      if (this._fotoOk) this._bygg(); else { this._om(); }
    });
    if (!this._lyss) {   // lyssnarna sitter på shadowRoot som överlever _bygg: bara en gång
      this._lyss = 1; this.shadowRoot.addEventListener("click", (ev) => this._klick(ev));
      this.shadowRoot.addEventListener("keydown", (ev) => {   // rummen är role=link: Enter och blanksteg
        if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("polygon")) { ev.preventDefault(); this._klick(ev); }
      });
    }
    const sk = this.shadowRoot.querySelector(".sk");
    if (this._ro) this._ro.disconnect();
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver((e) => { const w = e[0].contentRect.width; sk.classList.toggle("bred", w >= 520); if (w && Math.round(w) !== this._bredd) { this._bredd = Math.round(w); if (this._rum) { this._om(); } } }); this._ro.observe(sk); }
  }

  _rita() {
    if (!this._c || !this.shadowRoot) return;
    const h = this._h, sr = this.shadowRoot, c = this._c;
    const ul = sr.querySelector(".status"), gr = sr.querySelector(".handl");
    if (!h) { ul.innerHTML = `<li class="info">${ikon("klocka")}<span><span class="t">${t(h, "Hämtar läget …")}</span></span></li>`; return; }
    const stat = snabbStatus(h, { ...c, inne: this._inne }).filter((s) => c["visa_" + s.id] !== false), lagen = c.handlingar.map((x) => handlingLage(h, x.entity, this._over));
    const bildLage = this._rum ? rumLage(h, this._rum, this._bredd || BREDD_TELEFON, this._fa) : this._plan ? planLage(h, this._plan) : null;
    const sig = JSON.stringify([stat, lagen, c.handlingar.map((x) => namn(h, x.entity)), bildLage]);
    if (sig === this._sig) return;
    this._sig = sig;
    if (bildLage) this._ritaBild(bildLage);
    ul.innerHTML = stat.map((s) => `<li class="${s.niva}">${ikon(...nivaIkon(s, h))}
      <span><span class="f">${esc(s.fraga)}</span><span class="t">${esc(s.text)}</span>${s.under ? `<span class="u">${esc(stor(s.under))}</span>` : ""}</span></li>`).join("");
    const fokus = fok(sr);
    gr.innerHTML = c.handlingar.length ? c.handlingar.map((x, i) => {
      const l = lagen[i], d = dom(x.entity), n = x.namn || namn(h, x.entity), ik = x.ikon || (/godnatt/i.test(n + x.entity) ? "godnatt" : IKON_DOM[d] || "fraga");
      const med3d = d === "light" && x.visa_3d !== false;
      const roll = l.vaxla ? ` aria-pressed="${l.pa}"` : "";
      const vad = t(h, l.vaxla ? (l.pa ? "Släck {n}" : "Tänd {n}") : l.kor ? "Kör {n}" : "Visa {n}", { n });
      return `<div class="ruta${l.pa ? " pa" : ""}${l.dod ? " dod" : ""}${med3d ? " med3d" : ""}">
        <button class="h" type="button" data-i="${i}" data-f="h${i}"${roll} aria-busy="${!!l.vantar}" aria-label="${esc(n)}: ${esc(l.text)}" title="${esc(vad)}">${ikon(ik)}<span class="n">${esc(n)}</span><span class="l">${esc(l.text)}</span></button>
        ${med3d ? `<button class="v3" type="button" data-g="3d" data-e="${esc(typeof x.visa_3d === "string" ? x.visa_3d : x.entity)}" data-f="v${i}" aria-label="${esc(t(h, "Visa {n} i 3D", { n }))}" title="${t(h, "Visa i 3D")}">${ikon("karta")}</button>` : ""}</div>`;
    }).join("") : `<p class="tom">${t(h, "Inga snabbval än. Lägg till upp till sex under Snabbval i kortets inställningar – det du använder oftast, i den ordning handen ska hitta dem.")}</p>`;
    ater(gr, fokus);
  }

  _ritaPlan(L) {
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b) return;
    b.style.setProperty("--pa", L.aspekt);
    const fokus = fok(sr), svg = b.querySelector("svg"), i = 0.003;
    const krymp = (q) => { const cx = q.reduce((a, b) => a + b[0], 0) / q.length, cz = q.reduce((a, b) => a + b[1], 0) / q.length;   // glipa mellan rummen som rutornas i
      return q.map(([x, z]) => { const d = Math.hypot(cx - x, cz - z) || 1; return `${x + ((cx - x) / d) * i * 1.4},${z + ((cz - z) / d) * i * 1.4}`; }).join(" "); };
    svg.innerHTML = L.rum.flatMap((r) => (r.pp.length ? r.pp.map(krymp) : r.st.map((q) => `${q[0] + i},${q[1] + i} ${q[2] - i},${q[1] + i} ${q[2] - i},${q[3] - i} ${q[0] + i},${q[3] - i}`)).map((pts, n) => `<polygon class="${r.pa ? "pa" : ""}" points="${pts}" role="link" tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}${n}" aria-label="${esc(rumAria(this._h, r))}"></polygon>`)).join("");
    namnLapp(b, L.rum, 1);
    ater(svg, fokus);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = (this._gammal && ((H || {}).user || {}).is_admin ? t(H, "Bilden är äldre än modellen – planen visas. Uppdatera den under 3D-kortets Inställningar → Skärm. ") : "") + t(H, "Planen ritas ur husets modell. ") + t(H, LJ);
  }

  // VK-6a2: grundbild efter solen, tända rum som maskade lager av kvällsbilden med ljus, rummen som tryckytor
  _ritaBild(L) {
    if (this._plan) return this._ritaPlan(L);
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b || b.classList.contains("utan")) return;
    const bas = this._bas, set = (f) => `${bas(f + "-960.webp")} 960w, ${bas(f + "-1920.webp")} 1920w`, g = b.querySelector("img.grund");
    const f = this._p + (L.kvall ? "-kvall-av" : "-dag");
    b.classList.add("rum2"); b.style.aspectRatio = this._fa;   // SK-A2: bildens format ur rum.json (hus 4:3, tomt 2:1)
    if (g.dataset.f !== f) { g.dataset.f = f; g.srcset = set(f); g.src = bas(f + "-960.webp"); }
    b.querySelector(".ljus").innerHTML = L.kvall ? L.rum.filter((r) => r.pa).map((r) => { const m = esc(bas(r.mask));
      return `<img class="lj" alt="" decoding="async" src="${bas(this._p + "-kvall-pa-960.webp")}" srcset="${set(this._p + "-kvall-pa")}" sizes="(max-width:640px) 100vw, 640px" style="-webkit-mask-image:url('${m}');mask-image:url('${m}')">`; }).join("") : "";
    namnLapp(b, L.rum);
    const fokus = fok(sr);
    const svg = b.querySelector("svg");
    svg.innerHTML = L.rum.filter((r) => r.yta).map((r) => `<polygon points="${r.poly}" role="link" tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}" aria-label="${esc(rumAria(this._h, r))}"></polygon>`).join("");
    ater(svg, fokus);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = L.kvall ? t(H, KV) + t(H, LJ)
      : t(H, "Bilden är en dagsrendering ur 3D-modellen. ") + t(H, "Läget kommer direkt från Home Assistant – tryck på ett rum för att se det i 3D.");
  }

  _kvitto(t, fel = false) {
    const k = this.shadowRoot.querySelector(".kvitto"); if (!k) return;
    k.textContent = t; k.classList.toggle("fel", fel);
    clearTimeout(this._kvT); if (t && !fel) this._kvT = setTimeout(() => { k.textContent = ""; }, 6000);
  }

  _ga(url) {
    try { history.pushState(null, "", url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
    catch (e) { location.href = url; }
  }

  _klick(ev) {
    const b = ev.target.closest("button,polygon,.bild"); if (!b) return;
    if (b.dataset.g === "3d") {
      const e = b.dataset.e, r = b.dataset.r, v = this._c.vy3d;   // SK-22: ett rum öppnas som rum i 3D (rum=), flyg= är reserv om 3D saknar gruppen
      return this._ga(`${v}${v.includes("?") ? "&" : "?"}fran=snabb${r ? `&rum=${encodeURIComponent(r)}` : ""}${e ? `&flyg=${encodeURIComponent(e)}` : ""}`);
    }
    const x = this._c.handlingar[Number(b.dataset.i)], h = this._h; if (!x || !h) return;
    const n = x.namn || namn(h, x.entity), l = handlingLage(h, x.entity, this._over), d = dom(x.entity);
    if (l.visa || l.dod) return this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: x.entity } }));
    if (l.vantar) return;
    if (l.vaxla) {
      const vill = !l.pa;
      this._over = { e: x.entity, vill }; this._om();
      this._kvitto("");
      h.callService(d === "light" ? "light" : "homeassistant", vill ? "turn_on" : "turn_off", { entity_id: x.entity })
        .catch((err) => this._svar(x.entity, n, t(h, vill ? "Kunde inte tända {n}: {f}." : "Kunde inte släcka {n}: {f}.", { n, f: (err && err.message) || t(h, "okänt fel") })));
      clearTimeout(this._svarT);
      this._svarT = setTimeout(() => {
        const s = this._h && this._h.states[x.entity], ok = s && (s.state === "on") === vill;
        this._svar(x.entity, n, ok ? "" : t(this._h, "{n} svarade inte. Läget är som förut – försök igen eller öppna 3D-vyn.", { n }));
      }, SVAR_MS);
      return;
    }
    if (l.kor) {
      this._over = { e: x.entity }; this._om();
      h.callService(d, "turn_on", { entity_id: x.entity })
        .then(() => this._kvitto(t(h, "{n} körd.", { n })))
        .catch((err) => this._kvitto(t(h, "Kunde inte köra {n}: {f}.", { n, f: (err && err.message) || t(h, "okänt fel") }), true))
        .finally(() => { this._over = null; this._om(); });
    }
  }
  _svar(e, n, fel) {
    if (this._over && this._over.e === e) this._over = null;
    clearTimeout(this._svarT); this._om();
    if (fel) this._kvitto(fel, true);
  }
}

if (!customElements.get("windowlit-quick-card")) {
  customElements.define("windowlit-quick-card", SgSnabbkort);
  (window.customCards = window.customCards || []).push({ type: "windowlit-quick-card", name: "Windowlit Quick Card", description: arSv() ? "Det vanligaste: hemma, lås och dörrar, det som behöver dig och sex snabbval. Öppnar 3D-vyn." : "The essentials: who is home, locks and doors, what needs you and six quick actions. Opens the 3D view.", preview: false });
}
