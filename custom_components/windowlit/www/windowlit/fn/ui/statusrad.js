






import { climateNot } from "../house-frame.js";
import { esc } from "../text.js";
import { t as T } from "../lang.js";
import { tempHome } from "../home-units.js";
import { OPENING, doorType } from "../door-type.js";
import { hidden, nameLabel } from "../entity-names.js";
import { notHouse, summed } from "../house-openings.js";



// pending: the alarm is on, somebody has come in and it waits for the code. disarming: on until it is off. The first in the order is the one that matters most.
const ORDER = ["triggered", "pending", "armed", "arming", "disarmed"], WORDS = { triggered: "Alarm sounding", pending: "The alarm waits for the code", armed: "Armed", arming: "Arming", disarmed: "Alarm off" };
const alarmKind = (s) => (s === "disarming" || /^armed/.test(s) ? "armed" : WORDS[s] ? s : "");
/** The alarm panel to tell about: { id, kind, name }. With several that do not say the same the name tells which one it is. */
function alarmNow(h) {
  const all = Object.keys(h.states).filter((id) => id.startsWith("alarm_control_panel.") && !hidden(h, id)).map((id) => ({ id, kind: alarmKind(String(h.states[id]?.state || "")) })).filter((x) => x.kind);
  const first = all.reduce((a, b) => (a && ORDER.indexOf(a.kind) <= ORDER.indexOf(b.kind) ? a : b), null);
  return first && { ...first, name: all.some((x) => x.kind !== first.kind) ? nameLabel(h, first.id) : "" };
}

export function statusMode(k, h, lit) {
  if (!h?.states || h.connected === false || h.connection?.connected === false) return [];
  const S = h.states, out = [];
  const alarm = alarmNow(h);
  if (alarm) { const text = T(h, WORDS[alarm.kind]) + (alarm.name ? `: ${alarm.name}` : ""); out.push({ id: "alarm", text, label: text, of: alarm.kind === "disarmed", warn: alarm.kind === "triggered" || alarm.kind === "pending", goal: "alarm", ent: alarm.id }); }
  out.push({ id: "isLit", text: T(h, lit ? "{n} on" : "All off", { n: lit }), label: T(h, lit ? (lit === 1 ? "{n} light on" : "{n} lights on") : "All lights are off", { n: lit }), goal: lit ? "isLit" : null });
  let openUp = 0, openingGive = 0, unlocked = 0, read = 0;
  let missingLock = false, missingOpening = false;
  const open = [];
  const other = notHouse(h);   // the car and the freezer: not the doors of the house
  for (const [id, s] of Object.entries(S)) {
    const lock = id.startsWith("lock."); if (!lock && !id.startsWith("binary_sensor.")) continue;
    const dc = s?.attributes?.device_class; if ((!lock && !OPENING.has(dc)) || hidden(h, id) || other.has(id)) continue;
    if (!lock) {
      if (doorType(k, id, dc) === "indoor") continue;
      if (s.state !== "on" && s.state !== "off") { missingOpening = true; continue; }
      openingGive++;
      if (s.state === "on") open.push(id);
    } else {
      if (!s?.state || s.state === "unavailable" || s.state === "unknown") { missingLock = true; continue; }
      read++;
      if (s.state !== "locked") unlocked++;
    }
  }
  openUp = open.length - summed(h, open).size;
  if (missingLock || missingOpening) {
    if (missingLock && !unlocked) read = 0;
    if (missingOpening && !openUp) openingGive = 0;
    const text = T(h, "Some locks or openings have unknown status");
    out.push({ id: "incomplete", text, label: text + ". " + T(h, "See which sensors are not responding"), warn: true, goal: "silent" });
  }
  if (read) out.push({ id: "read", text: T(h, unlocked ? (unlocked === 1 ? "{n} unlocked" : "{n} unlocked") : "Locked", { n: unlocked }), label: T(h, unlocked ? (unlocked === 1 ? "{n} lock unlocked" : "{n} locks unlocked") : "All locks are locked", { n: unlocked }), n: unlocked, warn: unlocked > 0, goal: unlocked ? "security" : null });
  if (openingGive) out.push({ id: "isOpen", text: T(h, openUp ? (openUp === 1 ? "{n} open" : "{n} open") : "All closed", { n: openUp }), label: T(h, openUp ? (openUp === 1 ? "{n} door or window open" : "{n} doors or windows open") : "All doors and windows are closed", { n: openUp }), n: openUp, warn: openUp > 0, goal: openUp ? "security" : null });
  const not = climateNot(k._data, k._data && k._data.surroundings);
  const ts = (k._data && k._data.roomGroups || []).filter((g) => !not.has(g.id)).map((g) => g.temp && S[g.temp] && tempHome(h, S[g.temp])).filter((v) => Number.isFinite(v));
  if (ts.length) {
    const lo = Math.min(...ts), hi = Math.max(...ts), f = (v) => String(Math.round(v * 10) / 10).replace(".", globalThis.sgD || ",");
    const t = T(h, "Inside {a}°", { a: f(lo) + (hi - lo >= 0.1 ? "–" + f(hi) : "") });
    out.push({ id: "climate", text: t, label: t + T(h, ". Climate per room"), goal: "climate" });
  }
  return out;
}

export function statusChipsHtml(itemList) {
  itemList = itemList.filter((c) => c.goal && c.id !== "climate" && (c.warn || c.id !== "alarm" || !c.of));
  if (!itemList.length) return "";
  return `<div class="sgstatus" role="group" aria-label="Status at a glance">${itemList.map((c) => c.goal
    ? `<button type="button" class="sgsc${c.warn ? " varn" : ""}" data-b="status" data-mal="${c.goal}" data-e="${esc(c.ent || "")}" data-key="sc-${c.id}" aria-label="${esc(c.label)}">${esc(c.text)}</button>`
    : `<span class="sgsc tyst">${esc(c.text)}</span>`).join("")}</div>`;
}
