// U5 Styrning (UX-DJUP "Riktlinjer för U5"; REGISTER UG-V4, UD-U5, UD-DV8, U6b-2, NP-1, NP-13r).
// ALL styrning av enheter går genom den här modulen: kortets _anrop() → Styr.tjanst() är den enda vägen till hass.callService.
// - Tryck växlar ljus, strömbrytare, fläktar och TV. Allt annat (givare, kameror, lås, portar) öppnar "Visa" som förut.
// - Kvitto direkt: det väntade läget läggs ovanpå hass (over()), så att symbol, golv, knappar och moduler byter samtidigt.
//   Svarar enheten inte inom SVAR_MS går läget tillbaka och kvittot säger vilken. Grupper får "Ångra" (ANGRA_MS, pausas vid fokus/pekare).
// - Fysisk effekt (lås, port, larm, siren, ventil) kräver alltid en bekräftelse med klartext. Samma fråga före "stäng av" för frys, router m.m.
// - Tidsresan är skrivskyddad: inget anrop lämnar kortet (även spärr i fn/tid.js, vy()).
import { WORD } from "./text.js";
import { ask } from "./stil.js";
import { listCard } from "./sprak.js";

export const REPLY_MS = 5000, UNDO_MS = 8000, HOLD_MS = 500, MOTION_PX = 8;
const PHYSICAL = new Set(["lock", "cover", "valve", "alarm_control_panel", "siren"]);
const ON_OF = new Set(["switch", "fan", "input_boolean", "humidifier"]);
const IMPORTANT = /frys|kyl|freezer|fridge|router|modem|server|proxmox|\bnas\b|deco|unifi|pump|varmvatten|akvari|larm/i;
const DEAD = new Set(["unavailable", "unknown"]);
const QUESTIONS = {
  "lock.unlock": ["Lås upp", "Dörren går att öppna utifrån tills den låses igen."], "lock.open": ["Öppna", "Dörren öppnas."], "lock.lock": ["Lås", ""],
  "cover.open_cover": ["Öppna", "Kontrollera att vägen är fri."], "cover.close_cover": ["Stäng", "Kontrollera att vägen är fri."], "cover.toggle": ["Öppna eller stäng", "Kontrollera att vägen är fri."],
  "valve.open_valve": ["Öppna", ""], "valve.close_valve": ["Stäng", ""], "siren.turn_on": ["Starta", "Sirenen låter högt."], "siren.turn_off": ["Stäng av", ""],
};
import { esc, styleEl } from "../oversikt.js";
const dom = (e) => String(e).split(".")[0];
const onMode = (e, s) => (dom(e) === "media_player" ? !["off", "standby"].includes(s.state) : s.state === "on");
const TV_THINGS = new Set(["on", "off", "standby", "playing", "paused", "buffering"]);   // TV-LJ: lägen som säger om skärmen är på eller av
export const cleanEnt = (e) => String(e || "").replace(/#\d+$/, "");   // en av flera spotar (fn/spotar3d.js) styrs av sin entitet

const CONTROL_CSS = `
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

export class Control {
  constructor(k) { this.k = k; this.waiting = new Map(); this.ver = 0; this.cache = null; this.el = null; this.undoFn = null; this.sheetSig = ""; }

  mount(rotation) {
    const st = styleEl(CONTROL_CSS); rotation.appendChild(st);
    const el = (this.el = document.createElement("div")); el.className = "sgkvitto tom";
    el.innerHTML = `<span class="sgkv-t" role="status" aria-live="polite"></span><button type="button" data-sg="angra-styr" hidden>Ångra</button>`;
    this.k._card.appendChild(el);
    el.querySelector("button").addEventListener("click", () => this.undo());
    for (const ev of ["pointerenter", "focusin"]) el.addEventListener(ev, () => clearTimeout(this.kvT));   // WCAG 2.2.1: tiden står still medan man är där
    for (const ev of ["pointerleave", "focusout"]) el.addEventListener(ev, () => { if (!el.classList.contains("tom")) this.kvTime(); });
    // före OrbitControls, som avbryter flygningen vid pointerdown
    this.k._frame_el.addEventListener("pointerdown", () => { const c = this.k._cctv; this.flew = !!c && performance.now() - c.t0 < c.dur; }, true);
    this.relocate = () => { if (!el.classList.contains("tom")) this.putAt(); };
  }
  // kortet tas bort eller byggs om: inga väntande lägen eller timrar blir kvar
  stop() {
    for (const p of this.waiting.values()) clearTimeout(p.t);
    this.waiting.clear(); this.ver++; this.cache = null; this.hide();
  }

  // ---------- vad är det för sak? ----------
  // "ljus" | "pa" | "tv" = tryck växlar; null = tryck visar
  controllable(ent) {
    const d = dom(ent); if (d === "light") return "light";
    if (ON_OF.has(d)) return "turnedOn";
    if (d === "media_player") {
      const s = this.k._stat(ent), tv = ((this.k._data && this.k._data.tv) || []).some((t) => (t.player || []).includes(ent));
      return tv || (s && s.attributes && s.attributes.device_class === "tv") ? "tv" : null;
    }
    return null;
  }
  physical(ent) { return PHYSICAL.has(dom(ent)); }
  responding(ent) { const s = this.k._stat(ent); return !!s && !DEAD.has(s.state); }
  turnedOn(ent) { return this.responding(ent) && onMode(ent, this.k._stat(ent)); }
  // valet i snabbmenyn (alla skärmar) går före; utan val frågas bara före "stäng av" för sådant som brukar stå på
  askFirst(ent, turnedOn) { const v = this.k._common && this.k._common.ask[ent]; return typeof v === "boolean" ? v : !turnedOn && this.controllable(ent) === "turnedOn" && IMPORTANT.test(ent + " " + this.k._name(ent)); }
  // läget med samma ord överallt: tänd/släckt för ljus, på/av för apparater (DV8)
  modeText(ent) {
    const s = this.k._stat(ent); if (!s) return "Finns inte";
    const d = dom(ent), a = s.attributes || {};
    if (DEAD.has(s.state)) return WORD[s.state];
    if (d === "light") return s.state === "on" ? `Tänd${a.brightness != null ? ` · ${Math.max(1, Math.round(a.brightness / 2.55))} %` : ""}` : "Släckt";
    if (WORD[s.state]) return WORD[s.state];
    const h = this.k._hass; try { if (h && h.formatEntityState) return h.formatEntityState(s); } catch (e) { /* visa rått */ }
    return s.state + (a.unit_of_measurement ? " " + a.unit_of_measurement : "");
  }
  // .sg-brytare för en entitet (stilen i fn/stil.js); hela raden är tryckytan
  breaker(ent, o = {}) {
    const s = this.responding(ent), turnedOn = this.turnedOn(ent), n = o.nameLabel || this.k._name(ent), modeKey = this.modeText(ent), pct = /· (\d+ %)/.exec(modeKey);
    return `<button type="button" class="sg-brytare" role="switch" aria-checked="${turnedOn}" aria-label="${esc(n)}${pct ? ", " + pct[1] : ""}${s ? "" : ", svarar inte"}"${s ? "" : ' aria-disabled="true"'}${this.waiting.has(ent) ? ' aria-busy="true"' : ""} data-act="toggle" data-e="${esc(ent)}" data-key="t-${esc(ent)}">` +
      `<span class="sg-br-namn">${esc(n)}</span><span class="sg-br-lage">${esc(modeKey)}</span><span class="sg-br-spar" aria-hidden="true"></span></button>`;
  }

  // ---------- spärrar ----------
  // spärrat så fort en annan tid än nu är vald – även medan historiken laddas, saknas eller tiden ligger framåt
  timeModule() { const F = this.k._fn, m = F && F.activeOnes && F.activeOnes.get("time"); return m && m.t != null ? m : null; }
  timeTravel() { return !!(this.k._hass && this.k._hass.timeTravel != null) || !!this.timeModule(); }
  blocked(ent) {   // true = får inte styras här, och användaren har fått veta varför
    const k = this.k;
    if (this.timeTravel()) { const m = this.timeModule(); if (m) m.interlock(); return true; }   // "tryck Nu för att styra"
    if ((k._fn && k._fn.only()) || !k.profileAllows(ent)) { k._interlockMedd(); return true; }
    const can = k._hass && k._hass.can;   // F2b-1: källan i "bara visa" (MQTT innan styrning slagits på för skärmen)
    if (can && can.control === false) { this.receipt(k._hass.sourceMode && k._hass.sourceMode.canControl ? "Bara visa. Slå på styrning i raden överst." : "Bara visa: den här skärmen styr ingenting."); return true; }
    const sp = this.sourceInterlock(ent); if (sp) { this.receipt(sp, { error: true }); return true; }
    return false;
  }

  // F2b-1a: källans spärrtext eller ""
  sourceInterlock(ent) { const h = this.k._hass; return (h && h.controlInterlock && h.controlInterlock(ent)) || ""; }

  // Den enda vägen till callService. Ger true om anropet gick fram, annars false.
  async service(d, t, ent, extra, o = {}) {
    const k = this.k;
    if (this.blocked(ent)) return false;
    if (!k._hass || !k._hass.callService) return false;
    if ((PHYSICAL.has(d) || this.physical(ent)) && t !== "stop_cover") {   // Stopp ska gå direkt
      const f = QUESTIONS[d + "." + t] || ["Styr", ""];
      if (!(await ask(k, { title: `${f[0]}: ${k._name(ent)}?`, text: f[1], ja: f[0], no: "Avbryt", dangerous: !/lock\.lock|close_/.test(d + "." + t) }))) return false;
      if (this.blocked(ent)) return false;   // Tidsresan eller profilen kan ha bytts medan frågan stod
    }
    try { await k._hass.callService(d, t, Object.assign({ entity_id: ent }, extra)); return true; }
    catch (e) { console.warn("sg-hus-3d: styrning", ent, e); if (!o.silent) this.receipt(e && e.code ? e.message : `${k._name(ent)} gick inte att styra. Försök igen.`, { error: true }); return false; }   // F2b-1: källans klartext
  }

  // ---------- tryck, håll ----------
  // ett tryck i 3D eller på en bildpunkt. true = trycket styrde något (dubbeltryck ska då varken centrera eller växla tillbaka)
  press(ent) {
    const k = this.k; ent = cleanEnt(ent);
    if (dom(ent) === "media_player" && k.getAttribute("data-design") === "2" && !this.timeTravel() && !(k._statusRow && k._statusRow.active && k._mode.modeKey === "planera")) {   // N9b (MUS-1): Spelar nu-panelen
      import("./spelarpanel.js").then((m) => m.playerPanel(k).openUp(ent)).catch((e) => { console.error("sg-hus-3d: spelarpanel", e); k._moreInfo(ent); });
      return true;
    }
    if (!this.controllable(ent) || this.timeTravel() || (k._statusRow && k._statusRow.active && k._mode.modeKey === "planera")) { k._moreInfo(ent); return false; }   // Planera: man placerar, inget tänds av misstag
    const now = performance.now(), f = this.justNow; if (f && f.ent === ent && now - f.t < 380) return true;   // dubbeltryck växlar inte tillbaka
    if (this.flew) return true;   // kameran flög när fingret sattes ned: trycket kan ha träffat fel sak
    if (dom(ent) === "light") {   // UX 2026-12-12: ett tryck i 3D tänder/släcker inte (sambon sov) – första trycket frågar, andra trycket på samma lampa inom 5 s gör det
      const b = this.confirm; if (!b || b.ent !== ent || now - b.t > 5000) { this.confirm = { ent, t: now }; this.receipt(`${this.turnedOn(ent) ? "Släck" : "Tänd"} ${k._name(ent)}? Tryck på lampan igen.`, { silent: true }); return true; }
      this.confirm = null;
    }
    this.justNow = { ent, t: now };
    const tv = ((k._data && k._data.tv) || []).find((t) => (t.player || []).includes(ent)); if (tv) { this.tvToggle(tv); return true; }
    const outdoor = (k._outdoor || []).find((u) => u.ent.length > 1 && u.ent.includes(ent)), alla = outdoor ? outdoor.ent : [ent];
    this.assign(alla, !alla.some((e) => this.turnedOn(e)), { nameLabel: outdoor ? k._name(ent) : undefined, receipt: true });
    return true;
  }

  // en TV kan ha flera spelare i HA (TV:n, Chromecast …): av = alla som är igång, på = den första som svarar
  // TV-LJ (ägaren 2026-12-09): TV:n är igång när själva skärmen är på. En spelare med device_class "tv" och ett säkert läge
  // (på/av, inte "idle") bestämmer – en Apple TV, Chromecast eller Music Assistant som står på "paused"/"idle" tänder den inte.
  // Finns ingen sådan räknas bara spelare som verkligen spelar. Samma regel i 3D-skärmen, barnvakten och knappen.
  tvDisplay(t) {
    return (t.player || []).filter((e) => { const s = this.k._stat(e); return this.responding(e) && s.attributes && s.attributes.device_class === "tv" && TV_THINGS.has(s.state); });
  }
  tvRunning(t) {
    const sk = this.tvDisplay(t);
    if (sk.length) return sk.some((e) => this.turnedOn(e));
    return (t.player || []).some((e) => { const s = this.k._stat(e); return !!s && ["playing", "buffering"].includes(s.state); });
  }
  tvToggle(t) {
    const ok = (t.player || []).filter((e) => this.responding(e)), sk = this.tvDisplay(t), running = this.tvRunning(t);
    if (!ok.length) return this.receipt(`${t.nameLabel} svarar inte just nu.`, { error: true });
    const goal = running ? (sk.length ? sk : ok).filter((e) => this.turnedOn(e)) : [sk[0] || ok[0]];   // av: skärmen (inte Apple TV:n); på: skärmen först
    return this.assign(goal.length ? goal : ok.filter((e) => this.turnedOn(e)), !running, { nameLabel: t.nameLabel, receipt: true });
  }

  toggle(ent, o) { return this.assign([ent], !this.turnedOn(ent), o); }

  // slår på eller av en eller flera. o.namn: gruppens namn i kvittot, o.angra: erbjud Ångra, o.kvitto: säg vad som hände, o.extra: {entitet: tjänstedata}
  async assign(ents, turnedOn, o = {}) {
    const k = this.k; ents = [...new Set(ents.map(cleanEnt))]; if (!ents.length) return false;
    let fa = ents.filter((e) => k.profileAllows(e));
    const sp = fa.filter((e) => this.sourceInterlock(e));
    if (sp.length && !this.timeTravel() && !(k._fn && k._fn.only())) { this.receipt(sp.length === 1 ? this.sourceInterlock(sp[0]) : `${listCard(k._hass, sp.map((e) => k._name(e)))} styrs bara från Home Assistant.`, { error: true }); fa = fa.filter((e) => !sp.includes(e)); if (!fa.length) return false; }
    if (this.timeTravel() || (k._fn && k._fn.only()) || !fa.length) { this.blocked(ents[0]); return false; }
    const deadOnes = fa.filter((e) => !this.responding(e)); let goal = fa.filter((e) => this.responding(e) && this.turnedOn(e) !== turnedOn);
    if (!goal.length) { if (deadOnes.length) this.receipt(`${listCard(k._hass, deadOnes.map((e) => k._name(e)))} svarar inte just nu.`, { error: true }); return false; }
    const fr = goal.filter((e) => this.askFirst(e, turnedOn));
    if (fr.length) {
      if (!(await ask(k, { title: `${turnedOn ? "Sätt på" : "Stäng av"} ${listCard(k._hass, fr.map((e) => k._name(e)))}?`, text: turnedOn ? "Den är inställd på att fråga först." : "Brukar vara på, eller är inställd på att fråga först.", ja: turnedOn ? "Sätt på" : "Stäng av", no: "Avbryt", dangerous: !turnedOn }))) return false;
      goal = goal.filter((e) => this.responding(e) && this.turnedOn(e) !== turnedOn); if (!goal.length || this.blocked(goal[0])) return false;
    }
    const before = goal.map((e) => [e, this.remembers(e)]), light = goal.every((e) => dom(e) === "light"), nameLabel = o.nameLabel || listCard(k._hass, goal.map((e) => k._name(e)));
    const undo = o.undo ? () => this.assign(before.map((f) => f[0]), !turnedOn, { nameLabel: `${nameLabel} (ångrat)`, receipt: true, extra: Object.fromEntries(before) }) : null;
    const surr = { remaining: new Set(goal), error: [], undo: goal.length > 1 ? undo : null };
    for (const e of goal) this.wait(e, turnedOn, surr);
    this.draw();
    if (o.receipt || o.undo) this.receipt(`${nameLabel}: ${light ? (turnedOn ? "tänt" : "släckt") : turnedOn ? "på" : "av"}`, { undo });
    await Promise.all(goal.map(async (e) => { if (!(await this.service(dom(e), turnedOn ? "turn_on" : "turn_off", e, turnedOn && o.extra && o.extra[e], { silent: true }))) this.done(e, false, surr); }));
    return true;
  }

  // ---------- Ångra ----------
  remembers(e) {   // det som behövs för att tända lampan likadant igen
    const a = (this.k._stat(e) || {}).attributes || {}, out = {};
    if (dom(e) !== "light" || !this.turnedOn(e)) return out;
    if (a.brightness != null) out.brightness = a.brightness;
    if (a.color_mode === "color_temp" && a.color_temp_kelvin) out.color_temp_kelvin = a.color_temp_kelvin;
    else if (["hs", "rgb", "xy", "rgbw", "rgbww"].includes(a.color_mode) && Array.isArray(a.rgb_color)) out.rgb_color = a.rgb_color;
    return out;
  }
  undo() { const f = this.undoFn; this.hide(true); if (f) f(); }

  // ---------- väntat läge ovanpå hass ----------
  wait(e, turnedOn, surr) {
    const f = this.waiting.get(e); if (f) { clearTimeout(f.t); f.surr.remaining.delete(e); }
    const s = ((this.k._hassLive || {}).states || {})[e], p = { turnedOn, surr, stamp: f && s ? s.last_updated : null };   // andra trycket i rad: läget från före trycket räknas inte som svar
    p.t = setTimeout(() => this.done(e, this.responded(e, turnedOn), surr), REPLY_MS);
    this.waiting.set(e, p); this.ver++;
  }
  liveOn(e) { const h = this.k._hassLive, s = h && h.states && h.states[e]; return !s || DEAD.has(s.state) ? null : onMode(e, s); }
  responded(e, turnedOn) { const l = this.liveOn(e); return l === turnedOn || (l === null && !turnedOn && dom(e) === "media_player"); }   // många TV-spelare försvinner ur nätet när de stängs av
  finish(e, p, ok) {
    clearTimeout(p.t); this.waiting.delete(e); this.ver++;
    p.surr.remaining.delete(e); if (!ok) p.surr.error.push(e);
    if (!p.surr.remaining.size && p.surr.error.length) this.receipt(`${listCard(this.k._hass, p.surr.error.map((x) => this.k._name(x)))} svarade inte. Försök igen.`, { error: true, undo: p.surr.undo });
  }
  done(e, ok, surr) {
    const p = this.waiting.get(e); if (!p || p.surr !== surr) return;
    this.finish(e, p, ok); this.draw();
  }
  // anropas först i kortets set hass: samma slags vy som Tidsresan (Object.create), men med de väntade lägena
  over(h) {
    if (!this.waiting.size || !h || !h.states) return h;
    for (const [e, p] of [...this.waiting]) if (this.responded(e, p.turnedOn) && !(p.stamp && (h.states[e] || {}).last_updated === p.stamp)) this.finish(e, p, true);
    if (!this.waiting.size) return h;
    if (this.cache && this.cache.h === h && this.cache.ver === this.ver) return this.cache.v;
    const v = Object.create(h), st = Object.assign({}, h.states);
    for (const [e, p] of this.waiting) if (st[e]) st[e] = Object.assign({}, st[e], { state: p.turnedOn ? "on" : "off" });
    v.states = st; this.cache = { h, ver: this.ver, v };
    return v;
  }
  draw() { const k = this.k; if (k._hassLive && k.isConnected) k.hass = k._hassLive; }
  // rummets ark visar även sådant som inte ritas i 3D (strömbrytare, fläktar): ritas om när något av det ändras
  afterHass() {
    if (this.k._menu) this.k._menu.update();
    if (this.k._player) this.k._player.update();
    if (this.k._common) this.k._common.update();
    const k = this.k, L = k._statusRow, sheet = L && L.roomSheet(), st = k._hass && k._hass.states; if (!sheet || !st) { this.sheetSig = ""; return; }
    let sig = sheet.g;
    for (const b of k._sheet.el.querySelectorAll(".sgark-inre .sg-rad[data-e]")) { const e = b.dataset.e, s = st[e]; sig += "|" + (s ? s.state + ((s.attributes || {}).brightness || "") + (this.waiting.has(e) ? "*" : "") : ""); }
    if (sig === this.sheetSig) return;
    this.sheetSig = sig; L.show(false);
  }

  // ---------- kvittot ----------
  receipt(txt, o = {}) {
    const el = this.el; if (!el) return;
    const b = el.querySelector("button");
    if (!o.undo && b === this.k.shadowRoot.activeElement) this.focusOutOf();
    this.undoFn = o.undo || null; b.hidden = !o.undo;
    el.classList.toggle("fel", !!o.error); el.classList.remove("tom");
    const t = el.querySelector(".sgkv-t");   // R6-11: tysta mellanlägen (nedräkningen) läses inte upp, bara slutet
    t.setAttribute("aria-live", o.silent ? "off" : "polite"); t.textContent = txt;
    this.putAt();
    window.addEventListener("scroll", this.relocate, { capture: true, passive: true });
    this.kvTime();
  }
  kvTime() { clearTimeout(this.kvT); this.kvT = setTimeout(() => this.hide(), this.undoFn || this.el.classList.contains("fel") ? UNDO_MS : 3500); }
  // nederst i bilden när den syns, annars nederst på skärmen – kvittot hamnar aldrig utanför synfältet
  putAt() {
    const el = this.el, card = this.k._card.getBoundingClientRect(), frame = this.k._frame_el.getBoundingClientRect(), h = el.offsetHeight, vh = window.innerHeight;
    const iImage = frame.bottom > h + 70, bottom = Math.min(iImage ? frame.bottom : card.bottom, vh);
    let top = Math.max(10, Math.round(bottom - card.top - h - 10 - (parseFloat(this.k._card.style.getPropertyValue("--sg-lagh")) || 0)));
    // PNL-8: telefon med öppen panel – kvittot ovanför panelen, aldrig över dess innehåll (Hög: över knappraden överst en stund)
    const p = this.k._panel;
    if (iImage && p && !p.hidden && this.k._card.classList.contains("smal")) top = Math.max(10, Math.round(p.getBoundingClientRect().top - card.top - h - 8));
    el.style.top = top + "px";
    el.style.left = Math.round(iImage ? frame.left - card.left + frame.width / 2 : card.width / 2) + "px";
  }
  focusOutOf() { const A = this.k._sheet && this.k._sheet.el, t = (A && !A.hidden && A.querySelector("[data-key=alla]")) || this.k._canvas; if (t) t.focus({ preventScroll: true }); }
  hide(focus) {
    const el = this.el; if (!el) return;
    clearTimeout(this.kvT); window.removeEventListener("scroll", this.relocate, { capture: true });
    const a = this.k.shadowRoot && this.k.shadowRoot.activeElement;
    if (focus && a && el.contains(a)) this.focusOutOf();
    this.undoFn = null; el.classList.add("tom"); el.classList.remove("fel"); el.querySelector("button").hidden = true; el.querySelector(".sgkv-t").textContent = "";
  }
}
