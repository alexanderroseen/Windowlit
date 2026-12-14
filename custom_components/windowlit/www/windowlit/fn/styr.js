// U5 Styrning (UX-DJUP "Riktlinjer för U5"; REGISTER UG-V4, UD-U5, UD-DV8, U6b-2, NP-1, NP-13r).
// ALL styrning av enheter går genom den här modulen: kortets _anrop() → Styr.tjanst() är den enda vägen till hass.callService.
// - Tryck växlar ljus, strömbrytare, fläktar och TV. Allt annat (givare, kameror, lås, portar) öppnar "Visa" som förut.
// - Kvitto direkt: det väntade läget läggs ovanpå hass (over()), så att symbol, golv, knappar och moduler byter samtidigt.
//   Svarar enheten inte inom SVAR_MS går läget tillbaka och kvittot säger vilken. Grupper får "Ångra" (ANGRA_MS, pausas vid fokus/pekare).
// - Fysisk effekt (lås, port, larm, siren, ventil) kräver alltid en bekräftelse med klartext. Samma fråga före "stäng av" för frys, router m.m.
// - Tidsresan är skrivskyddad: inget anrop lämnar kortet (även spärr i fn/tid.js, vy()).
import { fraga } from "./stil.js";
import { listaKort } from "./sprak.js";

export const SVAR_MS = 5000, ANGRA_MS = 8000, HALL_MS = 500, RORELSE_PX = 8;
const FYSISK = new Set(["lock", "cover", "valve", "alarm_control_panel", "siren"]);
const PA_AV = new Set(["switch", "fan", "input_boolean", "humidifier"]);
const VIKTIG = /frys|kyl|freezer|fridge|router|modem|server|proxmox|\bnas\b|deco|unifi|pump|varmvatten|akvari|larm/i;
const DOD = new Set(["unavailable", "unknown"]);
const ORD = { on: "På", off: "Av", unavailable: "Svarar inte", unknown: "Okänt", locked: "Låst", unlocked: "Olåst", locking: "Låser", unlocking: "Låser upp", jammed: "Har fastnat",
  open: "Öppen", closed: "Stängd", opening: "Öppnar", closing: "Stänger", playing: "Spelar", paused: "Pausad", idle: "Väntar", standby: "Viloläge", buffering: "Laddar", docked: "I dockan", cleaning: "Städar", returning: "På väg hem" };
const FRAGOR = {
  "lock.unlock": ["Lås upp", "Dörren går att öppna utifrån tills den låses igen."], "lock.open": ["Öppna", "Dörren öppnas."], "lock.lock": ["Lås", ""],
  "cover.open_cover": ["Öppna", "Kontrollera att vägen är fri."], "cover.close_cover": ["Stäng", "Kontrollera att vägen är fri."], "cover.toggle": ["Öppna eller stäng", "Kontrollera att vägen är fri."],
  "valve.open_valve": ["Öppna", ""], "valve.close_valve": ["Stäng", ""], "siren.turn_on": ["Starta", "Sirenen låter högt."], "siren.turn_off": ["Stäng av", ""],
};
import { esc, stilEl } from "../oversikt.js";
const dom = (e) => String(e).split(".")[0];
const paLage = (e, s) => (dom(e) === "media_player" ? !["off", "standby"].includes(s.state) : s.state === "on");
const TV_SAKER = new Set(["on", "off", "standby", "playing", "paused", "buffering"]);   // TV-LJ: lägen som säger om skärmen är på eller av
export const renEnt = (e) => String(e || "").replace(/#\d+$/, "");   // en av flera spotar (fn/spotar3d.js) styrs av sin entitet

const STYR_CSS = `
  .sgkvitto{position:absolute;left:50%;transform:translateX(-50%);z-index:6;box-sizing:border-box;display:flex;align-items:center;gap:4px 12px;max-width:calc(100% - 20px);width:max-content;
    padding:4px 6px 4px 14px;min-height:52px;border-radius:var(--sg-r-stor);background:var(--sg-yta-panel);color:var(--sg-text);border:1px solid var(--sg-kant);font-size:var(--sg-fs);line-height:1.3}
  .sgkvitto.tom{visibility:hidden;pointer-events:none;top:0}
  .sgkvitto{flex-wrap:wrap}   /* 200 % text: Ångra på egen rad i stället för en bokstav per rad (PNL-7) */
  .sgkvitto .sgkv-t{flex:1 1 9ch;min-width:0;overflow-wrap:anywhere;padding-right:8px}
  .sgkvitto.fel{border:2px solid var(--sg-varning)}
  .sgkvitto button{flex:0 0 auto;min-height:44px;min-width:44px;padding:0 14px;font:inherit;font-weight:700;color:var(--sg-aktiv-text);background:var(--sg-aktiv);border:1px solid var(--sg-aktiv);border-radius:var(--sg-r);cursor:pointer}
  .sgkvitto button[hidden]{display:none}
  .sgkvitto button:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
`;

export class Styr {
  constructor(k) { this.k = k; this.vantar = new Map(); this.ver = 0; this.cache = null; this.el = null; this.angraFn = null; this.arkSig = ""; }

  montera(rot) {
    const st = stilEl(STYR_CSS); rot.appendChild(st);
    const el = (this.el = document.createElement("div")); el.className = "sgkvitto tom";
    el.innerHTML = `<span class="sgkv-t" role="status" aria-live="polite"></span><button type="button" data-sg="angra-styr" hidden>Ångra</button>`;
    this.k._kort.appendChild(el);
    el.querySelector("button").addEventListener("click", () => this.angra());
    for (const ev of ["pointerenter", "focusin"]) el.addEventListener(ev, () => clearTimeout(this.kvT));   // WCAG 2.2.1: tiden står still medan man är där
    for (const ev of ["pointerleave", "focusout"]) el.addEventListener(ev, () => { if (!el.classList.contains("tom")) this.kvTid(); });
    // före OrbitControls, som avbryter flygningen vid pointerdown
    this.k._ram_el.addEventListener("pointerdown", () => { const c = this.k._kam; this.flog = !!c && performance.now() - c.t0 < c.dur; }, true);
    this.flytta = () => { if (!el.classList.contains("tom")) this.placera(); };
  }
  // kortet tas bort eller byggs om: inga väntande lägen eller timrar blir kvar
  stopp() {
    for (const p of this.vantar.values()) clearTimeout(p.t);
    this.vantar.clear(); this.ver++; this.cache = null; this.dolj();
  }

  // ---------- vad är det för sak? ----------
  // "ljus" | "pa" | "tv" = tryck växlar; null = tryck visar
  styrbar(ent) {
    const d = dom(ent); if (d === "light") return "ljus";
    if (PA_AV.has(d)) return "pa";
    if (d === "media_player") {
      const s = this.k._stat(ent), tv = ((this.k._data && this.k._data.tv) || []).some((t) => (t.spelare || []).includes(ent));
      return tv || (s && s.attributes && s.attributes.device_class === "tv") ? "tv" : null;
    }
    return null;
  }
  fysisk(ent) { return FYSISK.has(dom(ent)); }
  svarar(ent) { const s = this.k._stat(ent); return !!s && !DOD.has(s.state); }
  pa(ent) { return this.svarar(ent) && paLage(ent, this.k._stat(ent)); }
  // valet i snabbmenyn (alla skärmar) går före; utan val frågas bara före "stäng av" för sådant som brukar stå på
  fragaForst(ent, pa) { const v = this.k._vanliga && this.k._vanliga.fraga[ent]; return typeof v === "boolean" ? v : !pa && this.styrbar(ent) === "pa" && VIKTIG.test(ent + " " + this.k._namn(ent)); }
  // läget med samma ord överallt: tänd/släckt för ljus, på/av för apparater (DV8)
  lageText(ent) {
    const s = this.k._stat(ent); if (!s) return "Finns inte";
    const d = dom(ent), a = s.attributes || {};
    if (DOD.has(s.state)) return ORD[s.state];
    if (d === "light") return s.state === "on" ? `Tänd${a.brightness != null ? ` · ${Math.max(1, Math.round(a.brightness / 2.55))} %` : ""}` : "Släckt";
    if (ORD[s.state]) return ORD[s.state];
    const h = this.k._hass; try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch (e) { /* visa rått */ }
    return s.state + (a.unit_of_measurement ? " " + a.unit_of_measurement : "");
  }
  // .sg-brytare för en entitet (stilen i fn/stil.js); hela raden är tryckytan
  brytare(ent, o = {}) {
    const s = this.svarar(ent), pa = this.pa(ent), n = o.namn || this.k._namn(ent), lage = this.lageText(ent), pct = /· (\d+ %)/.exec(lage);
    return `<button type="button" class="sg-brytare" role="switch" aria-checked="${pa}" aria-label="${esc(n)}${pct ? ", " + pct[1] : ""}${s ? "" : ", svarar inte"}"${s ? "" : ' aria-disabled="true"'}${this.vantar.has(ent) ? ' aria-busy="true"' : ""} data-act="toggle" data-e="${esc(ent)}" data-key="t-${esc(ent)}">` +
      `<span class="sg-br-namn">${esc(n)}</span><span class="sg-br-lage">${esc(lage)}</span><span class="sg-br-spar" aria-hidden="true"></span></button>`;
  }

  // ---------- spärrar ----------
  // spärrat så fort en annan tid än nu är vald – även medan historiken laddas, saknas eller tiden ligger framåt
  tidModul() { const F = this.k._fn, m = F && F.aktiva && F.aktiva.get("tid"); return m && m.t != null ? m : null; }
  tidsresa() { return !!(this.k._hass && this.k._hass.tidsresa != null) || !!this.tidModul(); }
  sparrad(ent) {   // true = får inte styras här, och användaren har fått veta varför
    const k = this.k;
    if (this.tidsresa()) { const m = this.tidModul(); if (m) m.sparr(); return true; }   // "tryck Nu för att styra"
    if ((k._fn && k._fn.bara()) || !k.profilTillater(ent)) { k._sparrMedd(); return true; }
    const kan = k._hass && k._hass.kan;   // F2b-1: källan i "bara visa" (MQTT innan styrning slagits på för skärmen)
    if (kan && kan.styra === false) { this.kvitto(k._hass.kallaLage && k._hass.kallaLage.kanStyra ? "Bara visa. Slå på styrning i raden överst." : "Bara visa: den här skärmen styr ingenting."); return true; }
    const sp = this.kallaSparr(ent); if (sp) { this.kvitto(sp, { fel: true }); return true; }
    return false;
  }

  // F2b-1a: källans spärrtext eller ""
  kallaSparr(ent) { const h = this.k._hass; return (h && h.styrSparr && h.styrSparr(ent)) || ""; }

  // Den enda vägen till callService. Ger true om anropet gick fram, annars false.
  async tjanst(d, t, ent, extra, o = {}) {
    const k = this.k;
    if (this.sparrad(ent)) return false;
    if (!k._hass || !k._hass.callService) return false;
    if ((FYSISK.has(d) || this.fysisk(ent)) && t !== "stop_cover") {   // Stopp ska gå direkt
      const f = FRAGOR[d + "." + t] || ["Styr", ""];
      if (!(await fraga(k, { titel: `${f[0]}: ${k._namn(ent)}?`, text: f[1], ja: f[0], nej: "Avbryt", farlig: !/lock\.lock|close_/.test(d + "." + t) }))) return false;
      if (this.sparrad(ent)) return false;   // Tidsresan eller profilen kan ha bytts medan frågan stod
    }
    try { await k._hass.callService(d, t, Object.assign({ entity_id: ent }, extra)); return true; }
    catch (e) { console.warn("sg-hus-3d: styrning", ent, e); if (!o.tyst) this.kvitto(e && e.kod ? e.message : `${k._namn(ent)} gick inte att styra. Försök igen.`, { fel: true }); return false; }   // F2b-1: källans klartext
  }

  // ---------- tryck, håll ----------
  // ett tryck i 3D eller på en bildpunkt. true = trycket styrde något (dubbeltryck ska då varken centrera eller växla tillbaka)
  tryck(ent) {
    const k = this.k; ent = renEnt(ent);
    if (dom(ent) === "media_player" && k.getAttribute("data-design") === "2" && !this.tidsresa() && !(k._lagesrad && k._lagesrad.aktiv && k._lage.lage === "planera")) {   // N9b (MUS-1): Spelar nu-panelen
      import("./spelarpanel.js").then((m) => m.spelarpanel(k).oppna(ent)).catch((e) => { console.error("sg-hus-3d: spelarpanel", e); k._moreInfo(ent); });
      return true;
    }
    if (!this.styrbar(ent) || this.tidsresa() || (k._lagesrad && k._lagesrad.aktiv && k._lage.lage === "planera")) { k._moreInfo(ent); return false; }   // Planera: man placerar, inget tänds av misstag
    const nu = performance.now(), f = this.nyss; if (f && f.ent === ent && nu - f.t < 380) return true;   // dubbeltryck växlar inte tillbaka
    if (this.flog) return true;   // kameran flög när fingret sattes ned: trycket kan ha träffat fel sak
    if (dom(ent) === "light") {   // UX 2026-12-12: ett tryck i 3D tänder/släcker inte (sambon sov) – första trycket frågar, andra trycket på samma lampa inom 5 s gör det
      const b = this.bek; if (!b || b.ent !== ent || nu - b.t > 5000) { this.bek = { ent, t: nu }; this.kvitto(`${this.pa(ent) ? "Släck" : "Tänd"} ${k._namn(ent)}? Tryck på lampan igen.`, { tyst: true }); return true; }
      this.bek = null;
    }
    this.nyss = { ent, t: nu };
    const tv = ((k._data && k._data.tv) || []).find((t) => (t.spelare || []).includes(ent)); if (tv) { this.tvVaxla(tv); return true; }
    const ute = (k._ute || []).find((u) => u.ent.length > 1 && u.ent.includes(ent)), alla = ute ? ute.ent : [ent];
    this.satt(alla, !alla.some((e) => this.pa(e)), { namn: ute ? k._namn(ent) : undefined, kvitto: true });
    return true;
  }

  // en TV kan ha flera spelare i HA (TV:n, Chromecast …): av = alla som är igång, på = den första som svarar
  // TV-LJ (ägaren 2026-12-09): TV:n är igång när själva skärmen är på. En spelare med device_class "tv" och ett säkert läge
  // (på/av, inte "idle") bestämmer – en Apple TV, Chromecast eller Music Assistant som står på "paused"/"idle" tänder den inte.
  // Finns ingen sådan räknas bara spelare som verkligen spelar. Samma regel i 3D-skärmen, barnvakten och knappen.
  tvSkarm(t) {
    return (t.spelare || []).filter((e) => { const s = this.k._stat(e); return this.svarar(e) && s.attributes && s.attributes.device_class === "tv" && TV_SAKER.has(s.state); });
  }
  tvIgang(t) {
    const sk = this.tvSkarm(t);
    if (sk.length) return sk.some((e) => this.pa(e));
    return (t.spelare || []).some((e) => { const s = this.k._stat(e); return !!s && ["playing", "buffering"].includes(s.state); });
  }
  tvVaxla(t) {
    const ok = (t.spelare || []).filter((e) => this.svarar(e)), sk = this.tvSkarm(t), igang = this.tvIgang(t);
    if (!ok.length) return this.kvitto(`${t.namn} svarar inte just nu.`, { fel: true });
    const mal = igang ? (sk.length ? sk : ok).filter((e) => this.pa(e)) : [sk[0] || ok[0]];   // av: skärmen (inte Apple TV:n); på: skärmen först
    return this.satt(mal.length ? mal : ok.filter((e) => this.pa(e)), !igang, { namn: t.namn, kvitto: true });
  }

  vaxla(ent, o) { return this.satt([ent], !this.pa(ent), o); }

  // slår på eller av en eller flera. o.namn: gruppens namn i kvittot, o.angra: erbjud Ångra, o.kvitto: säg vad som hände, o.extra: {entitet: tjänstedata}
  async satt(ents, pa, o = {}) {
    const k = this.k; ents = [...new Set(ents.map(renEnt))]; if (!ents.length) return false;
    let fa = ents.filter((e) => k.profilTillater(e));
    const sp = fa.filter((e) => this.kallaSparr(e));
    if (sp.length && !this.tidsresa() && !(k._fn && k._fn.bara())) { this.kvitto(sp.length === 1 ? this.kallaSparr(sp[0]) : `${listaKort(k._hass, sp.map((e) => k._namn(e)))} styrs bara från Home Assistant.`, { fel: true }); fa = fa.filter((e) => !sp.includes(e)); if (!fa.length) return false; }
    if (this.tidsresa() || (k._fn && k._fn.bara()) || !fa.length) { this.sparrad(ents[0]); return false; }
    const doda = fa.filter((e) => !this.svarar(e)); let mal = fa.filter((e) => this.svarar(e) && this.pa(e) !== pa);
    if (!mal.length) { if (doda.length) this.kvitto(`${listaKort(k._hass, doda.map((e) => k._namn(e)))} svarar inte just nu.`, { fel: true }); return false; }
    const fr = mal.filter((e) => this.fragaForst(e, pa));
    if (fr.length) {
      if (!(await fraga(k, { titel: `${pa ? "Sätt på" : "Stäng av"} ${listaKort(k._hass, fr.map((e) => k._namn(e)))}?`, text: pa ? "Den är inställd på att fråga först." : "Brukar vara på, eller är inställd på att fråga först.", ja: pa ? "Sätt på" : "Stäng av", nej: "Avbryt", farlig: !pa }))) return false;
      mal = mal.filter((e) => this.svarar(e) && this.pa(e) !== pa); if (!mal.length || this.sparrad(mal[0])) return false;
    }
    const fore = mal.map((e) => [e, this.minns(e)]), ljus = mal.every((e) => dom(e) === "light"), namn = o.namn || listaKort(k._hass, mal.map((e) => k._namn(e)));
    const angra = o.angra ? () => this.satt(fore.map((f) => f[0]), !pa, { namn: `${namn} (ångrat)`, kvitto: true, extra: Object.fromEntries(fore) }) : null;
    const omg = { kvar: new Set(mal), fel: [], angra: mal.length > 1 ? angra : null };
    for (const e of mal) this.vanta(e, pa, omg);
    this.rita();
    if (o.kvitto || o.angra) this.kvitto(`${namn}: ${ljus ? (pa ? "tänt" : "släckt") : pa ? "på" : "av"}`, { angra });
    await Promise.all(mal.map(async (e) => { if (!(await this.tjanst(dom(e), pa ? "turn_on" : "turn_off", e, pa && o.extra && o.extra[e], { tyst: true }))) this.klar(e, false, omg); }));
    return true;
  }

  // ---------- Ångra ----------
  minns(e) {   // det som behövs för att tända lampan likadant igen
    const a = (this.k._stat(e) || {}).attributes || {}, ut = {};
    if (dom(e) !== "light" || !this.pa(e)) return ut;
    if (a.brightness != null) ut.brightness = a.brightness;
    if (a.color_mode === "color_temp" && a.color_temp_kelvin) ut.color_temp_kelvin = a.color_temp_kelvin;
    else if (["hs", "rgb", "xy", "rgbw", "rgbww"].includes(a.color_mode) && Array.isArray(a.rgb_color)) ut.rgb_color = a.rgb_color;
    return ut;
  }
  angra() { const f = this.angraFn; this.dolj(true); if (f) f(); }

  // ---------- väntat läge ovanpå hass ----------
  vanta(e, pa, omg) {
    const f = this.vantar.get(e); if (f) { clearTimeout(f.t); f.omg.kvar.delete(e); }
    const s = ((this.k._hassLive || {}).states || {})[e], p = { pa, omg, stamp: f && s ? s.last_updated : null };   // andra trycket i rad: läget från före trycket räknas inte som svar
    p.t = setTimeout(() => this.klar(e, this.svarat(e, pa), omg), SVAR_MS);
    this.vantar.set(e, p); this.ver++;
  }
  livePa(e) { const h = this.k._hassLive, s = h && h.states && h.states[e]; return !s || DOD.has(s.state) ? null : paLage(e, s); }
  svarat(e, pa) { const l = this.livePa(e); return l === pa || (l === null && !pa && dom(e) === "media_player"); }   // många TV-spelare försvinner ur nätet när de stängs av
  avsluta(e, p, ok) {
    clearTimeout(p.t); this.vantar.delete(e); this.ver++;
    p.omg.kvar.delete(e); if (!ok) p.omg.fel.push(e);
    if (!p.omg.kvar.size && p.omg.fel.length) this.kvitto(`${listaKort(this.k._hass, p.omg.fel.map((x) => this.k._namn(x)))} svarade inte. Försök igen.`, { fel: true, angra: p.omg.angra });
  }
  klar(e, ok, omg) {
    const p = this.vantar.get(e); if (!p || p.omg !== omg) return;
    this.avsluta(e, p, ok); this.rita();
  }
  // anropas först i kortets set hass: samma slags vy som Tidsresan (Object.create), men med de väntade lägena
  over(h) {
    if (!this.vantar.size || !h || !h.states) return h;
    for (const [e, p] of [...this.vantar]) if (this.svarat(e, p.pa) && !(p.stamp && (h.states[e] || {}).last_updated === p.stamp)) this.avsluta(e, p, true);
    if (!this.vantar.size) return h;
    if (this.cache && this.cache.h === h && this.cache.ver === this.ver) return this.cache.v;
    const v = Object.create(h), st = Object.assign({}, h.states);
    for (const [e, p] of this.vantar) if (st[e]) st[e] = Object.assign({}, st[e], { state: p.pa ? "on" : "off" });
    v.states = st; this.cache = { h, ver: this.ver, v };
    return v;
  }
  rita() { const k = this.k; if (k._hassLive && k.isConnected) k.hass = k._hassLive; }
  // rummets ark visar även sådant som inte ritas i 3D (strömbrytare, fläktar): ritas om när något av det ändras
  efterHass() {
    if (this.k._meny) this.k._meny.uppdatera();
    if (this.k._spelare) this.k._spelare.uppdatera();
    if (this.k._vanliga) this.k._vanliga.uppdatera();
    const k = this.k, L = k._lagesrad, ark = L && L.rumArk(), st = k._hass && k._hass.states; if (!ark || !st) { this.arkSig = ""; return; }
    let sig = ark.g;
    for (const b of k._ark.el.querySelectorAll(".sgark-inre .sg-rad[data-e]")) { const e = b.dataset.e, s = st[e]; sig += "|" + (s ? s.state + ((s.attributes || {}).brightness || "") + (this.vantar.has(e) ? "*" : "") : ""); }
    if (sig === this.arkSig) return;
    this.arkSig = sig; L.visa(false);
  }

  // ---------- kvittot ----------
  kvitto(txt, o = {}) {
    const el = this.el; if (!el) return;
    const b = el.querySelector("button");
    if (!o.angra && b === this.k.shadowRoot.activeElement) this.fokusUr();
    this.angraFn = o.angra || null; b.hidden = !o.angra;
    el.classList.toggle("fel", !!o.fel); el.classList.remove("tom");
    const t = el.querySelector(".sgkv-t");   // R6-11: tysta mellanlägen (nedräkningen) läses inte upp, bara slutet
    t.setAttribute("aria-live", o.tyst ? "off" : "polite"); t.textContent = txt;
    this.placera();
    window.addEventListener("scroll", this.flytta, { capture: true, passive: true });
    this.kvTid();
  }
  kvTid() { clearTimeout(this.kvT); this.kvT = setTimeout(() => this.dolj(), this.angraFn || this.el.classList.contains("fel") ? ANGRA_MS : 3500); }
  // nederst i bilden när den syns, annars nederst på skärmen – kvittot hamnar aldrig utanför synfältet
  placera() {
    const el = this.el, kort = this.k._kort.getBoundingClientRect(), ram = this.k._ram_el.getBoundingClientRect(), h = el.offsetHeight, vh = window.innerHeight;
    const iBild = ram.bottom > h + 70, botten = Math.min(iBild ? ram.bottom : kort.bottom, vh);
    let top = Math.max(10, Math.round(botten - kort.top - h - 10 - (parseFloat(this.k._kort.style.getPropertyValue("--sg-lagh")) || 0)));
    // PNL-8: telefon med öppen panel – kvittot ovanför panelen, aldrig över dess innehåll (Hög: över knappraden överst en stund)
    const p = this.k._panel;
    if (iBild && p && !p.hidden && this.k._kort.classList.contains("smal")) top = Math.max(10, Math.round(p.getBoundingClientRect().top - kort.top - h - 8));
    el.style.top = top + "px";
    el.style.left = Math.round(iBild ? ram.left - kort.left + ram.width / 2 : kort.width / 2) + "px";
  }
  fokusUr() { const A = this.k._ark && this.k._ark.el, t = (A && !A.hidden && A.querySelector("[data-key=alla]")) || this.k._canvas; if (t) t.focus({ preventScroll: true }); }
  dolj(fokus) {
    const el = this.el; if (!el) return;
    clearTimeout(this.kvT); window.removeEventListener("scroll", this.flytta, { capture: true });
    const a = this.k.shadowRoot && this.k.shadowRoot.activeElement;
    if (fokus && a && el.contains(a)) this.fokusUr();
    this.angraFn = null; el.classList.add("tom"); el.classList.remove("fel"); el.querySelector("button").hidden = true; el.querySelector(".sgkv-t").textContent = "";
  }
}
