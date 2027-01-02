import { legacyWarnings } from "./lang-terms.js";



import { CRITERION, weatherName } from "./weather-labels.js";
import { cardWeather } from "./weather-state.js";
import { tim as timTxt } from "./ui/kurva.js";
import { powerPriceFmt } from "./ui/price-bars.js";
import { askPrices, priceHours } from "./system/price-list.js";
import { cheapestLeft, contractNow } from "./system/contract-price.js";
import { data, esc } from "../overview.js";
import { cardWord } from "./text.js";
import { homeStatus, NOT_PERSON } from "./home-status.js";
import { silentWords } from "./silent-words.js";
import { quietOf } from "./quiet-sensors.js";
import { icon } from "./icons.js";
import { t, hhmm, zoneOf, assign as assignE } from "./lang.js";
import { daysFrom, hourIn, sameDay } from "./night-hours.js";
import { tempHome, tempWords, windHome, windMs, windUnit } from "./home-units.js";
import { partOn, partEnt } from "./part-on.js";
import { doorType, openingShape } from "./door-type.js";
import { wasteDay } from "./idle-bin.js";
import { doneText } from "./done.js";
import { timeLeftText } from "./time-left.js";
import { ringFor } from "./idle-ring.js";
import { itemsName } from "./item-names.js";
import { text as cctvText, ICON_OF } from "./idle-camera.js";
import { guestOn, changedSince, robotState } from "./home-state.js";

const KL = (d) => hhmm(null, d);
const DOOR = new Set(["door", "window", "opening", "garage_door"]);
const SIZE = { normal: 1, large: 1.25, largest: 1.5 };
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

const CSS = `
  .vilo-kol,.vilo-vader{position:absolute;pointer-events:none;box-sizing:border-box;color:var(--sg-vila-ljus,#fff);line-height:1.2;overflow-wrap:break-word;font-size:calc(1.5rem * var(--vs,1))}
  .vilo-kol{left:0;right:0;bottom:0;isolation:isolate;display:flex;text-shadow:0 0 3px var(--sg-vila-skugga,rgba(2,4,9,.6)),0 1px 14px var(--sg-vila-skugga,rgba(2,4,9,.6));flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 48px;padding:24px 32px 26px}
  .vilo-kol::before{content:"";position:absolute;z-index:-1;left:0;right:0;bottom:0;top:-72px;background:linear-gradient(to top,var(--sg-vila-bas1,rgba(2,4,9,.66)) 0,var(--sg-vila-bas2,rgba(2,4,9,.62)) 48%,var(--sg-vila-bas4,rgba(2,4,9,.26)) 76%,transparent)}
  .vilo-kol.tom::before{display:none}
  .vlag,.vnu{transform:translate(var(--vx,0),var(--vy,0));min-width:0}
  .vlag{display:flex;align-items:center;gap:.5em;flex:0 1 auto;max-width:100%}
  .vlag .sg-i{--sg-ikon-storlek:1.35em;flex:none}
  .vlag b{font-size:1.35em;font-weight:600}
  .vlag .vm{color:var(--sg-vila-dampad,#dcd8cf)}
  .vlag.ok,.vlag.info,.vnu{color:var(--sg-vila-dampad,#dcd8cf)}
  .vlag.ok .sg-i{color:var(--sg-vila-ok,#9fd8a8)}
  .vlag.warning .sg-i{color:var(--sg-vila-varning,#ff7d5c)}.vilo-vader .sg-i{color:var(--sg-vila-dampad)}
  .vnu{display:flex;flex-wrap:wrap;gap:6px 32px;margin-left:auto;font-variant-numeric:tabular-nums}
  .vnu .sg-i{--sg-ikon-storlek:1.1em;margin-right:.35em;vertical-align:-.18em}
  .vilo-kol.larm{background:var(--sg-vila-larm,#a31515);padding:28px 36px}
  .vilo-kol.larm::before,.vilo-kol.larm .vnu{display:none}
  .larm .vlag{color:var(--sg-vila-ljus,#fff)}
  .larm .vlag .sg-i{--sg-ikon-storlek:3em}
  .larm .vlag b{display:block;font-size:2.2em;line-height:1.1}
  .larm .vlag .vm{color:var(--sg-vila-ljus,#fff)}
  .vilo-vader>*{position:relative;z-index:2}
  .vilo-vader{top:26px;right:32px;max-width:46%;text-align:right;text-shadow:0 0 3px var(--sg-vila-skugga,rgba(2,4,9,.6)),0 1px 14px var(--sg-vila-skugga,rgba(2,4,9,.6))}
  .vilo-vader:not(:empty)::before{content:"";position:absolute;z-index:1;top:-26px;bottom:-90px;right:-32px;left:-150px;background:radial-gradient(ellipse 100% 100% at 100% 0,var(--sg-vila-toning,rgba(2,4,9,.72)) 0,var(--sg-vila-toning-mitt,rgba(2,4,9,.72)) 60%,var(--sg-vila-toning-kant,rgba(2,4,9,.36)) 80%,transparent 100%)}
  .vilo-info.vh-no~.vilo-vader:not(:empty)::before{right:-150px;left:-32px;background:radial-gradient(ellipse 100% 100% at 0 0,var(--sg-vila-toning,rgba(2,4,9,.72)) 0,var(--sg-vila-toning-mitt,rgba(2,4,9,.72)) 60%,var(--sg-vila-toning-kant,rgba(2,4,9,.36)) 80%,transparent 100%)}
  .vilo-info.vh-no~.vilo-vader{right:auto;left:32px;text-align:left}
  .vilo-vader .vgr{display:block;font-size:2.4em;font-weight:300;line-height:1;font-variant-numeric:tabular-nums}
  .vilo-vader .vv{display:block;margin-top:.25em}
  .vilo-vader .sg-i{--sg-ikon-storlek:1.1em;margin-right:.3em;vertical-align:-.18em}
  .vel{display:inline-flex;align-items:flex-end;gap:2px;height:1.2em;width:8em;margin-left:.6em;vertical-align:-.1em}
  .vel i{flex:1 1 0;min-height:2px;background:var(--sg-vila-stapel,#8f8b84);border-radius:var(--sg-r-xxs,2px) 2px 0 0}
  .vel i.nu{background:var(--sg-vila-ljus)}
  .vilo-dol{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  @media (max-width:640px){.vilo-kol{font-size:calc(1.2rem * var(--vs,1));padding:20px 18px}.larm .vlag{flex-wrap:wrap}.vlag>span{min-width:0}.vnu{margin-left:0}
    .vilo .vilo-info{max-width:calc(66% - 22px)}.vilo-vader{font-size:1.1rem;right:18px;max-width:calc(32% - 18px)}.vilo-vader .vgr{font-size:2em}.vilo-info.vh-no~.vilo-vader{left:18px}}
  @media (max-width:900px){.vilo-vader .vpart{display:block}.vilo-vader .vdot{display:none}}
`;


function isOpen(k, st) {
  const A = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk");
  if (!A || !Array.isArray(A.poster)) return null;
  return A.poster.filter((p) => p.type === "read" || p.type === "port" || (String(p.ent).startsWith("binary_sensor.") && DOOR.has((st[p.ent] && st[p.ent].attributes.device_class) || "")));
}

function except(k, st) {
  const A = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("everythingOk"), s = new Set(((A && A.hiddenOnes) || []).map((p) => p.ent));
  for (const id of Object.keys(st)) if (id.startsWith("binary_sensor.")) { const dc = st[id].attributes.device_class; if (DOOR.has(dc) && doorType(k, id, dc) === "indoor") s.add(id); }
  return s;
}


// What the dashboard says about the home (sentence() in dashboard-state.js), in the same words here: a wall that shows both never says two things. Fetched when the screensaver has something
// to say; until then, and without the file, the rules below decide as before. "Open and unlocked" turned off by hand: then no door or lock is named.
let D = null, asked = 0;
function says(V, h, st, c) {
  if (!D) { if (Date.now() - asked > 6e4) { asked = Date.now(); import("./dashboard-state.js").then((m) => { D = m; }, () => {}); } return null; }
  try { return (V.teller ||= new D.Says()).take(h, { c: { guest: c.guest, guest_ent: c.guest_ent, vila_guest: c.vila_guest, childGuard_entity: c.childGuard_entity }, indoor: except(V.k, st) }); } catch (e) { console.warn("windowlit screensaver:", e); return null; }
}

export function theMode(V) {
  const k = V.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {};
  const L = (k._alarm && k._alarm.now) || [], say = V.say || null, hides = !!(say && say.hides) || guestOn(st, c);   // guests: no camera and no lock
  if (L.length && partOn(c, "behover")) {
    const x = L.find((y) => y.type !== "Burglar alarm") || L[0], show = partOn(c, "larmvad") && x.type !== "Burglar alarm", s = st[x.id];
    if (show && say && say.alarm && !L.some((y) => y.type === "Burglar alarm")) return { level: "alarm", icon: "warning", text: say.title, more: say.under, ent: x.id };
    const since = x.t ? t(h, "since {k}", { k: KL(new Date(x.t)) }) : "", multi = L.length > 1 ? t(h, "and {n} more", { n: L.length - 1 }) : "";
    return { level: "alarm", icon: "warning", text: t(h, show ? x.type : "Alarm"), more: [show && s ? itemsName(s.attributes.friendly_name) : "", since, multi].filter(Boolean).join(" · "), ent: x.id };
  }
  const seen = hides ? [] : V.cctvList || [], cctv = seen[0], fresh = seen.filter((x) => !x.calm && !x.missed).length;
  if (cctv && !cctv.calm && !cctv.missed) return { level: "warning", icon: ICON_OF[cctv.type], text: cctvText(cctv.type, cctv.nameLabel, h), more: fresh > 1 ? t(h, "and {n} more", { n: fresh - 1 }) : "" };
  // quiet camera rows (a missed visit, probably one of you) give way to warnings but come before things that are only nice to know
  const soft = !cctv ? null : cctv.missed ? { level: "info", icon: ICON_OF.visitor, text: t(h, "Someone rang the bell at {k}", { k: KL(new Date(cctv.t)) }), more: "" }
    : { level: "info", icon: ICON_OF[cctv.type], text: cctvText(cctv.type, cctv.nameLabel, h), more: t(h, "probably one of you") };
  if (say && c.vila_isOpen !== false && !say.alarm) {
    const f = say.first; if (f && !(soft && f.tone !== "alert")) return { level: f.tone === "alert" ? "warning" : "info", icon: f.icon, text: say.title, more: say.under, ent: f.ent, ents: [...new Set([f.ent, ...(say.opened || [])])] };
    if (soft) return soft; if (say.tone === "start") return { level: "info", icon: "info", text: say.title, more: say.under };
    return batteries(k, h, c) || (partOn(c, "lugn") ? { level: "ok", icon: "trestle", text: say.title, more: say.under } : null);
  }
  if (partOn(c, "isOpen") && !hides) {
    const P = isOpen(k, st), hs = homeStatus(h, { indoor: except(k, st), quiet: quietOf(h) })[1];
    if (P && P.length) {
      if (soft && !P.some((x) => x.important)) return soft;
      const p = P[0], text = p.modeKey === t(h, "Lock jammed") ? `${p.heading}: ${lowerFirst(p.modeKey)}` : p.modeKey === t(h, "Open (window)") || p.modeKey === t(h, "Open") ? t(h, "{a} is open", { a: p.heading }) : t(h, "{a} is {b}", { a: p.heading, b: lowerFirst(p.modeKey) });   // a key of its own: many languages bend "open" after the thing
      return { level: P.some((x) => x.important) ? "warning" : "info", icon: p.type === "read" ? "las-oppet" : openingShape(h, p.ent, k) === "window" ? "fonster-oppet" : "dorr-oppen", text, more: P.length > 1 ? t(h, "and {n} more", { n: P.length - 1 }) : "", ent: p.ent, ents: [...new Set([p, ...P.filter((x) => x.type !== "read" && st[x.ent] && ["on", "open", "opening"].includes(st[x.ent].state))].map((x) => x.ent))] };
    }
    if (!P && Date.now() - V.rowDone < 20e3) return null;
    if (!P && hs.level === "warning") return { level: "warning", icon: "warning", text: hs.text, more: "" };
    if (soft) return soft;
    if (hs.mute) return { level: "info", icon: "warning", text: silentWords(h, hs.told), more: "" };
    const b = batteries(k, h, c); if (b) return b;
    return hs.level === "ok" && partOn(c, "lugn") ? { level: "ok", icon: "trestle", text: hs.text, more: "" } : null;
  }
  return soft || batteries(k, h, c);
}
function batteries(k, h, c) {
  const b = partOn(c, "battery") && homeStatus(h, { noRobot: true })[2];
  if (b && b.level === "warning" && b.mute) return { level: "info", icon: "warning", text: b.text, more: b.under || "" };   // an alarm that does not answer comes before a flat battery
  return b && b.flat && b.level !== "alarm" ? { level: "info", icon: "battery", text: b.flat.text, more: "" } : null;
}


export const persons = (st, c) => {
  const not = [].concat(c?.persons_not || []), chosen = [].concat(c?.persons || []).map(p => p?.entity || p);
  return Object.keys(st).filter(e => e.startsWith("person.") && (chosen.includes(e) ||
    (!not.includes(e) && !NOT_PERSON.test(e + " " + (st[e].attributes?.friendly_name || "")))));
};

export function homeLine(h, st, c, name) {
  const all = persons(st, c), indoor = all.filter((e) => st[e].state === "home"), g = guestOn(st, c);
  if (indoor.length) return t(h, "Home: {a}", { a: indoor.map(name).join(", ") }) + (g ? t(h, " + guests") : "");
  if (g) return t(h, "Guests at home");
  return all.length && all.every((e) => !/^(unknown|unavailable|)$/.test(st[e].state)) ? t(h, "Nobody home") : "";
}
export const sinceLeft = (st, c) => changedSince(st, persons(st, c), c);

export function busDone(list, now, z = zoneOf()) {
  const later = (list || []).filter((x) => !x.setting && x.time.getTime() > now.getTime() - 30e3);
  return hourIn(now, z) >= 18 && later.length > 0 && !later.some((x) => sameDay(x.time, now, z)) ? later[0].time : null;
}
export { robotState };


const K = {
  thirsty(V, h) {
    const k = V.k;
    if (k._childMode?.() || k._sitterMode?.() || guestOn(h.states, k._config || {}) || (k._fn?.profile && k._fn.profile() !== "alla")) return;
    if (!V.water) {
      V.waterLoad ||= import("./indoor-plant.js").then(m => { V.water = m; if (V.idling) V.update(); }, () => { V.waterLoad = null; });
      return;
    }
    if (V.water.needsWater(k,h)) return { p:4, t:esc(t(h,"Thirsty plants")) };
  },

  bus(V, h) {
    const k = V.k, m = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("bus"), now = Date.now();
    const f = ((m && m.itemList) || []).find((x) => !x.setting && x.time.getTime() > now - 30e3 && x.time.getTime() < now + 3 * 3600e3);
    if (!f) { const next = busDone(m && m.itemList, new Date(now), zoneOf(h)); return next ? { p: 6, t: esc([t(h, "No more buses tonight"), t(h, "first bus tomorrow at {k}", { k: KL(next) })].join(" · ")) } : null; }
    const min = Math.max(0, Math.round((f.time.getTime() - now) / 60e3)), times = Number(m.o && m.o.walkTime_min) || 0;
    const ga = times && min >= times && min <= times + 30 ? (min === times ? t(h, "leave now") : t(h, "leave by {k}", { k: KL(new Date(f.time.getTime() - times * 6e4)) })) : "";
    const when = min < 1 ? t(h, "now") : min < 60 ? t(h, "in {n} min", { n: min }) : KL(f.time);
    return { p: min <= times + 30 ? 0 : 6, t: esc([`${f.line ? t(h, "Bus {l}", { l: f.line }) : t(h, "The bus")} ${when}`, ga].filter(Boolean).join(" · ")) };
  },
  robot(V, h, st) {
    const r = robotState(st, V.k._config || {}, h); if (!r) return null;
    const nameLabel = (st[r.ent].attributes || {}).friendly_name || r.ent;
    const text = t(h, r.error ? "{a} needs help" : r.lawn ? "{a} is mowing" : "{a} is cleaning", { a: nameLabel }), m = V.k._idleMower?.now;
    return { p: r.error ? 0.8 : 5.5, t: esc([text, ...(m && m.id === r.ent && !r.error ? V.mowerM.rowText(h, m) : [])].join(" · ")) };
  },
  since(V, h, st, c) {
    const L = sinceLeft(st, c); if (!L.length) return null;
    const s = st[L[0]], nameLabel = (s.attributes || {}).friendly_name || L[0];
    return { p: 1.5, t: esc([t(h, "Since you left: {a} at {k}", { a: nameLabel, k: KL(new Date(s.last_changed)) }), L.length > 1 ? t(h, "and {n} more", { n: L.length - 1 }) : ""].filter(Boolean).join(" ")) };
  },
  done(V, h, st, c, now) {
    const text = doneText(h, st, partEnt(c, "done"), now.getTime()), left = timeLeftText(h, partEnt(c, "done"), now.getTime());
    return text || left ? { p: text ? 1.8 : 4.2, t: esc([text, left].filter(Boolean).join(" · ")) } : null;   // what is done comes early, what still runs after what has to be done
  },
  waste(V, h, st, c, now, daysTo) {
    const sd = wasteDay(h, c, daysTo, now), tim = hourIn(now, h?.config?.time_zone); if (!sd || (!sd.day && tim >= 17)) return null;   // the day of the bins is always the one at home, and so is the hour
    return { p: sd.day ? (tim >= 15 ? 1 : 5) : 1, t: esc([t(h, sd.day ? "Bin collection tomorrow" : "Bin collection today"), sd.type].filter(Boolean).join(": ")) };
  },
  todo(V, h, st, c) {
    const choice = partEnt(c, "todo"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("todo.")).slice(0, 1);
    let n = 0; const things = [];
    for (const id of ids) if (st[id]) { if (id.startsWith("todo.")) n += Number(st[id].state) || 0; else { const x = thing(st, id); if (x) things.push(x); } }
    const multi = n + things.length - 1;
    return things.length ? { p: 2, t: things[0] + (multi > 0 ? " " + t(h, "and {n} more", { n: multi }) : "") } : n > 0 ? { p: 4, t: t(h, n === 1 ? "{n} thing to do" : "{n} things to do", { n }) } : null;
  },
  entry(V, h, st, c, now, daysTo) {
    const s = st[partEnt(c, "entry")];
    return s && (s.state === "on" || daysTo(s, now) === 0) ? { p: 3, t: t(h, "Post arrives today") } : null;
  },

  own(V, h, st) {
    const out = [];
    for (const id of [].concat(partEnt(V.k._config || {}, "own") || [])) {
      const s = st[id], a = (s && s.attributes) || {}; if (!s || /^(unknown|unavailable|off|)$/.test(s.state)) continue;
      let v = s.state === "on" ? "" : s.state; try { const own = v && cardWord(h, s); if (own) v = own; else if (v && h.formatEntityState) v = h.formatEntityState(s); else if (v && a.unit_of_measurement) v = `${v} ${a.unit_of_measurement}`; } catch (e) {   }
      out.push([nameLabel(st, id), esc(v)].filter(Boolean).join(" "));
    }
    return out.length ? { p: 4.5, t: out.join(" · ") } : null;
  },
  el(V, h, st, c) {
    const k = V.k, m = k._fn && k._fn.activeOnes && k._fn.activeOnes.get("energy");
    const id = (m && m.c && m.c.price) || (c.energy && c.energy.price) || (data(k).energy || {}).price, s = id && st[id];
    const nowT = Date.now(); if (s) askPrices(h, id, nowT);
    const p = priceHours(h, s, "today", nowT); if (p.length < 12) return null;
    const now = p.find((q) => nowT >= q.t && nowT < q.to), { fmt } = powerPriceFmt(s, p, h), hi = Math.max(...p.map((q) => q.v), 0.0001);
    const bill = cheapestLeft(h, s, contractNow(h), nowT); if (!now && !bill) return null;   // only a contract by the hour has something to gain; the electricity view says the same hour
    const el = partOn(c, "elgraf") ? `<span class="vel" aria-hidden="true">${p.map((q) => `<i${q === now ? ' class="nu"' : ""} style="height:${Math.max(4, (Math.max(0, q.v) / hi) * 100).toFixed(0)}%"></i>`).join("")}</span>` : "";
    return { p: 5, t: [now ? t(h, "Electricity {v}", { v: fmt(now.v) }) : "", bill ? (bill.now ? t(h, "cheapest now") : `${t(h, "cheapest")} ${timTxt(bill.t)}–${timTxt(bill.to)}`) : ""].filter(Boolean).join(" · ") + el };
  },
};
const nameLabel = (st, id) => esc(st[id]?.attributes?.friendly_name || id);
export function warningLabel(h, states, id) {
  const name = states[id]?.attributes?.friendly_name || id;
  return esc(t(h, legacyWarnings.get(name) || name));
}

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


export function forecastLine(list, now, read = Number, z = zoneOf()) {   // read: from the unit of the weather to the one of the home
  const hour = hourIn(now, z), when = hour < 11 ? 0 : hour >= 17 ? 1 : -1; if (when < 0) return null;
  const f = (list || []).find((x) => daysFrom(now, x.datetime, z) === when);
  if (!f || !Number.isFinite(Number(f.temperature))) return null;
  return { tomorrow: when === 1, high: Math.round(read(f.temperature)), low: Number.isFinite(Number(f.templow)) && f.templow !== null ? Math.round(read(f.templow)) : null, condition: f.condition };
}

function forecast(V, h, id) {
  const c = V.fc;
  if ((!c || c.id !== id || Date.now() - c.at > 3600000) && h.callWS) {
    V.fc = { id, at: Date.now(), list: c && c.id === id ? c.list : [] };
    h.callWS({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: id }, return_response: true })
      .then((r) => { const x = r && r.response && r.response[id]; if (x && V.fc.id === id) V.fc.list = x.forecast || []; }).catch(() => {});
  }
  return V.fc ? V.fc.list : [];
}

/** What is said on one line with dots between, and on a phone one below the other, without dots. */
const parts = (list) => list.map((x) => `<span class="vpart">${esc(x)}</span>`).join('<span class="vdot"> · </span>');

function weather(V, h, st, c) {
  const atPos = cardWeather(V.k, h), v = st[atPos], rad = [];
  const temp = v ? tempHome(h, v, v.attributes.temperature) : NaN;
  if (partOn(c, "weather") && Number.isFinite(temp)) {
    const number = String(Math.round(temp)).replace("-", "−"), want = weatherName(h, v.state), wind = windMs(h, v.attributes);
    rad.push(`<span class="vgr"><span class="vilo-dol">${tempWords(h, t(h, "Outside {v} °C", { v: number }))}</span><span aria-hidden="true">${number}°</span></span>`);
    const u = [CRITERION[v.state] ? want : "", partOn(c, "wind") && Number.isFinite(wind) ? `${Math.round(windHome(h, wind))} ${windUnit(h)}` : ""].filter(Boolean);
    if (u.length) rad.push(`<span class="vv">${parts(u)}</span>`);
    const p = forecastLine(forecast(V, h, atPos), new Date(), (x) => tempHome(h, v, x), zoneOf(h));
    if (p) {
      const deg = (x) => String(x).replace("-", "−") + "°", range = p.low == null ? deg(p.high) : `${deg(p.high)} / ${deg(p.low)}`;
      rad.push(`<span class="vv">${parts([t(h, p.tomorrow ? "Tomorrow" : "Today"), p.tomorrow && CRITERION[p.condition] ? weatherName(h, p.condition) : "", range].filter(Boolean))}</span>`);
    }
  }
  if (partOn(c, "warning")) {
    const choice = partEnt(c, "warning"), ids = choice ? [].concat(choice) : Object.keys(st).filter((e) => e.startsWith("binary_sensor.") && /halka|frost/.test(e));
    for (const id of ids) if (st[id] && st[id].state === "on") rad.push(`<span class="vv">${icon("warning")}${warningLabel(h, st, id)}</span>`);
  }
  return rad.join("");
}


// the mower in the picture, when it is chosen and the home has one; the module is not loaded otherwise
function mower(V, h, st, off) {
  const k = V.k, on = V.idling && !off && partOn(k._config || {}, "mower") && Object.keys(st).some((e) => e.startsWith("lawn_mower."));
  try {
    if (!on) k._idleMower?.clear();
    else if (V.mowerM) (k._idleMower ||= new V.mowerM.IdleMower(k)).show(h);
    else V.mowerP ||= import("./idle-mower.js").then((m) => { V.mowerM = m; if (V.idling) V.update(); }, () => { V.mowerP = null; });
  } catch (e) { console.warn("windowlit screensaver: the mower", e); }
}

export function draw(daysTo, night, lost) {
  const el = this.el, k = this.k, h = k._hassLive || k._hass, st = (h && h.states) || {}, c = k._config || {}, column = el.querySelector(".vilo-kol");
  if (!this.rowDone) {
    this.rowDone = Date.now();
    column.innerHTML = '<span class="vlag" aria-live="polite"></span><span class="vnu"></span>';
    column.insertAdjacentHTML("afterend", `<div class="vilo-vader" id="sg-vilo-vader"></div><style>${CSS}</style>`);
    const vk = el.querySelector(".vk"); vk.setAttribute("aria-describedby", vk.getAttribute("aria-describedby") + " sg-vilo-vader");

    vk.addEventListener("click", () => {
      const ent = this.lowEnt, A = k._fn && k._fn.activeOnes.get("everythingOk");
      if (ent && A && k._rest && partOn(k._config || {}, "press")) setTimeout(() => { if (!this.idling && k.isConnected) A.showEntry({ ent }); }, 400);
    });
  }
  this.say = lost ? null : says(this, h, st, c);
  let l = lost ? null : theMode(this);
  if (night && l && l.level !== "alarm" && l.level !== "warning") l = null;
  this.lowEnt = l && l.ent;
  ringFor(k, l && (l.ents || l.ent));
  mower(this, h, st, lost || night);
  const right = lost || night ? [] : current(this, daysTo), low = column.firstElementChild;
  column.className = "vilo-kol" + (l && l.level === "alarm" ? " larm" : !l && !right.length ? " tom" : "");
  low.className = "vlag" + (l ? " " + l.level : "");
  assignE(low, !l ? "" : icon(l.icon) + (l.level === "alarm" ? `<span><b>${esc(l.text)}</b><span class="vm">${esc(l.more)}</span></span>`
    : `<span>${l.level === "warning" ? `<b>${esc(l.text)}</b>` : esc(l.text)}${l.more ? `<span class="vm"> · ${esc(l.more)}</span>` : ""}</span>`), "html");
  assignE(low.nextElementSibling, right.map((x) => `<span>${x.t}</span>`).join(""), "html");
  assignE(el.querySelector(".vilo-vader"), lost || night ? "" : weather(this, h, st, c), "html");
  el.style.setProperty("--vs", SIZE[c.idle_text] || 1);
  const step = Math.floor(Date.now() / 9e5) % 3; el.style.setProperty("--vx", step * 4 + "px"); el.style.setProperty("--vy", -step * 2 + "px");
}
