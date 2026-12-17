// PR-7 Vilokortet (PLAN-PRODUKT §5:5 och §11:3, REGISTER PRODUKT-I25/I26/I56, N6-1…): väggplattan i vila som ett läge av samma 3D-kort.
// `lage: vila` (prov: ?vilokort=1), bara med designflaggan.
// Huset som tavla (knappar och symboler dolda, kameran pendlar ±30° kring startvyn, YT-4c: 8 min, natt 30). Instrument i tre nivåer (YT-4e): klocka; datum + väder/sol; buss < 15 min; el mindre.
// Inget känsligt (lås, närvaro, namn); larm bara "Något behöver ses över". Första trycket väcker bara; vila igen efter 2 min (inte vid osparat).
// Mot inbränning: hörnbyte var 15:e min, kameran aldrig still (reducerad rörelse: hopp var 10:e min). Natt 22–06: temat natt.
import IDLE, { IDLE_MS, isNight } from "./vila.js";
import { assignTheme } from "./stil.js";
import { t, lang, assign as assignE } from "./sprak.js";   // HX-3d3

const CORNER = ["vh-nv", "vh-no"];   // SL-b: klockan växlar mellan de övre hörnen, raden nederst flyttas några pixlar
const ROAM_MS = 15 * 60e3, JUMP_MS = 10 * 60e3, LAP_DAY = 8 * 60e3, LAP_NIGHT = 30 * 60e3;
// SL-44: lagren i vila är fasta och beror inte på modellens lagerval; snö och regn har eget val (vila_nederbord)
const LAYER = ["weather", "sun", "isOpen", "surroundings", "tree", "items", "rorligt"];
const TOUCH = ["pointerdown", "wheel", "keydown", "touchstart"];

export const idleMode = (config) => {
  if (/[?&]edit=1/.test(location.search)) return false;   // redigeringsläget: vilan får inte täcka redigeraren
  if (config && String(config.modeKey || "").toLowerCase() === "idle") return true;
  try { return new URLSearchParams(location.search).get("vilokort") === "1"; } catch (e) { return false; }
};

export const REST_CSS = `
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
  :host([data-tema=night]) .vilo-dim{opacity:.55}
  @media (prefers-reduced-motion: reduce){.vilo-info,.vilo-ladd{transition:none}}
`;

// medan huset laddas: mörk skärm med klockan i vilans läge, så att det vanliga huset aldrig blinkar förbi; tonas bort när tavlan står
export function idleCover(k) {
  if (k._restCover || !k.shadowRoot) return;
  const el = (k._restCover = document.createElement("div")); el.className = "vilo-ladd"; el.setAttribute("aria-hidden", "true");
  el.textContent = new Date().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
  k.setAttribute("data-vila", ""); k.shadowRoot.append(el);
  k._restCoverT = setTimeout(() => idleCoverAway(k), 30e3);   // går något fel får skärmen inte stå svart
}
export function idleCoverAway(k) {
  const el = k._restCover; if (!el) return;
  if (!k._rest?.idling) k.removeAttribute("data-vila");
  k._restCover = null; clearTimeout(k._restCoverT); el.classList.add("bort"); setTimeout(() => el.remove(), 1000);
}

export class IdleCard {
  constructor(k) { this.k = k; this.idling = false; this.later = Date.now(); this.corner = 0; this.cornerT = Date.now(); this.jumpT = Date.now(); this.laterT = 0; }

  start() {
    const k = this.k, frame = k._frame_el; if (!frame || this.el) return;
    const el = (this.el = document.createElement("div")); el.className = "vilo"; el.hidden = true;
    el.innerHTML = `<div class="vilo-dim"></div><div class="vilo-info ${CORNER[0]}" id="sg-vilo-info"><span class="vt"></span><span class="vd"></span><span class="vrader"></span></div><div class="vilo-kol" id="sg-vilo-kol"></div>` +
      `<button type="button" class="vk" aria-label="Väggplattan vilar. Tryck för att visa huset med knappar." aria-describedby="sg-vilo-info sg-vilo-kol"></button>`;
    el.querySelector(".vk").addEventListener("click", (e) => { e.stopPropagation(); this.wakeUp(); });
    frame.append(el);
    this.wasTouched = () => { this.later = Date.now(); };
    for (const t of TOUCH) window.addEventListener(t, this.wasTouched, { capture: true, passive: true });
    this.t = setInterval(() => this.inspect(), 5000);
    const step = (t) => { this.raf = requestAnimationFrame(step); this.turn(t); };
    this.raf = requestAnimationFrame(step);
    this.fallAsleep(true);
  }

  tidy() {
    clearInterval(this.t); cancelAnimationFrame(this.raf);
    if (this.wasTouched) for (const t of TOUCH) window.removeEventListener(t, this.wasTouched, { capture: true });
    if (this.el) { this.wakeUp(); this.el.remove(); } this.el = null;
    idleCoverAway(this.k);   // vakna återställer tema, symboler och data-vila
  }

  // in i vila: kortet tillbaka till startvyn (samma som fn/vila.js gör efter 2 min), sedan döljs knapparna
  async fallAsleep(first) {
    try { await this.enterIdle(first); }
    catch (e) {
      if (!this.el) return;
      this.later = Date.now();
      idleCoverAway(this.k);
      if (this.idling) this.wakeUp();
      this.k._error("Skärmsläckare", e);
      this.k._message("Skärmsläckaren kunde inte starta. Försöker igen efter inaktivitet.");
    }
  }

  async enterIdle(first) {
    const k = this.k, ctx = { k, unsaved: IDLE.unsaved };
    if (!first && ctx.unsaved()) { this.later = Date.now(); return; }
    const v0 = this.vT; try { if (!first) await IDLE.home.call(ctx, true); } catch (e) { console.error("sg-hus-3d: vilokortet", e); }
    if (this.vT !== v0 || !this.el) return;   // väckt under hemflygningen: somna inte över trycket
    this.b = null; this.views = null; const T = (this.T = await import("./vilotavla.js"));   // SL-a, lat: startvikten växer inte
    try { this.views = await T.views(k); } catch (e) { /* ingen sparad vy: automatisk */ }
    if (this.vT !== v0 || !this.el) return;
    this.nr = T.viewNr(this.views, k._config); if (!this.park) import("./vilopark.js").then((m) => m.default(this)); import("./vilostill.js").then((m) => { if (this.idling) { this.s && this.s.of(); this.s = new m.default(this); } }); import("./vilopendel.js").then((m) => { this.p = m.default.bind(this); }); import("./viloinfo.js").then((m) => { this.i = m.default; this.idling && this.update(); }); this.idling = true; this.el.hidden = false; k.setAttribute("data-vila", "");
    const bl = k._fn && k._fn.activeOnes.get("bildlage"); if (bl && bl.turnedOn) bl.of(false);   // Bildläget pausar 3D: i vila ska huset ritas
    if (k._fn) k._fn.apply();
    this.update(); if (k._size) k._size(); k._drawNow && k._drawNow();
  }

  // SL-a: tomtplattan, det utanför döljs, träd i vägen och sken i tända fönster; byggs om när vyn byts
  thePicture() {
    if (this.tv) this.tv.of();
    this.tv = null;
    if (!this.idling) return;
    const tv = (this.tv = new this.T.Picture(this.k)); tv.turnedOn(this.b).catch((e) => console.error("sg-hus-3d: tavlan", e)).then(() => { if (this.s && this.s.force) this.s.force(); requestAnimationFrame(() => requestAnimationFrame(() => idleCoverAway(this.k))); });   // stillbilden ritas om direkt när tavlan står (annars svart i upp till 30 s)
  }

  layer(id) { return LAYER.includes(id) && (id !== "weather" || (this.k._config || {}).idle_precipitation !== false); }

  wakeUp() {
    const k = this.k; this.idling = false; this.later = this.vT = Date.now(); this.el.hidden = true; this.s && this.s.of(); this.s = null; k.removeAttribute("data-vila"); this.symb(); this.thePicture();
    if (k._fn) k._fn.apply();
    k._themeForce = null; assignTheme(k, k._hass, k._config); k._apply && k._apply();
    if (k._size) k._size(); k._canvas && k._canvas.focus({ preventScroll: true }); k._drawNow && k._drawNow();
  }

  inspect() {
    if (!this.el) return;
    if (!this.idling) { if (Date.now() - this.later >= IDLE_MS && this.k.isConnected) this.fallAsleep(false); return; }
    this.update();
    if (this.b && this.T.viewNr(this.views, this.k._config) !== this.nr) { this.nr = this.T.viewNr(this.views, this.k._config); this.b = null; this.jumpT = 0; } else if (this.tv) this.tv.update();   // nästa sparade vy var 15:e min
  }

  // instrumentet: klocka, datum, lampor, ute; natt-temat; hörnbyte mot inbränning
  update() {
    const k = this.k, now = new Date(), c = k._config || {};
    this.cctvList = this.i ? this.i.camera.call(this) : [];   // SL-13: ny upptäckt; vid entrén släpper nattdämpningen
    const night = c.idle_night !== false && isNight(now) && !(c.idle_cameraLight !== false && this.cctvList.some((x) => x.entrance));
    const theme = night ? "night" : null;
    this.symb();   // nya lappar göms också
    if (k._themeForce !== theme) { k._themeForce = theme; assignTheme(k, k._hass, k._config); }
    const info = this.el.querySelector(".vilo-info");
    const assign = (sel, txt) => assignE(info.querySelector(sel), txt), loc = lang(k._hass) === "sv" ? "sv-SE" : (k._hass && k._hass.locale && k._hass.locale.language) || "en-GB";
    assign(".vt", now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));
    // SL-11: utan kontakt med HA visas inga gamla värden, bara klockan och en rad om det
    const h = k._hassLive || k._hass, lost = !!h && h.connected === false;
    this.lost = lost ? this.lost || now : null;
    this.el.classList.toggle("tappad", lost);
    const I = this.i, day = I && !lost ? I.day.call(this, now, (h && h.states) || {}) : "";
    assign(".vd", now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" }) + (day ? " · " + day : ""));
    const rows = !I ? [] : lost ? [{ t: `Ingen kontakt med Home Assistant sedan ${this.lost.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" })}` }] : I.rows.call(this);
    const html = rows.map((r) => `<span class="vr${r.c ? " " + r.c : ""}">${r.t}</span>${r.el || ""}`).join("");
    if (I) I.rad.call(this, lost);
    const vk = this.el.querySelector(".vk"), al = t(k._hass, "Väggplattan vilar. {r}Tryck för att visa huset med knappar.", { r: this.room ? this.room + ". " : "" });   // YT-4e: tänt-raden till skärmläsaren
    assignE(vk, al, "aria-label");
    const vr = info.querySelector(".vrader"); assignE(vr, html, "html");
    if (I) I.aside.call(this);   // SL-5
    if (Date.now() - this.cornerT >= ROAM_MS) {
      this.cornerT = Date.now(); const newItem = CORNER[(this.corner = (this.corner + 1) % CORNER.length)];
      if (this.k._withoutMotion()) { info.className = "vilo-info " + newItem; return; }
      info.classList.add("byter");
      setTimeout(() => { info.className = "vilo-info byter " + newItem; requestAnimationFrame(() => info.classList.remove("byter")); }, 650);
    }
  }

  // YT-4b: bilden är en tavla – symboler, lappar och kamerornas synfält göms i vila
  async symb() {
    const m = this.fm = (await import("./foto.js")).default, sc = this.k._scen, f = sc && sc.onBeforeRender;
    m.symbolsShow.call(this.g = this.g || { k: this.k }, !this.idling); this.k._drawNow();
    if (f && !f.sgV) (sc.onBeforeRender = (...a) => { f.apply(sc, a); this.idling && m.symbolsShow.call(this.g, false); }).sgV = 1;   // YT-4b-F1: lappar som skapas senare göms före bilden
  }

  // YT-4c: kamerapendeln (fn/vilopendel.js, laddas först i vila); reducerad rörelse: hopp 6° var 10:e min
  turn(t) {
    const k = this.k;
    if (!this.idling || !this.p || !k._controls || !k._cam || document.hidden || !k.getClientRects().length) { this.laterT = 0; return; }
    const r = (k._config || {}).idle_motion, still = !!this.s && this.s.step(t), calm = still || k._withoutMotion() || r === "stilla" || r === "of";   // YT-4f: stilla = små hopp även med rörelse på
    if (calm) {
      if (this.b && Date.now() - this.jumpT < JUMP_MS) return;
      this.jumpT = Date.now(); this.phase += this.b && r !== "of" ? 0.05 : 0;
    } else {
      if (this.laterT && t - this.laterT < 95) return;   // PREST-1: 10 bilder/s räcker, banan går under en halv bildpunkt per bild
      this.phase += (this.laterT ? Math.min(200, t - this.laterT) : 0) / (k._themeForce === "night" ? LAP_NIGHT : LAP_DAY); this.laterT = t;
    }
    this.p(calm, r === "varv");
  }
}
