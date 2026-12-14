// YT-4e/SL-b (design/sl-delar.md): skärmsläckarens innehåll – tillägg efter datumet, rader under klockan och kolumnraden nederst.
// Vad som visas avgörs av den gemensamma dellistan fn/delar.js (val per kort); del utan data visas inte.
// Lat-laddad först i vila (START oförändrad). Anropas med vilokortet som this (fn/vilokort.js).
import { VILLKOR } from "./vader.js";
import { elprisTimmar, elprisFmt, timTxt } from "./ui/kurva.js";   // V7-11/D8-11: elpriset på väggplattan
import { koppla, plats } from "./astro.js";   // SL-44
import { data, esc } from "../oversikt.js";
import { hemStatus, nivaIkon, INTE_PERSON } from "./hemstatus.js";   // YT-3a: samma fråga, ord och ikon som snabbkortet
import { ikon } from "./ikoner.js";
import { t, arSv, satt as sattE } from "./sprak.js";   // HX-3a-F2
import { delPa, delEnt } from "./delar.js";
import * as sky from "./vilosky.js";   // SL-c
import { flaggdag } from "./viloflagga.js";   // SL-4
import { sopdag } from "./vilosop.js";   // SL-31
import { kameraNu, text as kamText, IKON_AV } from "./vilokam.js";   // SL-13

// SL-38 (V3): dygnets delar för vilans innehåll – natt 22–05, morgon 05–10, dag 10–17, kväll 17–22
export const dygn = (d = new Date()) => { const h = d.getHours(); return h >= 22 || h < 5 ? "natt" : h < 10 ? "morgon" : h < 17 ? "dag" : "kvall"; };
const KL = (d) => d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const DAG = 864e5, dagen = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
const tom = (s) => !s || /^(unknown|unavailable|none|ingen|)$/i.test(s.state);
const namn = (st, id) => esc((st[id] && st[id].attributes.friendly_name) || id);
// SL-f: en entitet som "sak att göra": på/larmläge ger namnet; en textsensor utan fasta val ger "namn: text"
function sak(st, id) {
  const s = st[id], v = String(s.state), a = s.attributes;
  if (["on", "present", "actionrequired", "error", "problem"].includes(v)) return namn(st, id);
  const text = id.startsWith("sensor.") && !a.options && !a.unit_of_measurement && !Number.isFinite(Number(v)) && !/^(|ingen|inga|none|off|ok|unknown|unavailable)$/i.test(v);
  return text ? `${namn(st, id)}: ${esc(v)}` : "";
}
const kol = (rubrik, varde, kl = "") => ({ t: `<span class="vkr">${rubrik}</span><span class="vkv">${varde}</span>`, c: kl });

/** dagar kvar till nästa händelse ur en entitet: tal, datum eller kalender; null = vet inte */
export function dagarTill(s, nu = new Date()) {
  if (tom(s)) return null;
  const st = s.attributes && s.attributes.start_time, v = st || s.state;
  if (!st && /^\d{1,3}$/.test(v)) return Number(v);
  if (/^(i ?dag|today)$/i.test(v)) return 0;
  if (/^(i ?morgon|tomorrow)$/i.test(v)) return 1;
  const d = /^\d{4}-\d\d-\d\d/.test(v) ? new Date(v.replace(" ", "T")) : null;
  return d && Number.isFinite(d.getTime()) ? Math.round((dagen(d) - dagen(nu)) / DAG) : null;
}

/** ISO-veckan */
export function vecka(d) {
  const x = new Date(dagen(d)); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7));
  return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / DAG + 1) / 7);
}

/** 1–4 under advent, annars 0 (fjärde advent = söndagen senast 24 december) */
export function advent(d) {
  const jul = new Date(d.getFullYear(), 11, 24), fjarde = dagen(jul) - jul.getDay() * DAG, forsta = fjarde - 21 * DAG, nu = dagen(d);
  return nu >= forsta && nu <= dagen(jul) ? Math.min(4, Math.floor((nu - forsta) / (7 * DAG)) + 1) : 0;
}

// SL-b: utseendet ligger här (lat), så att kortets start inte växer
// SL-b: toningarna går ut ur skärmkanterna utan filter (iPadens Safari klippte en suddad ruta med en rak kant)
const CSS = `
  .vilo-info,.vilo-kol{position:absolute;pointer-events:none;box-sizing:border-box;color:var(--sg-vila-ljus,#fff);line-height:1.25;overflow-wrap:anywhere}
  .vilo-info{z-index:1;isolation:isolate;top:18px;max-width:min(32em,calc(100% - 36px));padding:6px 10px;transition:opacity var(--sg-t-lang,600ms) ease}
  .vilo-info::before{content:"";position:absolute;z-index:-1;top:-18px;width:100vw;height:calc(100% + 140px);background:linear-gradient(to bottom,var(--sg-vila-toning,rgba(2,4,9,.78)),var(--sg-vila-toning-mitt,rgba(2,4,9,.68)) 45%,var(--sg-vila-toning-kant,rgba(2,4,9,.34)) 72%,transparent)}
  .vilo-info.vh-nv::before{left:-22px} .vilo-info.vh-no::before{right:-22px}
  .vilo-info.byter{opacity:0}
  .vilo-info.vh-nv{left:22px} .vilo-info.vh-no{right:22px;text-align:right}
  .vilo-info .vt{display:block;font-size:min(8rem,22cqw);font-weight:200;letter-spacing:-.03em;line-height:1;font-variant-numeric:tabular-nums}
  .vilo-info .vd{display:block;margin-top:4px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr{display:block;margin-top:8px;font-size:max(1.35rem,var(--sg-fs-l))}
  .vilo-info .vr+.vr{margin-top:2px}
  .vel{display:flex;align-items:flex-end;gap:2px;height:24px;margin:8px 0 10px;max-width:16em}
  .vel i{flex:1 1 0;min-height:2px;background:var(--sg-vila-stapel,#8f8b84);border-radius:2px 2px 0 0}
  .vel i.nu{position:relative;background:var(--sg-ljus-pa)}
  .vel i.nu::after{content:"";position:absolute;left:50%;top:calc(100% + 3px);transform:translateX(-50%);border:5px solid transparent;border-top:0;border-bottom:7px solid var(--sg-vila-ljus,#fff)}
  .vilo-info .v2{color:var(--sg-vila-dampad,#dcd8cf)}
  .vilo-kol{left:0;right:0;bottom:0;isolation:isolate;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,max-content);justify-content:start;gap:14px 32px;align-items:baseline;padding:44px 28px 20px}
  .vilo-kol::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;top:-100px;background:linear-gradient(to top,var(--sg-vila-bas0,rgba(2,4,9,.86)) 0,var(--sg-vila-bas1,rgba(2,4,9,.80)) 34%,var(--sg-vila-bas2,rgba(2,4,9,.70)) 50%,var(--sg-vila-bas3,rgba(2,4,9,.50)) 64%,var(--sg-vila-bas4,rgba(2,4,9,.29)) 76%,var(--sg-vila-bas5,rgba(2,4,9,.13)) 86%,var(--sg-vila-bas6,rgba(2,4,9,.04)) 94%,transparent)}
  .vilo-kol:empty{display:none}
  .vilo-kol .sg-i{--sg-ikon-storlek:1em;margin-right:.3em;vertical-align:-.12em}
  @media (max-width:640px){.vilo-kol{grid-auto-flow:row;grid-auto-columns:auto;justify-content:stretch}}
  .vilo-kol .vk1{transform:translate(var(--vx,0),var(--vy,0))}
  .vilo-kol .vk1{display:grid;grid-row:span 2;grid-template-rows:subgrid;align-items:baseline;align-content:start;gap:2px;min-width:0;max-width:26em}
  .vilo-kol .vel{height:34px}
  .vilo-kol .vkr{display:block;white-space:nowrap;font-size:max(1.25rem,var(--sg-fs-l));color:var(--sg-vila-dampad,#dcd8cf)}
  .vilo-kol .vkv{display:block;font-size:max(1.6rem,calc(var(--sg-fs-l) * 1.3))}
  .vilo-kol .vkv b{font-size:2em;font-weight:600;line-height:1;margin-right:.12em;font-variant-numeric:tabular-nums}
  .vilo-kol .vks{display:block;font-size:max(1.25rem,var(--sg-fs-l));color:var(--sg-vila-dampad,#dcd8cf)}
  .vilo-kol .vlarm{padding-left:10px;border-left:4px solid var(--sg-fara-kant);font-weight:600}
`;

const I = {
  // efter datumet: vecka, flaggdag, advent
  dag(nu, st) {
    if (!this.iC) this.iC = this.el.insertAdjacentHTML("beforeend", `<style>${CSS}${sky.CSS}</style>`) || 1;
    const c = this.k._config || {}, ut = [];
    const hh = this.k._hassLive || this.k._hass;
    if (delPa(c, "vecka")) ut.push(t(hh, "v. {n}", { n: vecka(nu) }));
    const h = this.k._hassLive || this.k._hass, fd = delPa(c, "flaggdag") && flaggdag(nu, h, c);
    if (fd) ut.push(t(h, fd));   // ritas som text (aldrig HTML)
    const a = delPa(c, "advent") ? advent(nu) : 0;
    if (a) ut.push(t(h, `${["1:a", "2:a", "3:e", "4:e"][a - 1]} advent`));
    return ut.join(" · ");
  },

  // under klockan: väder + vind, sol + dagslängd, elpriset (mindre)
  rader() {
    const k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, ut = [], c = k._config || {};
    const n2 = [], nu = new Date(), vid = (c.vader && st[c.vader] ? c.vader : null) || Object.keys(st).find((e) => e.startsWith("weather."));
    const v = delPa(c, "vader") && vid && st[vid], temp = v && Number(v.attributes && v.attributes.temperature);
    if (v && !tom(v) && Number.isFinite(temp)) {
      const vill = VILLKOR[v.state], vind = Number(v.attributes.wind_speed), enh = v.attributes.wind_speed_unit;
      n2.push(`${t(h, "Ute {v} °C", { v: String(Math.round(temp)).replace("-", "−") })}${vill ? " · " + t(h, vill) : ""}`);
      if (Number.isFinite(vind)) n2.push(`${Math.round(enh === "m/s" ? vind : vind / 3.6)} m/s`);
    }
    // SL-c: ljusstaken först, direkt under datumraden där adventet står
    const ad = delPa(c, "advent") ? advent(nu) : 0;
    if (ad) ut.unshift({ t: sky.ljus(ad), c: "vljus" });
    I.frost.call(this, delPa(c, "frost") && v && Number.isFinite(temp) && temp <= sky.FROST_GRADER);
    I.himmel.call(this, st, vid && st[vid]);
    if (n2.length) ut.push({ t: n2.join(" · "), c: "v2" });
    if (delPa(c, "sol")) { const s = I.sol(st, h), p = sky.solLage(st["sun.sun"]); if (s) ut.push({ t: s[0].toUpperCase() + s.slice(1), c: "v2", el: p === null ? "" : `<span class="vbage">${sky.bage(p)}</span>` }); }
    if (delPa(c, "mane") && !this.el.querySelector(".vmane")) { const m = sky.mane(st["sun.sun"], vid && st[vid], new Date(), plats(h)); if (m) ut.push({ t: m, c: "v2 vman" }); }
    // SL-42: vilka som är hemma står under klockan, så att raden nederst får plats på en platta
    if (delPa(c, "hemma")) {
      const ej = [].concat(c.personer_ej || []), hemma = Object.keys(st).filter((e) => e.startsWith("person.") && !ej.includes(e) && !INTE_PERSON.test(`${e} ${st[e].attributes.friendly_name || ""}`) && st[e].state === "home");
      if (hemma.length) ut.push({ t: esc(t(h, "Hemma: {a}", { a: hemma.map((e) => namn(st, e).split(" ")[0]).join(", ") })), c: "v2" });
    }
    return delPa(c, "dygn") && dygn() === "natt" ? [] : ut;
  },

  kamera() { return kameraNu(this); },

  // SL-5: när bussen syns i övre halvan står klockan i det andra hörnet, så att texten inte täcker den
  undan() {
    const k = this.k, b = k._fn && k._fn.aktiva && k._fn.aktiva.get("buss"), g = b && ((b.buss && b.buss.visible) ? b.buss : b.mot && b.mot.buss);
    if (!g || !g.visible || !delPa(k._config || {}, "bussbild")) return;
    const p = g.position.clone().project(k._cam), info = this.el.querySelector(".vilo-info");
    if (p.y < 0 || Math.abs(p.x) > 1) return;
    const bra = p.x < 0 ? "vh-no" : "vh-nv";
    if (!info.classList.contains(bra)) info.className = "vilo-info " + bra;
  },

  // SL-23: himlen överst i bilden; skrivs bara när något ändrats, så att molnen inte börjar om
  himmel(st, v) {
    const c = this.k._config || {};
    let el = this.el.querySelector(".vilo-himmel");
    if (!delPa(c, "himmel")) { if (el) el.remove(); return; }
    if (!el) { this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-himmel" aria-hidden="true"><div></div><div></div></div>'); el = this.el.firstElementChild; }
    const val = delEnt(c, "norrsken"), ids = val ? [].concat(val) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /norrsken|aurora/.test(e));
    koppla(this.k);
    const h = sky.himmel(st["sun.sun"], v, delPa(c, "norrsken") && ids.some((id) => st[id] && st[id].state === "on"), new Date(), plats(this.k._hassLive || this.k._hass), !!this.el.querySelector(".vilo-info.vh-no"));
    sattE(el.firstElementChild, h.fond, "html"); sattE(el.lastElementChild, h.kropp, "html");
  },

  // SL-c: frost i skärmens hörn vid sträng kyla, under texten
  frost(pa) {
    let f = this.el.querySelector(".vilo-frost");
    if (pa && !f) this.el.insertAdjacentHTML("afterbegin", '<div class="vilo-frost" aria-hidden="true"></div>');
    else if (!pa && f) f.remove();
  },

  // YT-4e: nästa solhändelse ur sun.sun och dagens längd
  sol(st, h) {
    const a = st["sun.sun"] && st["sun.sun"].attributes; if (!a) return "";
    const upp = st["sun.sun"].state === "below_horizon", ned = new Date(a.next_setting), opp = new Date(a.next_rising), nasta = upp ? opp : ned;
    if (!Number.isFinite(nasta.getTime())) return "";
    let l = (ned - opp) % DAG; if (l < 0) l += DAG;
    const m = Math.round(l / 6e4);
    return `${t(h, upp ? "sol upp" : "sol ner")}${upp && dagen(nasta) > dagen(new Date()) ? t(h, " i morgon") : ""} ${KL(nasta)}${Number.isFinite(m) ? ` · ${t(h, "dag {h} h {m} min", { h: Math.floor(m / 60), m: m % 60 })}` : ""}`;
  },

  // kolumnraden: varning först, sedan behöver dig, buss, att göra, post, sopor, elpris (fast ordning, SL-9)
  kolumner() {
    const k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {}, ut = [], nu = new Date();
    const f = delPa(c, "dygn") ? dygn(nu) : "";   // SL-38 (V3)
    this.rum = "";
    for (const x of this.kamLista || []) ut.push(kol("Kameran", ikon(IKON_AV[x.typ]) + esc(kamText(x.typ, x.namn, h)), "vlarm"));   // SL-13: varningsplatsen
    if (delPa(c, "varning")) {
      const val = delEnt(c, "varning"), ids = val ? [].concat(val) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /halka|frost/.test(e));
      for (const id of ids) if (st[id] && st[id].state === "on") ut.push(kol("Varning", namn(st, id), "vlarm"));
    }
    // YT-3a: "Behöver dig" som i snabbkortet (larm före batterier). Lås och närvaro visas aldrig här; larmet utan namn.
    if (delPa(c, "behover")) {
      const L = k._larm && k._larm.nu, b = hemStatus(h)[2], larm = b.niva === "larm" || !!(L && L.length);
      if (larm || b.niva === "varning") {
        const s = larm ? { ...b, niva: "larm" } : b;
        if (!this.iS) this.iS = this.el.insertAdjacentHTML("beforeend", "<style>.vilo-kol .sg-i{--sg-ikon-storlek:1em;margin-right:.3em}</style>") || 1;
        const txt = larm ? t(h, "larm") : esc(s.text.replace(/^Byt batteri: /, "byt batteri – ").replace(/^Replace battery: /, "replace battery – "));
        const v = !larm && b.vilka && b.vilka.length > 1 ? `<span class="vks">${esc(b.vilka.slice(0, 3).join(", "))}${b.vilka.length > 3 ? " …" : ""}</span>` : "";
        ut.push(kol(s.fraga, `${ikon(...nivaIkon(s))}${txt}${v}`, larm ? "vlarm" : ""));   // HX-3a-F2
      }
    }
    // SL-f: öppet och olåst, som gamla 2D-vilan (av som standard: syns på väggen)
    if (delPa(c, "oppet")) {
      const s = hemStatus(h)[1];
      if (s.niva === "varning") ut.push(kol(s.fraga, esc(s.text), "vlarm"));
    }
    if (delPa(c, "buss") && f !== "dag" && f !== "kvall") ut.push(...I.buss.call(this));
    if (delPa(c, "attgora")) {
      const val = delEnt(c, "attgora"), ids = val ? [].concat(val) : Object.keys(st).filter((e) => e.startsWith("todo.")).slice(0, 1);
      let n = 0; const saker = [];
      for (const id of ids) if (st[id]) {
        if (id.startsWith("todo.")) n += Number(st[id].state) || 0;
        else { const x = sak(st, id); if (x) saker.push(x); }
      }
      const fler = n + saker.length - 1;
      if (saker.length) ut.push(kol("Att göra", saker[0] + (fler ? ` +${fler}` : "")));
      else if (n > 0) ut.push(kol("Att göra", `<b>${n}</b> ${n === 1 ? "sak" : "saker"}`));
    }
    if (delPa(c, "post")) {
      const s = st[delEnt(c, "post")];
      if (s && (s.state === "on" || dagarTill(s, nu) === 0)) ut.push(kol("Posten", "Kommer i dag"));
    }
    if (delPa(c, "sopor")) {
      const sd = sopdag(h, c, dagarTill, nu);
      if (sd && !(f === "morgon" && sd.dag) && !(f === "kvall" && !sd.dag)) ut.push(kol("Sophämtning", `${sd.dag ? "I morgon" : "I dag"}<span class="vks">${[sd.typ && esc(sd.typ), f === "kvall" && t(h, "ställ ut kärlet")].filter(Boolean).join(" · ")}</span>`));
    }
    if (delPa(c, "el") && (!f || f === "kvall")) ut.push(...I.elpris.call(this, st));   // V3: elpriset hör till raden nederst
    // V7-15: hur många rum som är tända – bara till skärmläsaren (syns som varma fönster i bilden, YT-4d)
    const grp = ((k._data && k._data.rumgrupper) || []).filter((g) => g.ljus && g.ljus.length);
    if (grp.length) { const pa = grp.filter((g) => g.ljus.some((e) => k._pa(e))).length; this.rum = pa === 0 ? t(h, "Släckt i hela huset") : t(h, "Tänt i {a} av {b} rum", { a: pa, b: grp.length }); }
    else {
      const ents = [...new Set((k._lampor || []).map((l) => l.ent).filter(Boolean))], n = ents.length;
      if (n) { const pa = ents.filter((e) => k._pa(e)).length; this.rum = pa === 0 ? t(h, "Alla {n} lampor släckta", { n }) : pa === n ? t(h, "Alla {n} lampor tända", { n }) : t(h, "{a} av {n} lampor tända", { a: pa, n }); }
    }
    return f === "natt" ? ut.filter((x) => x.c === "vlarm") : ut;
  },

  // V7-11/YT-4e/SL-b: nästa avgång inom 3 h – minuterna stora, "gå senast" när gångtid är satt. Linje och riktning kommer från HA → esc
  buss() {
    const m = this.k._fn && this.k._fn.aktiva && this.k._fn.aktiva.get("buss"), nu = Date.now();
    const l = ((m && m.lista) || []).filter((x) => !x.inst && x.tid.getTime() > nu - 30e3 && x.tid.getTime() < nu + 3 * 3600e3).slice(0, 2); if (!l.length) return [];
    const min = (x) => Math.max(0, Math.round((x.tid.getTime() - nu) / 60e3)), f = l[0], m0 = min(f);

    const h = this.k._hassLive || this.k._hass;
    const vem = esc([f.linje ? t(h, "Buss {l}", { l: f.linje }) : t(h, "Bussen"), f.mot ? t(h, "mot {m}", { m: f.mot }) : ""].filter(Boolean).join(" "));
    const gang = Number(m.o && m.o.gangtid_min) || 0;
    const ga = gang && m0 >= gang && m0 < 60 ? (m0 === gang ? t(h, "gå nu") : t(h, "gå senast {k}", { k: KL(new Date(f.tid.getTime() - gang * 6e4)) })) : "";
    // SL-35: stora minuter bara när det börjar brådska, annars avgångstiden
    const brat = m0 <= gang + 12, stor = m0 < 1 ? `<b>${t(h, "nu")}</b>` : brat ? `<b>${m0}</b> min` : `<b>${KL(f.tid)}</b>`;
    const nar = m0 < 1 ? "" : brat ? t(h, "går {k}", { k: KL(f.tid) }) : m0 < 60 ? t(h, "om {n} min", { n: m0 }) : "";
    return [kol(vem, `${stor}<span class="vks">${[nar, ga, l[1] ? (arSv(h) ? `sedan ${KL(l[1].tid)}` : `then ${KL(l[1].tid)}`) : ""].filter(Boolean).join(" · ")}</span>`)];
  },

  // D8-11: elpriset nu och billigaste timmen som är kvar, med dygnets staplar (samma timmedel och format som Energi, fn/ui/kurva.js)
  elpris(st) {
    const k = this.k, m = k._fn && k._fn.aktiva && k._fn.aktiva.get("energi");
    const id = (m && m.c && m.c.pris) || (k._config.energi && k._config.energi.pris) || (data(k).energi || {}).pris, s = id && st[id];
    const p = elprisTimmar(s); if (p.length < 12) return [];
    const nuT = Date.now(), nu = p.find((q) => nuT >= q.t && nuT < q.till), { fmt } = elprisFmt(s, p);
    const bill = p.filter((q) => q.till > nuT).sort((a, b) => a.v - b.v)[0];
    const hi = Math.max(...p.map((q) => q.v), 0.0001);
    const el = `<span class="vel" aria-hidden="true">${p.map((q) => `<i${q === nu ? ' class="nu"' : ""} style="height:${Math.max(4, (Math.max(0, q.v) / hi) * 100).toFixed(0)}%"></i>`).join("")}</span>`;
    return [kol(nu ? "Elpriset nu" : "Elpriset i dag", `${nu ? fmt(nu.v) : ""}${bill && bill !== nu ? `<span class="vks">${t(k._hassLive || k._hass, "billigast")} ${timTxt(bill.t)}–${timTxt(bill.till)}</span>` : ""}${el}`)];
  }
};
export default I;
