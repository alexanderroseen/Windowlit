// VILA-RAD (REGISTER): skärmsläckarens enda rad. Vänster = läget i en mening (larm > kamera > öppet/olåst > batterier > lugnt),
// höger = det mest aktuella just nu (buss, sopor, att göra, post, elpris), hörnet mitt emot klockan = vädret.
// Läget kommer ur Koll (fn/alltOk.js): samma namn, innerdörrar och dolda saker som i resten av kortet. Anropas med vilokortet som this.
import { CRITERION } from "./vader.js";
import { powerPriceHours, powerPriceFmt, timTxt } from "./ui/kurva.js";
import { data, esc } from "../oversikt.js";
import { homeStatus, NOT_PERSON } from "./hemstatus.js";
import { icon } from "./ikoner.js";
import { t, assign as assignE } from "./sprak.js";
import { partOn, partEnt } from "./delar.js";
import { doorType } from "./dorrtyp.js";
import { wasteDay } from "./vilosop.js";
import { doneText } from "./klart.js";
import { ringFor } from "./vilring.js";
import { itemsName } from "./foremalnamn.js";
import { text as cctvText, ICON_OF } from "./vilokam.js";
import { guestOn, changedSince, robotState } from "./hemlage.js";

const KL = (d) => d.toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const DOOR = new Set(["door", "window", "opening", "garage_door"]);
const SIZE = { normal: 1, large: 1.25, largest: 1.5 };
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const CSS = `
  .vilo-kol,.vilo-vader{position:absolute;pointer-events:none;box-sizing:border-box;color:var(--sg-vila-ljus,#fff);line-height:1.2;overflow-wrap:break-word;font-size:calc(1.5rem * var(--vs,1))}
  .vilo-kol{left:0;right:0;bottom:0;isolation:isolate;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 48px;padding:24px 32px 26px}
  .vilo-kol::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;top:-64px;background:linear-gradient(to top,var(--sg-vila-bas1,rgba(2,4,9,.80)) 0,var(--sg-vila-bas2,rgba(2,4,9,.70)) 45%,var(--sg-vila-bas4,rgba(2,4,9,.29)) 74%,transparent)}
  .vilo-kol.tom::before{display:none}
  .vlag,.vnu{transform:translate(var(--vx,0),var(--vy,0));min-width:0}
  .vlag{display:flex;align-items:center;gap:.5em;flex:0 1 auto;max-width:100%}
  .vlag .sg-i{--sg-ikon-storlek:1.35em;flex:none}
  .vlag b{font-size:1.35em;font-weight:600}
  .vlag .vm{color:var(--sg-vila-dampad,#dcd8cf);white-space:nowrap}
  .vlag.ok,.vlag.info,.vnu{color:var(--sg-vila-dampad,#dcd8cf)}
  .vlag.ok .sg-i{color:var(--sg-vila-ok,#9fd8a8)}
  .vlag.warning .sg-i,.vilo-vader .sg-i{color:var(--sg-vila-varning,#ffb84d)}
  .vnu{display:flex;flex-wrap:wrap;gap:6px 32px;margin-left:auto;font-variant-numeric:tabular-nums}
  .vnu .sg-i{--sg-ikon-storlek:1.1em;margin-right:.35em;vertical-align:-.18em}
  .vilo-kol.larm{background:var(--sg-vila-larm,#a31515);padding:28px 36px}
  .vilo-kol.larm::before,.vilo-kol.larm .vnu{display:none}
  .larm .vlag{color:var(--sg-vila-ljus,#fff)}
  .larm .vlag .sg-i{--sg-ikon-storlek:3em}
  .larm .vlag b{display:block;font-size:2.2em;line-height:1.1}
  .larm .vlag .vm{color:var(--sg-vila-ljus,#fff);white-space:normal}
  .vilo-vader{z-index:1;top:26px;right:32px;text-align:right;text-shadow:0 1px 10px var(--sg-vila-toning,rgba(2,4,9,.78))}
  .vilo-info.vh-no~.vilo-vader{right:auto;left:32px;text-align:left}
  .vilo-vader .vgr{display:block;font-size:2.4em;font-weight:300;line-height:1;font-variant-numeric:tabular-nums}
  .vilo-vader .vv{display:block;margin-top:.25em}
  .vilo-vader .sg-i{--sg-ikon-storlek:1.1em;margin-right:.3em;vertical-align:-.18em}
  .vel{display:inline-flex;align-items:flex-end;gap:2px;height:1.2em;width:8em;margin-left:.6em;vertical-align:-.1em}
  .vel i{flex:1 1 0;min-height:2px;background:var(--sg-vila-stapel,#8f8b84);border-radius:2px 2px 0 0}
  .vel i.nu{background:var(--sg-ljus-pa)}
  .vilo-dol{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  @media (max-width:640px){.vilo-kol{font-size:calc(1.2rem * var(--vs,1));padding:20px 18px}.vlag{flex-wrap:wrap}.vnu{margin-left:0}.vlag b{flex:1 1 60%}
    .vilo .vilo-info{max-width:calc(66% - 22px)}.vilo-vader{font-size:1.1rem;right:18px;max-width:calc(32% - 18px)}.vilo-vader .vgr{font-size:2em}.vilo-info.vh-no~.vilo-vader{left:18px}}
`;

/** det som är öppet eller olåst enligt Koll, viktigast först; null = Koll är avstängd */
function isOpen(k, st) {
  const A = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk");
  if (!A || !Array.isArray(A.poster)) return null;
  return A.poster.filter((p) => p.type === "read" || p.type === "port" || (String(p.ent).startsWith("binary_sensor.") && DOOR.has((st[p.ent] && st[p.ent].attributes.device_class) || "")));
}
// lås och dörrar som skärmen inte ska räkna: innerdörrar och det hushållet dolt i Koll
function except(k, st) {
  const A = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk"), s = new Set(((A && A.hiddenOnes) || []).map((p) => p.ent));
  for (const id of Object.keys(st)) if (id.startsWith("binary_sensor.")) { const dc = st[id].attributes.device_class; if (DOOR.has(dc) && doorType(k, id, dc) === "indoor") s.add(id); }
  return s;
}

/** läget i en mening: { niva: larm|varning|info|ok, ikon, text, mer, ent } eller null = inget att säga */
export function theMode(V) {
  const k = V.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {};
  const L = (k._alarm && k._alarm.now) || [];
  if (L.length && partOn(c, "behover")) {
    const x = L.find((y) => y.type !== "Inbrottslarm") || L[0], show = partOn(c, "larmvad") && x.type !== "Inbrottslarm", s = st[x.id];
    const since = x.t ? t(h, "sedan {k}", { k: KL(new Date(x.t)) }) : "", multi = L.length > 1 ? t(h, "och {n} till", { n: L.length - 1 }) : "";
    return { level: "alarm", icon: "warning", text: t(h, show ? x.type : "Larm"), more: [show && s ? itemsName(s.attributes.friendly_name) : "", since, multi].filter(Boolean).join(" · "), ent: x.id };
  }
  const cctv = (V.cctvList || [])[0];
  if (cctv) return { level: "warning", icon: ICON_OF[cctv.type], text: cctvText(cctv.type, cctv.nameLabel, h), more: V.cctvList.length > 1 ? t(h, "och {n} till", { n: V.cctvList.length - 1 }) : "" };
  if (partOn(c, "isOpen")) {
    const P = isOpen(k, st), hs = homeStatus(h, { indoor: except(k, st) })[1];
    if (P && P.length) {
      const p = P[0], text = p.modeKey === t(h, "Låset har fastnat") ? `${p.heading}: ${lowerFirst(p.modeKey)}` : t(h, "{a} är {b}", { a: p.heading, b: lowerFirst(p.modeKey) });
      return { level: P.some((x) => x.important) ? "warning" : "info", icon: p.type === "read" ? "las-oppet" : "dorr-oppen", text, more: P.length > 1 ? t(h, "och {n} till", { n: P.length - 1 }) : "", ent: p.ent };
    }
    if (!P && Date.now() - V.rowDone < 20e3) return null;   // Koll laddas strax efter vilan
    if (!P && hs.level === "warning") return { level: "warning", icon: "warning", text: hs.text, more: "" };
    if (hs.mute) return { level: "info", icon: "warning", text: t(h, "{n} givare svarar inte", { n: hs.mute }), more: "" };   // aldrig en bock när något är okänt
    const b = batteries(k, h, c); if (b) return b;
    return hs.level === "ok" && partOn(c, "lugn") ? { level: "ok", icon: "trestle", text: hs.text, more: "" } : null;
  }
  return batteries(k, h, c);
}
function batteries(k, h, c) {
  const b = partOn(c, "battery") && homeStatus(h, { noRobot: true })[2];
  return b && b.which ? { level: "info", icon: "battery", text: b.text, more: "" } : null;
}

// SL-39 / NP-13: vilka som räknas som personer, hemmaraden och vad som hänt sedan alla gick
export const persons = (st, c) => { const not = [].concat((c && c.persons_not) || []); return Object.keys(st).filter((e) => e.startsWith("person.") && !not.includes(e) && !NOT_PERSON.test(`${e} ${(st[e].attributes || {}).friendly_name || ""}`)); };
/** "Hemma: Anna + gäster", "Ingen hemma" eller ""; okänt läge ger aldrig "Ingen hemma" */
export function homeLine(h, st, c, name) {
  const all = persons(st, c), indoor = all.filter((e) => st[e].state === "home"), g = guestOn(st, c);
  if (indoor.length) return t(h, "Hemma: {a}", { a: indoor.map(name).join(", ") }) + (g ? t(h, " + gäster") : "");
  if (g) return t(h, "Gäster hemma");
  return all.length && all.every((e) => !/^(unknown|unavailable|)$/.test(st[e].state)) ? t(h, "Ingen hemma") : "";
}
export const sinceLeft = (st, c) => changedSince(st, persons(st, c), c);
/** SL-39: sant när dagens avgångar är slut: inga fler i dag men en i morgon (en tom lista bevisar inget) */
export function busDone(list, now) {
  const later = (list || []).filter((x) => !x.setting && x.time.getTime() > now.getTime() - 30e3), today = now.toDateString();
  return now.getHours() >= 18 && later.length > 0 && !later.some((x) => x.time.toDateString() === today) ? later[0].time : null;
}
export { robotState };

// ---------- höger: det mest aktuella ----------
const K = {
  // nästa avgång inom 3 h; "nära" = dags att tänka på den
  bus(V, h) {
    const k = V.k, m = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus"), now = Date.now();
    const f = ((m && m.itemList) || []).find((x) => !x.setting && x.time.getTime() > now - 30e3 && x.time.getTime() < now + 3 * 3600e3);
    if (!f) { const next = busDone(m && m.itemList, new Date(now)); return next ? { p: 6, t: esc([t(h, "Ingen mer buss i kväll"), t(h, "första i morgon {k}", { k: KL(next) })].join(" · ")) } : null; }
    const min = Math.max(0, Math.round((f.time.getTime() - now) / 60e3)), times = Number(m.o && m.o.walkTime_min) || 0;
    const ga = times && min >= times && min <= times + 30 ? (min === times ? t(h, "gå nu") : t(h, "gå senast {k}", { k: KL(new Date(f.time.getTime() - times * 6e4)) })) : "";
    const when = min < 1 ? t(h, "nu") : min < 60 ? t(h, "om {n} min", { n: min }) : KL(f.time);
    return { p: min <= times + 30 ? 0 : 6, t: esc([`${f.line ? t(h, "Buss {l}", { l: f.line }) : t(h, "Bussen")} ${when}`, ga].filter(Boolean).join(" · ")) };
  },
  robot(V, h, st) {
    const r = robotState(st, V.k._config || {}); if (!r) return null;
    const nameLabel = (st[r.ent].attributes || {}).friendly_name || r.ent;
    return { p: r.error ? 0.8 : 5.5, t: esc(t(h, r.error ? "{a} behöver hjälp" : r.lawn ? "{a} klipper" : "{a} städar", { a: nameLabel })) };
  },
  since(V, h, st, c) {
    const L = sinceLeft(st, c); if (!L.length) return null;
    const s = st[L[0]], nameLabel = (s.attributes || {}).friendly_name || L[0];
    return { p: 1.5, t: esc([t(h, "Sedan ni gick: {a} {k}", { a: nameLabel, k: KL(new Date(s.last_changed)) }), L.length > 1 ? t(h, "och {n} till", { n: L.length - 1 }) : ""].filter(Boolean).join(" ")) };
  },
  done(V, h, st, c, now) {
    const text = doneText(h, st, partEnt(c, "done"), now.getTime());
    return text ? { p: 1.8, t: esc(text) } : null;
  },
  waste(V, h, st, c, now, daysTo) {
    const sd = wasteDay(h, c, daysTo, now), tim = now.getHours(); if (!sd || (!sd.day && tim >= 17)) return null;
    return { p: sd.day ? (tim >= 15 ? 1 : 5) : 1, t: esc([t(h, sd.day ? "Sophämtning i morgon" : "Sophämtning i dag"), sd.type].filter(Boolean).join(": ")) };
  },
  todo(V, h, st, c) {
    const choice = partEnt(c, "todo"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("todo.")).slice(0, 1);
    let n = 0; const things = [];
    for (const id of ids) if (st[id]) { if (id.startsWith("todo.")) n += Number(st[id].state) || 0; else { const x = thing(st, id); if (x) things.push(x); } }
    const multi = n + things.length - 1;
    return things.length ? { p: 2, t: things[0] + (multi > 0 ? " " + t(h, "och {n} till", { n: multi }) : "") } : n > 0 ? { p: 4, t: t(h, n === 1 ? "{n} sak att göra" : "{n} saker att göra", { n }) } : null;
  },
  entry(V, h, st, c, now, daysTo) {
    const s = st[partEnt(c, "entry")];
    return s && (s.state === "on" || daysTo(s, now) === 0) ? { p: 3, t: t(h, "Posten kommer i dag") } : null;
  },
  // valfria entiteter: "Pool 24,5 °C"; på/av visas bara när den är på
  own(V, h, st) {
    const out = [];
    for (const id of [].concat(partEnt(V.k._config || {}, "own") || [])) {
      const s = st[id], a = (s && s.attributes) || {}; if (!s || /^(unknown|unavailable|off|)$/.test(s.state)) continue;
      let v = s.state === "on" ? "" : s.state; try { if (v && h.formatEntityState) v = h.formatEntityState(s); else if (v && a.unit_of_measurement) v = `${v} ${a.unit_of_measurement}`; } catch (e) { /* råvärdet */ }
      out.push([nameLabel(st, id), esc(v)].filter(Boolean).join(" "));
    }
    return out.length ? { p: 4.5, t: out.join(" · ") } : null;
  },
  el(V, h, st, c) {
    const k = V.k, m = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy");
    const id = (m && m.c && m.c.price) || (c.energy && c.energy.price) || (data(k).energy || {}).price, s = id && st[id];
    const p = powerPriceHours(s); if (p.length < 12) return null;
    const nowT = Date.now(), now = p.find((q) => nowT >= q.t && nowT < q.to), { fmt } = powerPriceFmt(s, p), hi = Math.max(...p.map((q) => q.v), 0.0001);
    const bill = p.filter((q) => q.to > nowT).sort((a, b) => a.v - b.v)[0]; if (!now && !bill) return null;
    const el = partOn(c, "elgraf") ? `<span class="vel" aria-hidden="true">${p.map((q) => `<i${q === now ? ' class="nu"' : ""} style="height:${Math.max(4, (Math.max(0, q.v) / hi) * 100).toFixed(0)}%"></i>`).join("")}</span>` : "";
    return { p: 5, t: [now ? t(h, "El {v}", { v: fmt(now.v) }) : "", bill ? (bill === now ? t(h, "billigast nu") : `${t(h, "billigast")} ${timTxt(bill.t)}–${timTxt(bill.to)}`) : ""].filter(Boolean).join(" · ") + el };
  },
};
const nameLabel = (st, id) => esc((st[id] && st[id].attributes.friendly_name) || id);
// en entitet som "sak att göra": på/larmläge ger namnet; en textsensor utan fasta val ger "namn: text"
function thing(st, id) {
  const s = st[id], v = String(s.state), a = s.attributes;
  if (["on", "present", "actionrequired", "error", "problem"].includes(v)) return nameLabel(st, id);
  const text = id.startsWith("sensor.") && !a.options && !a.unit_of_measurement && !Number.isFinite(Number(v)) && !/^(|ingen|inga|none|off|ok|unknown|unavailable)$/i.test(v);
  return text ? `${nameLabel(st, id)}: ${esc(v)}` : "";
}
export function current(V, daysTo, now = new Date()) {
  const k = V.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {}, out = [];
  for (const id of Object.keys(K)) if (partOn(c, id)) { const x = K[id](V, h, st, c, now, daysTo); if (x) out.push({ ...x, p: c.idle_first === id ? -1 : x.p }); }
  return out.sort((a, b) => a.p - b.p).slice(0, Number(c.idle_amount) || 1);
}

// SL-40: morgon = dagens högsta/lägsta, kväll = vädret i morgon; mitt på dagen inget
export function forecastLine(list, now) {
  const hour = now.getHours(), when = hour < 11 ? 0 : hour >= 17 ? 1 : -1; if (when < 0) return null;
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + when).toDateString();
  const f = (list || []).find((x) => new Date(x.datetime).toDateString() === day);
  if (!f || !Number.isFinite(Number(f.temperature))) return null;
  return { tomorrow: when === 1, high: Math.round(f.temperature), low: Number.isFinite(Number(f.templow)) && f.templow !== null ? Math.round(f.templow) : null, condition: f.condition };
}
// prognosen hämtas högst en gång i timmen; utan stöd (MQTT, gammalt HA) blir det ingen rad
function forecast(V, h, id) {
  const c = V.fc;
  if ((!c || c.id !== id || Date.now() - c.at > 3600000) && h.callWS) {
    V.fc = { id, at: Date.now(), list: c && c.id === id ? c.list : [] };
    h.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: id }, return_response: true })
      .then((r) => { const x = r && r.response && r.response[id]; if (x && V.fc.id === id) V.fc.list = x.forecast || []; }).catch(() => {});
  }
  return V.fc ? V.fc.list : [];
}

function weather(V, h, st, c) {
  const atPos = (c.weather && st[c.weather] ? c.weather : null) || Object.keys(st).find((e) => e.startsWith("weather.")), v = st[atPos], rad = [];
  const temp = v && v.attributes.temperature != null ? Number(v.attributes.temperature) : NaN;
  if (partOn(c, "weather") && Number.isFinite(temp)) {
    const number = String(Math.round(temp)).replace("-", "−"), want = CRITERION[v.state], wind = Number(v.attributes.wind_speed);
    rad.push(`<span class="vgr"><span class="vilo-dol">${t(h, "Ute {v} °C", { v: number })}</span><span aria-hidden="true">${number}°</span></span>`);
    const u = [want ? t(h, want) : "", partOn(c, "wind") && v.attributes.wind_speed != null && Number.isFinite(wind) ? `${Math.round(v.attributes.wind_speed_unit === "m/s" ? wind : wind / 3.6)} m/s` : ""].filter(Boolean);
    if (u.length) rad.push(`<span class="vv">${u.join(" · ")}</span>`);
    const p = forecastLine(forecast(V, h, atPos), new Date());
    if (p) {
      const deg = (x) => String(x).replace("-", "−") + "°", range = p.low == null ? deg(p.high) : `${deg(p.high)} / ${deg(p.low)}`;
      rad.push(`<span class="vv">${esc([t(h, p.tomorrow ? "I morgon" : "I dag"), p.tomorrow && CRITERION[p.condition] ? t(h, CRITERION[p.condition]) : "", range].filter(Boolean).join(" · "))}</span>`);
    }
  }
  if (partOn(c, "warning")) {
    const choice = partEnt(c, "warning"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /halka|frost/.test(e));
    for (const id of ids) if (st[id] && st[id].state === "on") rad.push(`<span class="vv">${icon("warning")}${nameLabel(st, id)}</span>`);
  }
  return rad.join("");
}

/** ritar raden och vädret; natt = bara det som kräver något */
export function draw(daysTo, night, lost) {
  const el = this.el, k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {}, column = el.querySelector(".vilo-kol");
  if (!this.rowDone) {
    this.rowDone = Date.now();
    column.innerHTML = '<span class="vlag" aria-live="polite"></span><span class="vnu"></span>';
    column.insertAdjacentHTML("afterend", `<div class="vilo-vader" id="sg-vilo-vader"></div><style>${CSS}</style>`);
    const vk = el.querySelector(".vk"); vk.setAttribute("aria-describedby", vk.getAttribute("aria-describedby") + " sg-vilo-vader");
    // trycket väcker som förut (fn/vilokort.js) och flyger sedan till det raden handlar om
    vk.addEventListener("click", () => {
      const ent = this.lowEnt, A = k._fn && k._fn.activeOnes.get("everythingOk");
      if (ent && A && k._rest && partOn(k._config || {}, "press")) setTimeout(() => { if (!this.idling && k.isConnected) A.showEntry({ ent }); }, 400);
    });
  }
  let l = lost ? null : theMode(this);
  if (night && l && l.level !== "alarm" && l.level !== "warning") l = null;
  this.lowEnt = l && l.ent;
  ringFor(k, this.lowEnt);
  const right = lost || night ? [] : current(this, daysTo), low = column.firstElementChild;
  column.className = "vilo-kol" + (l && l.level === "alarm" ? " larm" : !l && !right.length ? " tom" : "");
  low.className = "vlag" + (l ? " " + l.level : "");
  assignE(low, !l ? "" : icon(l.icon) + (l.level === "alarm" ? `<span><b>${esc(l.text)}</b><span class="vm">${esc(l.more)}</span></span>`
    : `${l.level === "warning" ? `<b>${esc(l.text)}</b>` : `<span>${esc(l.text)}</span>`}${l.more ? `<span class="vm">${esc(l.more)}</span>` : ""}`), "html");
  assignE(low.nextElementSibling, right.map((x) => `<span>${x.t}</span>`).join(""), "html");
  assignE(el.querySelector(".vilo-vader"), lost || night ? "" : weather(this, h, st, c), "html");
  el.style.setProperty("--vs", SIZE[c.idle_text] || 1);
  const step = Math.floor(Date.now() / 9e5) % 3; el.style.setProperty("--vx", step * 4 + "px"); el.style.setProperty("--vy", -step * 2 + "px");   // mot inbränning
}
