// U8 Väggplattan (UX-DJUP U8 p2–p4, p7; REGISTER UG-V6, NP-3, NP-9). Funktionen "Vila och dörrklocka", på som standard för plattor.
// - Efter 2 min utan tryck: tillbaka till startvyn (Styr, kameran hem, paneler och verktyg stängda). Har något osparade ändringar
//   står allt kvar orört: inget kastas och inget sparas av sig självt.
// - Natt (22–06): dessutom dämpad skärm med klockan. Första trycket väcker bara, det når aldrig knappen under.
// - Dörrklockan ringer: ruta i 30 s med kamerabilden och "Visa" (barnvakt och barn: bara texten). Ingen upplåsning härifrån.
// - Nytt larm (fn/larm.js): plattan väcks och kameran går till platsen. Läser alltid läget nu (_hassLive), även under Tidsresan.
import { KAMEROR } from "./kamdata.js";

export const VILA_MS = 120e3, RING_MS = 30e3, NATT = [22, 6];
const RINGER = KAMEROR.filter((c) => c.sensorer.besokare).map((c) => ({ ent: c.sensorer.besokare, kam: c }));
import { esc, stilEl } from "../oversikt.js";
export const arNatt = (d) => d.getHours() >= NATT[0] || d.getHours() < NATT[1];

const CSS = `
  .sgnatt{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;width:100%;margin:0;padding:0;border:0;border-radius:0;background:rgba(0,0,0,.94);color:#c9c2b4;font:inherit;cursor:pointer;touch-action:none}
  .sgnatt[hidden],.sgring[hidden]{display:none}
  .sgnatt b{font-size:5rem;font-weight:300;line-height:1}
  .sgnatt :is(b,span){padding:4px 16px;border-radius:var(--sg-r,10px);background:#000}
  .sgnatt span{font-size:1.25rem}
  .sgnatt:focus-visible{outline:3px solid #c9c2b4;outline-offset:-8px}
  .sgring{position:fixed;z-index:9001;left:50%;top:16px;transform:translateX(-50%);box-sizing:border-box;width:min(640px,calc(100vw - 24px));max-height:calc(100vh - 32px);overflow:auto;padding:14px;background:var(--sg-yta-panel);color:var(--sg-text);border:3px solid var(--sg-aktiv);border-radius:var(--sg-r-stor);box-shadow:0 8px 40px rgba(0,0,0,.6)}
  .sgring p{margin:0 0 10px;font-size:1.5rem;font-weight:700}
  .sgring img{display:block;width:100%;max-height:55vh;object-fit:contain;background:#000;border-radius:var(--sg-r)}
  .sgring .kn{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
  .sgring button{flex:1 1 8em;min-height:64px;padding:0 16px;font:inherit;font-size:var(--sg-fs-l);color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);cursor:pointer}
  .sgring button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}`;

export default {
  start(ctx) {
    const k = (this.k = ctx.kort), rot = ctx.rot;
    this.sen = Date.now(); this.vilar = false; this.ringde = {}; this.larmSett = null; this.ring = null;
    this.stil = stilEl(CSS);
    const n = (this.natt = document.createElement("button")); n.type = "button"; n.className = "sgnatt"; n.hidden = true;
    n.setAttribute("aria-label", "Väck skärmen"); n.innerHTML = "<b></b><span>Tryck för att väcka</span>";
    // click, inte pointerdown: försvann rutan redan när fingret sätts ned skulle släppet träffa knappen under
    n.addEventListener("click", (e) => { e.stopPropagation(); this.vack(); });
    const r = (this.ringEl = document.createElement("div")); r.className = "sgring"; r.hidden = true; r.innerHTML = `<div role="alert"></div><div class="inne"></div>`;
    r.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const c = this.ring && this.ring.kam; this.stangRing(); if (b.dataset.a === "visa" && c) k._flygTill(c.lage[0], c.lage[1], 14); });
    rot.append(this.stil, n, r);
    this.rort = (e) => { if (!this.natt.hidden && e.type === "keydown") { if (e.key === "Tab" || e.key === "Shift") return; e.preventDefault(); e.stopPropagation(); this.vack(); return; } this.sen = Date.now(); this.vilar = false; };
    for (const t of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.addEventListener(t, this.rort, { capture: true, passive: t !== "keydown" });
    this.t = setInterval(() => this.kolla(), 5000);
    this.uppdatera();   // utgångsläget: det som redan ringer eller larmar räknas inte som nytt, allt efter det gör det
  },
  stopp() {
    clearInterval(this.t); this.stangRing();
    for (const t of ["pointerdown", "pointermove", "wheel", "keydown", "touchstart"]) window.removeEventListener(t, this.rort, { capture: true });
    for (const el of [this.stil, this.natt, this.ringEl]) el.remove();
  },
  nu() { return new Date(); },
  vack() { const hade = this.k.shadowRoot.activeElement === this.natt; this.natt.hidden = true; this.sen = Date.now(); this.vilar = false; if (hade) this.k._canvas.focus({ preventScroll: true }); },
  larm() { const L = this.k._larm; return (L && L.nu) || []; },

  kolla() {
    const natt = arNatt(this.nu());
    if (!this.natt.hidden) { if (!natt || this.larm().length) this.natt.hidden = true; else this.klocka(); }
    if (Date.now() - this.sen < VILA_MS || this.ring) return;
    if (!this.vilar) { this.vilar = true; this.hem(natt).catch((e) => console.error("sg-hus-3d: vila", e)); }
    if (natt && this.natt.hidden && !this.k._vilo && !this.larm().length && this.k.isConnected && this.k.offsetParent !== null) { this.klocka(); this.natt.hidden = false; }
  },
  klocka() { const t = this.nu().toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" }), b = this.natt.querySelector("b"); if (b.textContent !== t) b.textContent = t; },

  // osparat någonstans? Då pausas allt där det står (Husritaren, Inred, ett ark med ändringar, en öppen fråga)
  osparat() {
    const k = this.k, L = k._lage, v = k._ark && k._ark.v;
    if (L.pagar || k.shadowRoot.querySelector("dialog.sg-fraga[open]")) return true;
    if (L.aktiva().some((x) => L.osparat(x))) return true;
    try { return !!v && (v.osparatAntal > 0 || !!(v.osparat && v.osparat())); } catch (e) { return true; }
  },
  async hem(natt) {
    const k = this.k; if (!k._scen || this.osparat()) return false;
    if (k._gaPa) { const ga = k._fn.aktiva.get("ga"); if (ga) ga.av(true); }
    const tid = k._fn.aktiva.get("tid"); if (k._tidT != null && tid) tid.satt(null);
    if (k._ark.v) await k._ark.stang({ tyst: true });
    if (!(await k._lage.byt("styr"))) return false;
    if (k._vald) k._stangPanel(false);
    k._tillbakaRensa();
    const inne = k._config.start === "inomhus" ? 1 : 0, lugn = natt || k._utanRorelse();
    if (k._visning !== inne) k._sattVisning(inne, !lugn);
    k._aterstallVy(lugn); k._ritaNu();
    if (k._lagesrad) { k._lagesrad.utfalld = false; k._lagesrad.ordna(true); }
    if (k._kort.getBoundingClientRect().top < -40) k._kort.scrollIntoView({ block: "start" });
    return true;
  },

  uppdatera() {
    const k = this.k, h = k._hassLive; if (!h || !h.states) return;
    for (const r of RINGER) {
      const s = h.states[r.ent], nu = s && s.state, fore = this.ringde[r.ent]; this.ringde[r.ent] = nu;
      if (nu === "on" && fore === "off") this.visaRing(r);   // bara en riktig ändring av → på, inte när sidan öppnas eller sensorn kommer tillbaka
    }
    const L = this.larm(), ids = L.map((x) => x.id + x.t), nya = this.larmSett ? L.filter((x) => !this.larmSett.includes(x.id + x.t)) : [];
    this.larmSett = ids;
    if (nya.length) {
      const vilade = this.vilar || !this.natt.hidden; this.vack();
      if (vilade && k._fn.profil() === "alla" && k._entPunkt(nya[0].id)) k._flygTillEnt(nya[0].id);   // den som arbetar i kortet får behålla sin vy
    }
  },

  // ---------- dörrklockan ----------
  visaRing(r) {
    const k = this.k; this.stangRing(); this.vack(); this.ring = r;
    const bild = k._fn.profil() === "alla";
    this.ringEl.hidden = false;
    this.ringEl.querySelector("[role=alert]").innerHTML = `<p>Det ringer på dörren</p>`;
    this.ringEl.querySelector(".inne").innerHTML = (bild ? `<img alt="Kamerabild från ${esc(r.kam.namn)}" referrerpolicy="same-origin">` : "") +
      `<div class="kn">${bild ? `<button type="button" data-a="visa">Visa i huset</button>` : ""}<button type="button" data-a="stang">Stäng</button></div>`;
    const img = this.ringEl.querySelector("img");
    const ny = () => { const s = k._hassLive.states[r.kam.bild], src = s && s.attributes.entity_picture; if (!src) { img.hidden = true; return; } img.hidden = false; img.src = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(); };
    if (img) { img.onerror = () => { img.hidden = true; }; ny(); this.bildT = setInterval(ny, 3000); }
    let kvar = RING_MS;   // WCAG 2.2.1: tiden står stilla medan någon pekar på rutan eller har fokus i den
    this.ringT = setInterval(() => { if (this.ringEl.matches(":hover") || this.ringEl.contains(k.shadowRoot.activeElement)) return; kvar -= 1000; if (kvar <= 0) this.stangRing(); }, 1000);
  },
  stangRing() {
    clearInterval(this.bildT); clearInterval(this.ringT); this.ring = null;
    if (!this.ringEl || this.ringEl.hidden) return;
    const hade = this.ringEl.contains(this.k.shadowRoot.activeElement);
    this.ringEl.hidden = true; this.ringEl.querySelector(".inne").replaceChildren(); this.ringEl.querySelector("[role=alert]").replaceChildren();
    if (hade) this.k._canvas.focus({ preventScroll: true });
  },
};
