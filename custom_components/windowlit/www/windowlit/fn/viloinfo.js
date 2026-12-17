// YT-4e/SL-b (design/sl-delar.md): skärmsläckarens innehåll – tillägg efter datumet, rader under klockan och kolumnraden nederst.
// Vad som visas avgörs av den gemensamma dellistan fn/delar.js (val per kort); del utan data visas inte.
// Lat-laddad först i vila (START oförändrad). Anropas med vilokortet som this (fn/vilokort.js).
import { connect, place } from "./astro.js";   // SL-44
import { esc } from "../oversikt.js";
import { t, assign as assignE } from "./sprak.js";   // HX-3a-F2
import { partOn, partEnt } from "./delar.js";
import * as sky from "./vilosky.js";   // SL-c
import { flagDay } from "./viloflagga.js";   // SL-4
import { draw, homeLine } from "./vilorad.js";
import { cameraNow } from "./vilokam.js";   // SL-13

// SL-38 (V3): dygnets delar för vilans innehåll – natt 22–05, morgon 05–10, dag 10–17, kväll 17–22
export const fullDay = (d = new Date()) => { const h = d.getHours(); return h >= 22 || h < 5 ? "night" : h < 10 ? "morgon" : h < 17 ? "day" : "evening"; };
const KL = (d) => d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const DAY = 864e5, theDay = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const empty = (s) => !s || /^(unknown|unavailable|none|ingen|)$/i.test(s.state);
const nameLabel = (st, id) => esc((st[id] && st[id].attributes.friendly_name) || id);
/** dagar kvar till nästa händelse ur en entitet: tal, datum eller kalender; null = vet inte */
export function daysTo(s, now = new Date()) {
  if (empty(s)) return null;
  const st = s.attributes && s.attributes.start_time, v = st || s.state;
  if (!st && /^\d{1,3}$/.test(v)) return Number(v);
  if (/^(i ?dag|today)$/i.test(v)) return 0;
  if (/^(i ?morgon|tomorrow)$/i.test(v)) return 1;
  const d = /^\d{4}-\d\d-\d\d/.test(v) ? new Date(v.replace(" ", "T")) : null;
  return d && Number.isFinite(d.getTime()) ? Math.round((theDay(d) - theDay(now)) / DAY) : null;
}

/** ISO-veckan */
export function week(d) {
  const x = new Date(theDay(d)); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
  return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / DAY + 1) / 7);
}

/** 1–4 under advent, annars 0 (fjärde advent = söndagen senast 24 december) */
export function advent(d) {
  const christmas = new Date(d.getFullYear(), 11, 24), fourth = theDay(christmas) - christmas.getDay() * DAY, first = fourth - 21 * DAY, now = theDay(d);
  return now >= first && now <= theDay(christmas) ? Math.min(4, Math.floor((now - first) / (7 * DAY)) + 1) : 0;
}

// SL-b: utseendet ligger här (lat), så att kortets start inte växer
// SL-b: toningarna går ut ur skärmkanterna utan filter (iPadens Safari klippte en suddad ruta med en rak kant)
const CSS = `
  .vilo-info{position:absolute;pointer-events:none;box-sizing:border-box;color:var(--sg-vila-ljus,#fff);line-height:1.25;overflow-wrap:break-word}
  .vilo-info{z-index:1;isolation:isolate;top:18px;max-width:min(32em,calc(100% - 36px));padding:6px 10px;transition:opacity var(--sg-t-lang,600ms) ease}
  .vilo-info::before{content:"";position:absolute;z-index:-1;top:-18px;width:100vw;height:calc(100% + 60px);background:linear-gradient(to bottom,var(--sg-vila-toning,rgba(2,4,9,.78)),var(--sg-vila-toning-mitt,rgba(2,4,9,.68)) 45%,var(--sg-vila-toning-kant,rgba(2,4,9,.34)) 72%,transparent)}
  .vilo-info.vh-nv::before{left:-22px} .vilo-info.vh-no::before{right:-22px}
  .vilo-info.byter{opacity:0}
  .vilo-info.vh-nv{left:22px} .vilo-info.vh-no{right:22px;text-align:right}
  .vilo-info .vt{display:block;font-size:min(8rem,22cqw);font-weight:200;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
  .vilo-info .vd{display:block;margin-top:4px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr{display:block;margin-top:8px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr+.vr{margin-top:2px}
  .vilo-info .v2{color:var(--sg-vila-dampad,#dcd8cf)}
`;

const I = {
  // efter datumet: vecka, flaggdag, advent
  day(now, st) {
    if (!this.iC) this.iC = this.el.insertAdjacentHTML("beforeend", `<style>${CSS}${sky.CSS}</style>`) || 1;
    const c = this.k._config || {}, out = [];
    const hh = this.k._hassLive || this.k._hass;
    if (partOn(c, "vecka")) out.push(t(hh, "v. {n}", { n: week(now) }));
    const h = this.k._hassLive || this.k._hass, fd = partOn(c, "flaggdag") && flagDay(now, h, c);
    if (fd) out.push(t(h, fd));   // ritas som text (aldrig HTML)
    const a = partOn(c, "advent") ? advent(now) : 0;
    if (a) out.push(t(h, `${["1:a", "2:a", "3:e", "4:e"][a - 1]} advent`));
    return out.join(" · ");
  },

  // under klockan: väder + vind, sol + dagslängd, elpriset (mindre)
  rows() {
    const k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, out = [], c = k._config || {};
    const now = new Date(), atPos = (c.weather && st[c.weather] ? c.weather : null) || Object.keys(st).find((e) => e.startsWith("weather."));
    const v = atPos && st[atPos], temp = v && v.attributes.temperature != null ? Number(v.attributes.temperature) : NaN;
    // SL-c: ljusstaken först, direkt under datumraden där adventet står
    const ad = partOn(c, "advent") ? advent(now) : 0;
    if (ad) out.unshift({ t: sky.light(ad), c: "vljus" });
    I.frost.call(this, partOn(c, "frost") && Number.isFinite(temp) && temp <= sky.FROST_DEGREES);
    I.skyDome.call(this, st, atPos && st[atPos]);
    if (partOn(c, "sun")) { const s = I.sun(st, h), p = sky.sunMode(st["sun.sun"]); if (s) out.push({ t: s[0].toUpperCase() + s.slice(1), c: "v2", el: p === null ? "" : `<span class="vbage">${sky.arc(p)}</span>` }); }
    if (partOn(c, "moon") && !this.el.querySelector(".vmane")) { const m = sky.moon(st["sun.sun"], atPos && st[atPos], new Date(), place(h)); if (m) out.push({ t: m, c: "v2 vman" }); }
    // SL-42: vilka som är hemma står under klockan, så att raden nederst får plats på en platta
    if (partOn(c, "atHome")) {
      const atHome = homeLine(h, st, c, (e) => nameLabel(st, e).split(" ")[0]);
      if (atHome) out.push({ t: esc(atHome), c: "v2" });
    }
    return partOn(c, "dygn") && fullDay() === "night" ? [] : out;
  },

  camera() { return cameraNow(this); },

  // SL-5: när bussen syns i övre halvan står klockan i det andra hörnet, så att texten inte täcker den
  aside() {
    const k = this.k, b = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus"), g = b && ((b.bus && b.bus.visible) ? b.bus : b.against && b.against.bus);
    if (!g || !g.visible || !partOn(k._config || {}, "bussbild")) return;
    const p = g.position.clone().project(k._cam), info = this.el.querySelector(".vilo-info");
    if (p.y < 0 || Math.abs(p.x) > 1) return;
    const bra = p.x < 0 ? "vh-no" : "vh-nv";
    if (!info.classList.contains(bra)) info.className = "vilo-info " + bra;
  },

  // SL-23: himlen överst i bilden; skrivs bara när något ändrats, så att molnen inte börjar om
  skyDome(st, v) {
    const c = this.k._config || {};
    let el = this.el.querySelector(".vilo-himmel");
    if (!partOn(c, "skyDome")) { if (el) el.remove(); return; }
    if (!el) { this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-himmel" aria-hidden="true"><div></div><div></div></div>'); el = this.el.firstElementChild; }
    const choice = partEnt(c, "norrsken"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /norrsken|aurora/.test(e));
    connect(this.k);
    const h = sky.skyDome(st["sun.sun"], v, partOn(c, "norrsken") && ids.some((id) => st[id] && st[id].state === "on"), new Date(), place(this.k._hassLive || this.k._hass), !!this.el.querySelector(".vilo-info.vh-no"));
    assignE(el.firstElementChild, h.backdrop, "html"); assignE(el.lastElementChild, h.body, "html");
  },

  // SL-c: frost i skärmens hörn vid sträng kyla, under texten
  frost(turnedOn) {
    let f = this.el.querySelector(".vilo-frost");
    if (turnedOn && !f) this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-frost" aria-hidden="true"></div>');
    else if (!turnedOn && f) f.remove();
  },

  // YT-4e: nästa solhändelse ur sun.sun och dagens längd
  sun(st, h) {
    const a = st["sun.sun"] && st["sun.sun"].attributes; if (!a) return "";
    const up = st["sun.sun"].state === "below_horizon", down = new Date(a.next_setting), opening = new Date(a.next_rising), next = up ? opening : down;
    if (!Number.isFinite(next.getTime())) return "";
    let l = (down - opening) % DAY; if (l < 0) l += DAY;
    const m = Math.round(l / 6e4);
    return `${t(h, up ? "sol upp" : "sol ner")}${up && theDay(next) > theDay(new Date()) ? t(h, " i morgon") : ""} ${KL(next)}${Number.isFinite(m) ? ` · ${t(h, "dag {h} h {m} min", { h: Math.floor(m / 60), m: m % 60 })}` : ""}`;
  },

  // VILA-RAD: en rad nederst + vädret (fn/vilorad.js); rummen bara till skärmläsaren
  rad(lost) {
    const k = this.k, h = k._hassLive || k._hass;
    draw.call(this, daysTo, partOn(k._config || {}, "dygn") && fullDay() === "night", lost);
    this.room = "";
    // V7-15: hur många rum som är tända – bara till skärmläsaren (syns som varma fönster i bilden, YT-4d)
    const grp = ((k._data && k._data.roomGroups) || []).filter((g) => g.light && g.light.length);
    if (grp.length) { const turnedOn = grp.filter((g) => g.light.some((e) => k._on(e))).length; this.room = turnedOn === 0 ? t(h, "Släckt i hela huset") : t(h, "Tänt i {a} av {b} rum", { a: turnedOn, b: grp.length }); }
    else {
      const ents = [...new Set((k._lamps || []).map((l) => l.ent).filter(Boolean))], n = ents.length;
      if (n) { const turnedOn = ents.filter((e) => k._on(e)).length; this.room = turnedOn === 0 ? t(h, "Alla {n} lampor släckta", { n }) : turnedOn === n ? t(h, "Alla {n} lampor tända", { n }) : t(h, "{a} av {n} lampor tända", { a: turnedOn, n }); }
    }
  }
};
export default I;
