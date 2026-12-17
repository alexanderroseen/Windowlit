import { sceneLamps } from "./scenlampor.js";
import { imageSet } from "./snabbfil.js";
import { translateData } from "./sv2en.js";
import { adaptConfig } from "./sv2en.js";
// PR-4b Snabbkortet (PLAN-PRODUKT §11, REGISTER SK-*): utan WebGL – bara design2/ikoner/text/berattelse, aldrig ../oversikt.js.
// Bild (foto eller plan) → 3D. Tre statusfrågor i fast ordning. Högst sex `handlingar:` på fasta platser: ljus växlas,
// skript körs, resten öppnar HA:s dialog. Ljus har "Visa i 3D" (?flyg=); `visa_3d: <lampa>` pekar ut plats, `false` döljer.
import { DESIGN2_CSS, loadTypeface } from "./design2.js";
import { icon } from "./ikoner.js";
import { esc } from "./text.js";
import { read } from "./halager.js";   // HX-1
import { t, lang, loadLanguage, isSv } from "./sprak.js";   // HX-3a: svenska = nyckel, engelska efter HA-språket
loadLanguage();
import { homeStatus as fastStatus, levelIcon, DEAD, dom, nameLabel, large } from "./hemstatus.js";   // YT-3a: de tre frågorna, gemensamma med vilan och 3D
export { fastStatus };

export const REPLY_MS = 5000;   // samma som fn/styr.js (importeras inte: styr.js drar in oversikt.js/three.js)
const MAX_ACTIONS = 6;
const TOGGLE = new Set(["light", "switch", "input_boolean", "fan"]);
const ICON_DOM = { light: "lampItem", switch: "lampItem", fan: "wind", input_boolean: "trestle", script: "play", scene: "play", vacuum: "robot", lock: "read", cover: "door", climate: "thermometer", media_player: "tv" };

/** En handlings läge i text: "Tänd · 2 av 3", "Släckt", "Svarar inte", "I dockan" … */
export function actionMode(h, e, over) {
  const s = h && h.states[e];
  if (!s) return { turnedOn: false, dead: true, text: t(h, "Finns inte i Home Assistant") };
  if (DEAD.has(s.state)) return { turnedOn: false, dead: true, text: t(h, "Svarar inte") };
  const d = dom(e), waiting = over && over.e === e;
  if (TOGGLE.has(d)) {
    const turnedOn = waiting ? over.want : s.state === "on";
    const medl = Array.isArray(s.attributes.entity_id) ? s.attributes.entity_id.filter((m) => h.states[m]) : null;
    const nTurnOn = medl && !waiting ? medl.filter((m) => h.states[m].state === "on").length : 0;
    const text = t(h, waiting ? (turnedOn ? "Tänder …" : "Släcker …") : d === "light" ? (turnedOn ? (medl && medl.length > 1 && nTurnOn ? "Tänd · {a} av {b}" : "Tänd") : "Släckt") : (turnedOn ? "På" : "Av"), { a: nTurnOn, b: medl && medl.length });
    return { turnedOn, dead: false, waiting, text, toggle: true };
  }
  if (d === "script") return { turnedOn: s.state === "on", dead: false, waiting: waiting || s.state === "on", text: t(h, waiting || s.state === "on" ? "Körs …" : "Tryck för att köra"), run: true };
  if (d === "scene") return { turnedOn: false, dead: false, text: [sceneLamps(h, s), t(h, "Tryck för att välja")].filter(Boolean).join(" · "), run: true };
  const WORD = { docked: "I dockan", cleaning: "Städar", returning: "På väg hem", paused: "Pausad", idle: "Väntar", error: "Fel", locked: "Låst", unlocked: "Olåst", open: "Öppen", closed: "Stängd", on: "På", off: "Av" };
  return { turnedOn: false, dead: false, text: t(h, "{a} · visa", { a: WORD[s.state] ? t(h, WORD[s.state]) : large(String(s.state)) }), show: true };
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
  .status li.warning .sg-i,.status li.alarm .sg-i{color:var(--sg-varning)}
  .status li.alarm .t{color:var(--sg-fara-text);background:var(--sg-fara-yta);border-radius:var(--sg-r-data);padding:2px 6px;margin-left:-6px}
  .handl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .sk.bred .handl{grid-template-columns:repeat(3,minmax(0,1fr))}   /* bredd via ResizeObserver: container-frågor saknas i äldre WebView (lint_3dkort) */
  .ruta{position:relative;display:flex;min-width:0}
  .ruta>button.h{flex:1;min-width:0;display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;min-height:64px;padding:10px 12px 12px;hyphens:auto;-webkit-hyphens:auto;
    border-radius:var(--sg-r);border:1px solid var(--sg-kant-svag);background:var(--sg-kontroll);color:var(--sg-text);font:inherit;cursor:pointer}
  .ruta>button.h .sg-i{color:var(--sg-text-3);margin-bottom:6px}
  .ruta>button.h .n{font-weight:var(--sg-vikt-halv);overflow-wrap:break-word;max-width:100%}
  .ruta>button.h .l{font-size:var(--sg-fs-s);color:var(--sg-text-3);overflow-wrap:break-word;max-width:100%}
  .ruta.pa>button.h{background:var(--sg-p-barnsten-yta);border-color:var(--sg-tand-kant)}
  :host([data-tema=bright]) .ruta.pa>button.h{background:var(--sg-yta-3)}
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
const WIDTH_TELEFON = 343, PRESS_PX = 44, LAMP_ITEM_ON = (s) => s && s.state === "on";
const roomCache = new Map();
// BETA-26: bild/-filerna får kortets ?v= – annars kan webbläsaren eller appen ha kvar en gammal rum.json (gammalt modell-id) och visa planen i stället för fotot
const IMAGE_V = new URL(import.meta.url).search;
const KV = "Bilden är en kvällsrendering ur 3D-modellen. ", LJ = "Rummen som lyser och läget kommer direkt från Home Assistant – tryck på ett rum för att se det i 3D.";
// plan och rum frågar alltid servern (HA:s filer cachas 31 dagar): annars kan en gammal fil ihop med en ny ge planen i stället för fotot
const RETRIEVE = { cache: "no-cache" };
function loadRoom(url) {
  if (!roomCache.has(url)) roomCache.set(url, fetch(url, RETRIEVE).then((r) => (r.ok ? r.json().then(translateData) : null)).then((d) => (d && d.format === 1 && Array.isArray(d.room) ? d : null)).catch(() => null));
  return roomCache.get(url);
}
// SK-21c3: bilden ritad i webbläsaren (systemdata sg_snabbkort_<set>, fn/snabbrender.js spara) går före bild/-filerna: rum därifrån,
// filerna som signerade adresser (ett dygn, förnyas efter 20 h). Saknas posten → bild/-filerna som förut.
async function readSd(h, set) {
  const v = await read(h, "sg_snabbkort_" + imageSet(set)).catch(() => null) || await read(h, "sg_snabbkort_" + set).catch(() => null);
  if (!v || v.format !== 1 || !v.room || !v.filer) return null;
  const { imageUrl } = await import("./media.js");
  return { set, room: v.room, t: Date.now(), url: new Map(await Promise.all(Object.entries(v.filer).map(async ([n, m]) => [n.replace("snabbkort-" + set + "-", "snabbkort-" + imageSet(set) + "-"), await imageUrl(h, "sgbild", m, 86400)]))) };
}
function isEvening(h) {
  const s = h.states["sun.sun"];
  if (s) return s.state === "below_horizon";
  const t = new Date().getHours(); return t < 8 || t >= 16;   // ingen sol-entitet: grov decembergissning
}
function roomMode(h, room, width, a) {
  const evening = isEvening(h);
  const out = room.map((r) => {
    const xs = r.poly.map((p) => p[0]), ys = r.poly.map((p) => p[1]), sp = (v) => Math.max(...v) - Math.min(...v);
    const fits = sp(xs) * width >= PRESS_PX && sp(ys) * width / a >= PRESS_PX;
    const lit = r.light.filter((e) => LAMP_ITEM_ON(h.states[e]));
    return { id: r.id, nameLabel: r.nameLabel, mask: r.mask, turnedOn: lit.length > 0, e: lit[0] || r.light[0] || "", surface: fits ? r.surface : 0,
      middle: r.middle || [xs, ys].map((v) => v.reduce((a, b) => a + b) / v.length), poly: r.poly.map((p) => `${+p[0].toFixed(4)},${+p[1].toFixed(4)}`).join(" ") };
  }).sort((a, b) => b.surface - a.surface);
  return { evening, room: out };
}

// SK-21a: planvyn ur snabbkort-plan.json (scripts/snabbkort_plan.py): rummen som rutor, alltid i takt med modellen, inget foto behövs
const planCache = new Map();
function loadPlan(url) {
  if (!planCache.has(url)) planCache.set(url, fetch(url, RETRIEVE).then((r) => (r.ok ? r.json().then(translateData) : null)).then((d) => (d && d.format === 1 && Array.isArray(d.groups) && d.box ? d : null)).catch(() => null));
  return planCache.get(url);
}
function planMode(h, p) {
  const [x0, z0, x1, z1] = p.box, w = x1 - x0, hh = z1 - z0;
  const room = p.groups.map((g) => { const lit = g.light.filter((e) => LAMP_ITEM_ON(h.states[e])), st = g.room.map((r) => [(r[0] - x0) / w, (r[1] - z0) / hh, (r[2] - x0) / w, (r[3] - z0) / hh]);
    const large = st.reduce((a, b) => ((b[2] - b[0]) * (b[3] - b[1]) > (a[2] - a[0]) * (a[3] - a[1]) ? b : a));
    const pp = (g.pp || []).map((q) => q.map(([x, z]) => [(x - x0) / w, (z - z0) / hh]));   // BETA-7: rummets polygon (ritningen)
    return { id: g.id, nameLabel: g.nameLabel, turnedOn: lit.length > 0, e: lit[0] || g.light[0] || "", st, pp, middle: [(large[0] + large[2]) / 2, (large[1] + large[3]) / 2], sb: [large[2] - large[0], large[3] - large[1]], surface: st.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0) }; })
    .sort((a, b) => b.surface - a.surface);
  return { evening: false, room, aspekt: +(w / hh).toFixed(3) };
}

const roomAria = (h, r) => t(h, "Visa {n} i 3D ({s})", { n: r.nameLabel, s: t(h, r.turnedOn ? "tänt" : "släckt") });
// SK-19: namn på tända rum (plan och foto); för små rum får ingen lapp
const back = (el, f) => { const x = f && el.querySelector(`[data-f="${f}"]`); if (x) x.focus(); };
const fok = (sr) => ((sr.activeElement || {}).dataset || {}).f;   // fokus överlever omritning
function nameTag(b, room, alla) {   // SK-PLAN-2: alla = planen, även släckta rum som får plats (utan platta)
  b.querySelectorAll(".nm").forEach((x) => x.remove());
  const B = b.getBoundingClientRect(), S = (b.querySelector("svg") || b).getBoundingClientRect(), px = (v, a) => (a ? S.top - B.top + v * S.height : S.left - B.left + v * S.width).toFixed(1);
  b.insertAdjacentHTML("beforeend", room.filter((r) => r.surface && (r.turnedOn || (alla && r.sb[0] * S.width >= r.nameLabel.length * 6.6 + 8 && r.sb[1] * S.height >= 18))).map((r) => `<span class="nm${r.turnedOn ? "" : " av"}" aria-hidden="true" style="left:${px(r.middle[0])}px;top:${px(r.middle[1], 1)}px">${esc(r.nameLabel)}</span>`).join(""));
  b.querySelectorAll(".nm").forEach((x) => { const r = x.getBoundingClientRect(), d = Math.max(0, B.left + 4 - r.left) - Math.max(0, r.right - B.right + 4); if (d) x.style.left = `${parseFloat(x.style.left) + d}px`; });
  const o = b.querySelector(".oppna").getBoundingClientRect(), t = b.getBoundingClientRect().bottom;   // lappen flyttas upp ovanför knappen
  b.querySelectorAll(".nm").forEach((x) => { const r = x.getBoundingClientRect(); if (r.bottom > o.top && r.left < o.right) x.style.top = `calc(100% - ${t - o.top + r.height / 2 + 4}px)`; });
}

class SgQuickCard extends HTMLElement {
  static getStubConfig() { return { title: t(null, "Huset"), actions: [] }; }
  static async getConfigForm() { return (await import("./redigerare.js")).quickCardForm(); }   // GUI-1a
  setConfig(c) {
    c = adaptConfig(c);
    // Äldre YAML och tidigare redigerarversioner.
    if (c) for (const [id, old] of Object.entries({ atHome: "hemma", need: "behov", sakert: "sakert", heading: "rubrik", source: "kalla" })) {
      const value = c["visa_" + id] ?? c["visa_" + old];
      if (value !== undefined) c["show_" + id] ??= value;
    }
    if (!c) throw new Error(t(this._h, "Snabbkortet saknar konfiguration"));
    c.show_heading ??= c.visa_heading; c.show_source ??= c.visa_source;
    const h = (c.actions || []).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x && x.entity);
    if (h.length > MAX_ACTIONS) throw new Error(t(this._h, "Snabbkortet visar högst {m} handlingar (fått {n}). Ta bort några – fasta platser gör att handen hittar rätt.", { m: MAX_ACTIONS, n: h.length }));
    const f = c.photo; this._photoOk = null; this._c = Object.assign({ view3d: "/huset-3d/huset", image: true }, Object.fromEntries(Object.entries(c).filter((x) => x[1] !== "")), { actions: h, photo: f === "photo" || f === true || (f === "plan" || f === false ? false : void 0) }, f === "none" ? { image: false } : 0);   // GUI-1a: valen ur redigeraren
    this._sig = ""; this._sd = this._sdP = null; this._build();
  }
  set hass(h) {
    this._h = h;
    const L = lang(h);   // HX-3a: byt språk först när ordlistan finns; svenska ritas aldrig om
    if (L !== (this._long || "sv")) { this._long = L; loadLanguage(h).then(() => { if (this._long === L && this._c) { this._sig = ""; this._build(); this._draw(); } }); }
    const set = imageSet(this._c && this._c.plot);
    if (!this._sdP && h && h.callWS && this._c && this._c.image === true) this._sdP = readSd(h, set).then((d) => { if (d && this._sdP && set === d.set && set === imageSet(this._c.plot)) { this._sd = d; this._photoOk = null; this._build(); } }).catch(() => {});
    // YT-3b: innerdörrar ger aldrig "öppen" – samma hushållssvar (sg_dorrtyp) som 3D-vyn (fn/dorrtyp.js, AX-1)
    if (!this._dtP && h && h.callWS) this._dtP = read(h, "sg_dorrtyp").then((v) => { v = v || {}; this._indoor = new Set(Object.keys(v).filter((e) => v[e] === "indoor")); this._draw(); }).catch(() => {});
    const t = this._c && this._c.theme && this._c.theme !== "auto" ? this._c.theme : (h && h.themes && h.themes.darkMode === false ? "bright" : "isDark");
    if (this.getAttribute("data-tema") !== t) this.setAttribute("data-tema", t);
    const o = this._over, s = o && o.want != null && h && h.states[o.e];
    if (s && (s.state === "on") === o.want) { this._over = null; clearTimeout(this._replyT); }   // enheten har svarat: kvittot är läget självt
    if (this._drawingWait && h && h.callWS) this._drawing(this._drawingWait);
    this._draw();
  }
  _about() { this._sig = ""; this._draw(); }
  _drawing(base) {   // BETA-7: ingen snabbkort-plan.json → rita planen ur husritningen (sg_planritning); finns ingen: fäll ihop rutan
    if (!this._h || !this._h.callWS) { this._drawingWait = base; return; }
    this._drawingWait = null;
    (this._drawingP ||= import("./snabbplan.js").then((m) => m.readDrawingOfPlan(this._h)).catch(() => null)).then((p) => { if (this._base !== base) return; if (p) { this._plan = p; this._about(); } else this._withoutImage(); });
  }
  _withoutImage() { const b = this.shadowRoot.querySelector(".bild"); if (b) b.classList.add("utan"); }
  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6, rows: "auto" }; }
  connectedCallback() { this._tick = setInterval(() => { if (this._sd && Date.now() - this._sd.t > 72e6) this._sdP = null; this._about(); }, 60000); }   // "sedan …" åldras
  disconnectedCallback() { if (this._ro) this._ro.disconnect(); clearInterval(this._tick); clearTimeout(this._replyT); clearTimeout(this._kvT); }

  _build() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
    this.setAttribute("data-design", "2"); loadTypeface();
    const c = this._c, H = this._h, sd = this._sd, base = (f) => (sd && (sd.url.get(f) || sd.url.get(f.replace(/webp$/, "png")))) || new URL(`../bild/${f}`, import.meta.url).href + IMAGE_V, roomP = () => (sd ? Promise.resolve(sd.room) : loadRoom(base(P + "-rum.json"))), P = this._p = "snabbkort-" + imageSet(c.plot);
    const auto = typeof c.photo != "boolean", photo = c.photo === true || (auto && this._photoOk);   // SK-21b: auto = fotot bara om det är renderat ur samma modell som planen
    this._base = base;
    const image = c.image === false ? "" : !photo ? `<div class="bild plan"><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rummen i huset")}"></svg>
        <button class="oppna" type="button" data-g="3d">${icon("layer")}${t(H, "Öppna i 3D")}</button></div>` : `<div class="bild" data-g="3d">
        <img class="grund" alt="" decoding="async" src="${esc(typeof c.image === "string" ? c.image : base(P + "-kvall-av-960.webp"))}"${typeof c.image === "string" ? "" : ` srcset="${base(P + "-kvall-av-960.webp")} 960w, ${base(P + "-kvall-av-1920.webp")} 1920w" sizes="(max-width:640px) 100vw, 640px"`}>
        <span class="ljus" aria-hidden="true"></span><svg viewBox="0 0 1 1" preserveAspectRatio="none" role="group" aria-label="${t(H, "Rummen i bilden")}"></svg>
        <button class="oppna" type="button" data-g="3d">${icon("layer")}${t(H, "Öppna i 3D")}</button></div>`;
    this.shadowRoot.innerHTML = `<style>${DESIGN2_CSS}${CSS}</style><article class="sk" lang="${lang(H)}" aria-label="${esc(c.title || t(H, "Huset"))}">${image}<div class="inne">
      ${c.show_heading === false ? "" : `<h2>${esc(c.title || t(H, "Huset"))}</h2>`}<ul class="status" aria-label="${t(H, "Läget just nu")}"></ul>
      <div class="handl" role="group" aria-label="${t(H, "Snabbval")}"></div>
      <p class="kvitto" role="status" aria-live="polite"></p>
      ${c.show_source === false ? "" : `<p class="kalla">${c.image === false ? "" : photo ? t(H, KV) : ""}${t(H, "Läget kommer direkt från Home Assistant.")}</p>`}</div></article>`;
    const img = this.shadowRoot.querySelector(".bild img");
    if (img) img.addEventListener("error", () => img.parentElement.classList.add("utan"), { once: true });   // bilden saknas: knappen "Öppna i 3D" finns kvar
    this._room = null;
    this._plan = null;
    if (c.image === true && !photo) loadPlan(base("snabbkort-plan.json")).then((r) => { if (this._base !== base) return; if (r) { this._plan = r; this._about(); } else this._drawing(base); });
    if (c.image === true && photo) roomP().then((r) => { if (r && this._base === base) { this._room = r.room; this._fa = (r.image || {}).width / (r.image || {}).height || 2; this._about(); } });   // VK-6a2: saknas filen → kvällsbilden som förut
    if (c.image === true && auto && this._photoOk == null) Promise.all([loadPlan(base("snabbkort-plan.json")), roomP()]).then(([p, r]) => {
      if (this._base !== base) return;
      if (sd && p && r && r.modelRef !== p.modelRef) { this._sd = null; return this._build(); }   // BETA-29: bilden i HA är ur en äldre modell → bild/-filerna får avgöra
      if (!p && !r) return this._drawing(base);   // beta: ny installation utan bilder → planen ur husritningen, annars ingen tom ruta
      this._photoOk = !!r && (!p || r.modelRef === p.modelRef); this._old = !!(p && r && !this._photoOk);   // ingen plan (äldre publicering) → fotot som förut
      if (this._photoOk) this._build(); else { this._about(); }
    });
    if (!this._listening) {   // lyssnarna sitter på shadowRoot som överlever _bygg: bara en gång
      this._listening = 1; this.shadowRoot.addEventListener("click", (ev) => this._click(ev));
      this.shadowRoot.addEventListener("keydown", (ev) => {   // rummen är role=link: Enter och blanksteg
        if ((ev.key === "Enter" || ev.key === " ") && ev.target.closest && ev.target.closest("polygon")) { ev.preventDefault(); this._click(ev); }
      });
    }
    const sk = this.shadowRoot.querySelector(".sk");
    if (this._ro) this._ro.disconnect();
    if (typeof ResizeObserver === "function") { this._ro = new ResizeObserver((e) => { const w = e[0].contentRect.width; sk.classList.toggle("bred", w >= 520); if (w && Math.round(w) !== this._width) { this._width = Math.round(w); if (this._room) { this._about(); } } }); this._ro.observe(sk); }
  }

  _draw() {
    if (!this._c || !this.shadowRoot) return;
    const h = this._h, sr = this.shadowRoot, c = this._c;
    const ul = sr.querySelector(".status"), gr = sr.querySelector(".handl");
    if (!h) { ul.innerHTML = `<li class="info">${icon("clock")}<span><span class="t">${t(h, "Hämtar läget …")}</span></span></li>`; return; }
    const stat = fastStatus(h, { ...c, indoor: this._indoor }).filter((s) => c["show_" + s.id] !== false), modes = c.actions.map((x) => actionMode(h, x.entity, this._over));
    const imageMode = this._room ? roomMode(h, this._room, this._width || WIDTH_TELEFON, this._fa) : this._plan ? planMode(h, this._plan) : null;
    const sig = JSON.stringify([stat, modes, c.actions.map((x) => nameLabel(h, x.entity)), imageMode]);
    if (sig === this._sig) return;
    this._sig = sig;
    if (imageMode) this._drawImage(imageMode);
    ul.innerHTML = stat.map((s) => `<li class="${s.level}">${icon(...levelIcon(s, h))}
      <span><span class="f">${esc(s.ask)}</span><span class="t">${esc(s.text)}</span>${s.under ? `<span class="u">${esc(large(s.under))}</span>` : ""}</span></li>`).join("");
    const focus = fok(sr);
    gr.innerHTML = c.actions.length ? c.actions.map((x, i) => {
      const l = modes[i], d = dom(x.entity), n = x.nameLabel || nameLabel(h, x.entity), ik = x.icon || (/godnatt/i.test(n + x.entity) ? "goodnight" : ICON_DOM[d] || "ask");
      const with3d = d === "light" && x.show_3d !== false;
      const roll = l.toggle ? ` aria-pressed="${l.turnedOn}"` : "";
      const what = t(h, l.toggle ? (l.turnedOn ? "Släck {n}" : "Tänd {n}") : l.run ? "Kör {n}" : "Visa {n}", { n });
      return `<div class="ruta${l.turnedOn ? " pa" : ""}${l.dead ? " dod" : ""}${with3d ? " med3d" : ""}">
        <button class="h" type="button" data-i="${i}" data-f="h${i}"${roll} aria-busy="${!!l.waiting}" aria-label="${esc(n)}: ${esc(l.text)}" title="${esc(what)}">${icon(ik)}<span class="n">${esc(n)}</span><span class="l">${esc(l.text)}</span></button>
        ${with3d ? `<button class="v3" type="button" data-g="3d" data-e="${esc(typeof x.show_3d === "string" ? x.show_3d : x.entity)}" data-f="v${i}" aria-label="${esc(t(h, "Visa {n} i 3D", { n }))}" title="${t(h, "Visa i 3D")}">${icon("mapData")}</button>` : ""}</div>`;
    }).join("") : `<p class="tom">${t(h, "Inga snabbval än. Lägg till upp till sex under Snabbval i kortets inställningar – det du använder oftast, i den ordning handen ska hitta dem.")}</p>`;
    back(gr, focus);
  }

  _drawPlan(L) {
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b) return;
    b.style.setProperty("--pa", L.aspekt);
    const focus = fok(sr), svg = b.querySelector("svg"), i = 0.003;
    const shrink = (q) => { const cx = q.reduce((a, b) => a + b[0], 0) / q.length, cz = q.reduce((a, b) => a + b[1], 0) / q.length;   // glipa mellan rummen som rutornas i
      return q.map(([x, z]) => { const d = Math.hypot(cx - x, cz - z) || 1; return `${x + ((cx - x) / d) * i * 1.4},${z + ((cz - z) / d) * i * 1.4}`; }).join(" "); };
    svg.innerHTML = L.room.flatMap((r) => (r.pp.length ? r.pp.map(shrink) : r.st.map((q) => `${q[0] + i},${q[1] + i} ${q[2] - i},${q[1] + i} ${q[2] - i},${q[3] - i} ${q[0] + i},${q[3] - i}`)).map((pts, n) => `<polygon class="${r.turnedOn ? "pa" : ""}" points="${pts}" role="link" tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}${n}" aria-label="${esc(roomAria(this._h, r))}"></polygon>`)).join("");
    nameTag(b, L.room, 1);
    back(svg, focus);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = (this._old && ((H || {}).user || {}).is_admin ? t(H, "Bilden är äldre än modellen – planen visas. Uppdatera den under 3D-kortets Inställningar → Skärm. ") : "") + t(H, "Planen ritas ur husets modell. ") + t(H, LJ);
  }

  // VK-6a2: grundbild efter solen, tända rum som maskade lager av kvällsbilden med ljus, rummen som tryckytor
  _drawImage(L) {
    if (this._plan) return this._drawPlan(L);
    const sr = this.shadowRoot, b = sr.querySelector(".bild"); if (!b || b.classList.contains("utan")) return;
    const base = this._base, set = (f) => `${base(f + "-960.webp")} 960w, ${base(f + "-1920.webp")} 1920w`, g = b.querySelector("img.grund");
    const f = this._p + (L.evening ? "-kvall-av" : "-dag");
    b.classList.add("rum2"); b.style.aspectRatio = this._fa;   // SK-A2: bildens format ur rum.json (hus 4:3, tomt 2:1)
    if (g.dataset.f !== f) { g.dataset.f = f; g.srcset = set(f); g.src = base(f + "-960.webp"); }
    b.querySelector(".ljus").innerHTML = L.evening ? L.room.filter((r) => r.turnedOn).map((r) => { const m = esc(base(r.mask));
      return `<img class="lj" alt="" decoding="async" src="${base(this._p + "-kvall-pa-960.webp")}" srcset="${set(this._p + "-kvall-pa")}" sizes="(max-width:640px) 100vw, 640px" style="-webkit-mask-image:url('${m}');mask-image:url('${m}')">`; }).join("") : "";
    nameTag(b, L.room);
    const focus = fok(sr);
    const svg = b.querySelector("svg");
    svg.innerHTML = L.room.filter((r) => r.surface).map((r) => `<polygon points="${r.poly}" role="link" tabindex="0" data-g="3d" data-e="${esc(r.e)}" data-r="${esc(r.id)}" data-f="r-${esc(r.id)}" aria-label="${esc(roomAria(this._h, r))}"></polygon>`).join("");
    back(svg, focus);
    const k = sr.querySelector(".kalla"); const H = this._h; if (k) k.textContent = L.evening ? t(H, KV) + t(H, LJ)
      : t(H, "Bilden är en dagsrendering ur 3D-modellen. ") + t(H, "Läget kommer direkt från Home Assistant – tryck på ett rum för att se det i 3D.");
  }

  _receipt(t, error = false) {
    const k = this.shadowRoot.querySelector(".kvitto"); if (!k) return;
    k.textContent = t; k.classList.toggle("fel", error);
    clearTimeout(this._kvT); if (t && !error) this._kvT = setTimeout(() => { k.textContent = ""; }, 6000);
  }

  _ga(url) {
    try { history.pushState(null, "", url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
    catch (e) { location.href = url; }
  }

  _click(ev) {
    const b = ev.target.closest("button,polygon,.bild"); if (!b) return;
    if (b.dataset.g === "3d") {
      const e = b.dataset.e, r = b.dataset.r, v = this._c.view3d;   // SK-22: ett rum öppnas som rum i 3D (rum=), flyg= är reserv om 3D saknar gruppen
      return this._ga(`${v}${v.includes("?") ? "&" : "?"}fran=snabb${r ? `&rum=${encodeURIComponent(r)}` : ""}${e ? `&flyg=${encodeURIComponent(e)}` : ""}`);
    }
    const x = this._c.actions[Number(b.dataset.i)], h = this._h; if (!x || !h) return;
    const n = x.nameLabel || nameLabel(h, x.entity), l = actionMode(h, x.entity, this._over), d = dom(x.entity);
    if (l.show || l.dead) return this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: x.entity } }));
    if (l.waiting) return;
    if (l.toggle) {
      const want = !l.turnedOn;
      this._over = { e: x.entity, want }; this._about();
      this._receipt("");
      h.callService(d === "light" ? "light" : "homeassistant", want ? "turn_on" : "turn_off", { entity_id: x.entity })
        .catch((err) => this._reply(x.entity, n, t(h, want ? "Kunde inte tända {n}: {f}." : "Kunde inte släcka {n}: {f}.", { n, f: (err && err.message) || t(h, "okänt fel") })));
      clearTimeout(this._replyT);
      this._replyT = setTimeout(() => {
        const s = this._h && this._h.states[x.entity], ok = s && (s.state === "on") === want;
        this._reply(x.entity, n, ok ? "" : t(this._h, "{n} svarade inte. Läget är som förut – försök igen eller öppna 3D-vyn.", { n }));
      }, REPLY_MS);
      return;
    }
    if (l.run) {
      this._over = { e: x.entity }; this._about();
      h.callService(d, "turn_on", { entity_id: x.entity })
        .then(() => this._receipt(t(h, "{n} körd.", { n })))
        .catch((err) => this._receipt(t(h, "Kunde inte köra {n}: {f}.", { n, f: (err && err.message) || t(h, "okänt fel") }), true))
        .finally(() => { this._over = null; this._about(); });
    }
  }
  _reply(e, n, error) {
    if (this._over && this._over.e === e) this._over = null;
    clearTimeout(this._replyT); this._about();
    if (error) this._receipt(error, true);
  }
}

if (!customElements.get("windowlit-quick-card")) {
  customElements.define("windowlit-quick-card", SgQuickCard);
  (window.customCards = window.customCards || []).push({ type: "windowlit-quick-card", name: "Huset 3D – snabbkort", description: isSv() ? "Det vanligaste: hemma, lås och dörrar, det som behöver dig och sex snabbval. Öppnar 3D-vyn." : "The essentials: who is home, locks and doors, what needs you and six quick actions. Opens the 3D view.", preview: false });
}
