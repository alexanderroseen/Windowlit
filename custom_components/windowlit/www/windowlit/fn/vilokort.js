// PR-7 Vilokortet (PLAN-PRODUKT §5:5 och §11:3, REGISTER PRODUKT-I25/I26/I56, N6-1…): väggplattan i vila som ett läge av samma 3D-kort.
// `lage: vila` (prov: ?vilokort=1), bara med designflaggan.
// Huset som tavla (knappar och symboler dolda, kameran pendlar ±30° kring startvyn, YT-4c: 8 min, natt 30). Instrument i tre nivåer (YT-4e): klocka; datum + väder/sol; buss < 15 min; el mindre.
// Inget känsligt (lås, närvaro, namn); larm bara "Något behöver ses över". Första trycket väcker bara; vila igen efter 2 min (inte vid osparat).
// Mot inbränning: hörnbyte var 15:e min, kameran aldrig still (reducerad rörelse: hopp var 10:e min). Natt 22–06: temat natt.
import VILA, { VILA_MS, arNatt } from "./vila.js";
import { sattTema } from "./stil.js";
import { t, lang, satt as sattE } from "./sprak.js";   // HX-3d3

const HORN = ["vh-nv", "vh-no"];   // SL-b: klockan växlar mellan de övre hörnen, raden nederst flyttas några pixlar
const VANDRA_MS = 15 * 60e3, HOPP_MS = 10 * 60e3, VARV_DAG = 8 * 60e3, VARV_NATT = 30 * 60e3;
const ROR = ["pointerdown", "wheel", "keydown", "touchstart"];

export const vilaLage = (config) => {
  if (config && String(config.lage || "").toLowerCase() === "vila") return true;
  try { return new URLSearchParams(location.search).get("vilokort") === "1"; } catch (e) { return false; }
};

export const VILO_CSS = `
  :host([data-vila]) .ram > :not(canvas):not(.vilo), :host([data-vila]) .kort > :not(.ram){display:none !important}
  :host([data-vila]){display:block;position:fixed !important;top:0;right:0;bottom:0;left:0;z-index:10;margin:0;background:var(--sg-vila-bg,#020409)}
  :host([data-vila]) .kort{display:block !important;height:100%;margin:0;border:0;border-radius:0}
  :host([data-vila]) .ram{aspect-ratio:auto !important;width:100% !important;height:100% !important;max-height:none !important;border-radius:0}
  .vilo-ladd{position:fixed;top:0;right:0;bottom:0;left:0;z-index:30;display:flex;align-items:center;justify-content:center;background:var(--sg-vila-bg,#020409);color:var(--sg-vila-text,#c9c2b4);font-size:6rem;font-weight:300;font-variant-numeric:tabular-nums;transition:opacity 900ms ease}
  .vilo-ladd.bort{opacity:0;pointer-events:none}
  .vilo{position:absolute;inset:0;z-index:5}
  .vilo[hidden]{display:none}
  .vilo>.vk{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;background:transparent;cursor:pointer;-webkit-tap-highlight-color:transparent}
  .vilo>.vk:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-6px}
  .vilo-dim{position:absolute;inset:0;pointer-events:none;background:var(--sg-bakgrund);opacity:0}
  :host([data-tema=natt]) .vilo-dim{opacity:.55}
  @media (prefers-reduced-motion: reduce){.vilo-info,.vilo-ladd{transition:none}}
`;

// medan huset laddas: mörk skärm med klockan i vilans läge, så att det vanliga huset aldrig blinkar förbi; tonas bort när tavlan står
export function vilaTack(k) {
  if (k._viloTack || !k.shadowRoot) return;
  const el = (k._viloTack = document.createElement("div")); el.className = "vilo-ladd"; el.setAttribute("aria-hidden", "true");
  el.textContent = new Date().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  k.setAttribute("data-vila", ""); k.shadowRoot.append(el);
  k._viloTackT = setTimeout(() => vilaTackBort(k), 30e3);   // går något fel får skärmen inte stå svart
}
export function vilaTackBort(k) {
  const el = k._viloTack; if (!el) return;
  k._viloTack = null; clearTimeout(k._viloTackT); el.classList.add("bort"); setTimeout(() => el.remove(), 1000);
}

export class Vilokort {
  constructor(k) { this.k = k; this.vilar = false; this.sen = Date.now(); this.horn = 0; this.hornT = Date.now(); this.hoppT = Date.now(); this.senT = 0; }

  start() {
    const k = this.k, ram = k._ram_el; if (!ram || this.el) return;
    const el = (this.el = document.createElement("div")); el.className = "vilo"; el.hidden = true;
    el.innerHTML = `<div class="vilo-dim"></div><div class="vilo-info ${HORN[0]}" id="sg-vilo-info"><span class="vt"></span><span class="vd"></span><span class="vrader"></span></div><div class="vilo-kol" id="sg-vilo-kol"></div>` +
      `<button type="button" class="vk" aria-label="Väggplattan vilar. Tryck för att visa huset med knappar." aria-describedby="sg-vilo-info sg-vilo-kol"></button>`;
    el.querySelector(".vk").addEventListener("click", (e) => { e.stopPropagation(); this.vakna(); });
    ram.append(el);
    this.rort = () => { this.sen = Date.now(); };
    for (const t of ROR) window.addEventListener(t, this.rort, { capture: true, passive: true });
    this.t = setInterval(() => this.kolla(), 5000);
    const steg = (t) => { this.raf = requestAnimationFrame(steg); this.vrid(t); };
    this.raf = requestAnimationFrame(steg);
    this.somna(true);
  }

  stada() {
    clearInterval(this.t); cancelAnimationFrame(this.raf);
    if (this.rort) for (const t of ROR) window.removeEventListener(t, this.rort, { capture: true });
    if (this.el) { this.vakna(); this.el.remove(); } this.el = null;
    vilaTackBort(this.k);   // vakna återställer tema, symboler och data-vila
  }

  // in i vila: kortet tillbaka till startvyn (samma som fn/vila.js gör efter 2 min), sedan döljs knapparna
  async somna(forsta) {
    const k = this.k, ctx = { k, osparat: VILA.osparat };
    if (!forsta && ctx.osparat()) { this.sen = Date.now(); return; }
    const v0 = this.vT; try { if (!forsta) await VILA.hem.call(ctx, true); } catch (e) { console.error("sg-hus-3d: vilokortet", e); }
    if (this.vT !== v0 || !this.el) return;   // väckt under hemflygningen: somna inte över trycket
    this.b = null; this.vyer = null; const T = (this.T = await import("./vilotavla.js"));   // SL-a, lat: startvikten växer inte
    try { this.vyer = T.normVyer(await k._lasa(T.NYCKEL)); } catch (e) { /* ingen sparad vy: automatisk */ }
    if (this.vT !== v0 || !this.el) return;
    this.nr = T.vyNr(this.vyer, k._config); if (!this.parkera) import("./vilopark.js").then((m) => m.default(this)); import("./vilostill.js").then((m) => { if (this.vilar) { this.s && this.s.av(); this.s = new m.default(this); } }); import("./vilopendel.js").then((m) => { this.p = m.default.bind(this); }); import("./viloinfo.js").then((m) => { this.i = m.default; this.vilar && this.uppdatera(); }); this.vilar = true; this.el.hidden = false; k.setAttribute("data-vila", "");
    const bl = k._fn && k._fn.aktiva.get("bildlage"); if (bl && bl.pa) bl.av(false);   // Bildläget pausar 3D: i vila ska huset ritas
    this.uppdatera(); if (k._storlek) k._storlek(); k._ritaNu && k._ritaNu();
  }

  // SL-a: tomtplattan, det utanför döljs, träd i vägen och sken i tända fönster; byggs om när vyn byts
  tavlan() {
    if (this.tv) this.tv.av();
    this.tv = null;
    if (!this.vilar) return;
    const tv = (this.tv = new this.T.Tavla(this.k)); tv.pa(this.b).catch((e) => console.error("sg-hus-3d: tavlan", e)).then(() => requestAnimationFrame(() => requestAnimationFrame(() => vilaTackBort(this.k))));
  }

  vakna() {
    const k = this.k; this.vilar = false; this.sen = this.vT = Date.now(); this.el.hidden = true; this.s && this.s.av(); this.s = null; k.removeAttribute("data-vila"); this.symb(); this.tavlan();
    k._temaTvang = null; sattTema(k, k._hass, k._config); k._tillamp && k._tillamp();
    if (k._storlek) k._storlek(); k._canvas && k._canvas.focus({ preventScroll: true }); k._ritaNu && k._ritaNu();
  }

  kolla() {
    if (!this.el) return;
    if (!this.vilar) { if (Date.now() - this.sen >= VILA_MS && this.k.isConnected) this.somna(false); return; }
    this.uppdatera();
    if (this.b && this.T.vyNr(this.vyer, this.k._config) !== this.nr) { this.nr = this.T.vyNr(this.vyer, this.k._config); this.b = null; this.hoppT = 0; } else if (this.tv) this.tv.uppdatera();   // nästa sparade vy var 15:e min
  }

  // instrumentet: klocka, datum, lampor, ute; natt-temat; hörnbyte mot inbränning
  uppdatera() {
    const k = this.k, nu = new Date(), c = k._config || {};
    this.kamLista = this.i ? this.i.kamera.call(this) : [];   // SL-13: ny upptäckt; vid entrén släpper nattdämpningen
    const natt = c.vila_natt !== false && arNatt(nu) && !(c.vila_kameraljus !== false && this.kamLista.some((x) => x.entre));
    const tema = natt ? "natt" : null;
    this.symb();   // nya lappar göms också
    if (k._temaTvang !== tema) { k._temaTvang = tema; sattTema(k, k._hass, k._config); }
    const info = this.el.querySelector(".vilo-info");
    const satt = (sel, txt) => sattE(info.querySelector(sel), txt), loc = lang(k._hass) === "sv" ? "sv-SE" : (k._hass && k._hass.locale && k._hass.locale.language) || "en-GB";
    satt(".vt", nu.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));
    // SL-11: utan kontakt med HA visas inga gamla värden, bara klockan och en rad om det
    const h = k._hassLive || k._hass, tappad = !!h && h.connected === false;
    this.tappad = tappad ? this.tappad || nu : null;
    this.el.classList.toggle("tappad", tappad);
    const I = this.i, dag = I && !tappad ? I.dag.call(this, nu, (h && h.states) || {}) : "";
    satt(".vd", nu.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" }) + (dag ? " · " + dag : ""));
    const rader = !I ? [] : tappad ? [{ t: `Ingen kontakt med Home Assistant sedan ${this.tappad.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}` }] : I.rader.call(this);
    const html = rader.map((r) => `<span class="vr${r.c ? " " + r.c : ""}">${r.t}</span>${r.el || ""}`).join("");
    const kol = this.el.querySelector(".vilo-kol"), kh = I && !tappad ? I.kolumner.call(this).map((r) => `<span class="vk1${r.c ? " " + r.c : ""}">${r.t}</span>`).join("") : "";
    sattE(kol, kh, "html");
    const steg = Math.floor(nu.getTime() / VANDRA_MS) % 3; kol.style.setProperty("--vx", steg * 4 + "px"); kol.style.setProperty("--vy", -steg * 2 + "px");   // mot inbränning
    const vk = this.el.querySelector(".vk"), al = t(k._hass, "Väggplattan vilar. {r}Tryck för att visa huset med knappar.", { r: this.rum ? this.rum + ". " : "" });   // YT-4e: tänt-raden till skärmläsaren
    sattE(vk, al, "aria-label");
    const vr = info.querySelector(".vrader"); sattE(vr, html, "html");
    if (I) I.undan.call(this);   // SL-5
    if (Date.now() - this.hornT >= VANDRA_MS) {
      this.hornT = Date.now(); const nytt = HORN[(this.horn = (this.horn + 1) % HORN.length)];
      if (this.k._utanRorelse()) { info.className = "vilo-info " + nytt; return; }
      info.classList.add("byter");
      setTimeout(() => { info.className = "vilo-info byter " + nytt; requestAnimationFrame(() => info.classList.remove("byter")); }, 650);
    }
  }

  // YT-4b: bilden är en tavla – symboler, lappar och kamerornas synfält göms i vila
  async symb() {
    const m = this.fm = (await import("./foto.js")).default, sc = this.k._scen, f = sc && sc.onBeforeRender;
    m.symbolerVisa.call(this.g = this.g || { k: this.k }, !this.vilar); this.k._ritaNu();
    if (f && !f.sgV) (sc.onBeforeRender = (...a) => { f.apply(sc, a); this.vilar && m.symbolerVisa.call(this.g, false); }).sgV = 1;   // YT-4b-F1: lappar som skapas senare göms före bilden
  }

  // YT-4c: kamerapendeln (fn/vilopendel.js, laddas först i vila); reducerad rörelse: hopp 6° var 10:e min
  vrid(t) {
    const k = this.k;
    if (!this.vilar || !this.p || !k._controls || !k._cam || document.hidden || !k.getClientRects().length) { this.senT = 0; return; }
    const r = (k._config || {}).vila_rorelse, still = !!this.s && this.s.steg(t), lugn = still || k._utanRorelse() || r === "stilla" || r === "av";   // YT-4f: stilla = små hopp även med rörelse på
    if (lugn) {
      if (this.b && Date.now() - this.hoppT < HOPP_MS) return;
      this.hoppT = Date.now(); this.fas += this.b && r !== "av" ? 0.05 : 0;
    } else {
      if (this.senT && t - this.senT < 50) return;   // högst 20 bilder/s räcker för en så långsam bana
      this.fas += (this.senT ? Math.min(200, t - this.senT) : 0) / (k._temaTvang === "natt" ? VARV_NATT : VARV_DAG); this.senT = t;
    }
    this.p(lugn, r === "varv");
  }
}
