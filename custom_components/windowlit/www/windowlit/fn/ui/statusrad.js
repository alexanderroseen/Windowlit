






import { climateNot } from "../house-frame.js";
import { esc } from "../text.js";
import { t as T } from "../lang.js";
import { OPENING, doorType } from "../door-type.js";
import { notHouse, summed } from "../house-openings.js";

const hidden = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };


export function statusMode(k, h, lit) {
  if (!h?.states || h.connected === false || h.connection?.connected === false) return [];
  const S = h.states, out = [];
  const alarm = Object.keys(S).find((id) => id.startsWith("alarm_control_panel.") && !hidden(h, id));
  if (alarm) {
    const s = String(S[alarm]?.state || ""), t = s === "disarmed" ? "Alarm off" : s === "triggered" ? "Alarm sounding" : s.startsWith("armed") ? "Armed" : s === "pending" || s === "arming" ? "Arming" : null;
    if (t) out.push({ id: "alarm", text: T(h, t), label: T(h, t), of: s === "disarmed", warn: s === "triggered", goal: "alarm", ent: alarm });
  }
  out.push({ id: "isLit", text: T(h, lit ? "{n} on" : "All off", { n: lit }), label: T(h, lit ? (lit === 1 ? "{n} light on" : "{n} lights on") : "All lights are off", { n: lit }), goal: lit ? "isLit" : null });
  let openUp = 0, openingGive = 0, unlocked = 0, read = 0;
  let missingLock = false, missingOpening = false;
  const open = [];
  const other = notHouse(h);   // the car and the freezer: not the doors of the house
  for (const [id, s] of Object.entries(S)) {
    if (hidden(h, id) || other.has(id)) continue;
    const dom = id.split(".")[0], dc = s?.attributes?.device_class;
    if (dom === "binary_sensor" && OPENING.has(dc) && doorType(k, id, dc) !== "indoor") {
      if (s.state !== "on" && s.state !== "off") { missingOpening = true; continue; }
      openingGive++;
      if (s.state === "on") open.push(id);
    } else if (dom === "lock") {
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
    out.push({ id: "incomplete", text, label: text + ". " + T(h, "See which sensors are not responding"), warn: true, goal: "koll" });
  }
  if (read) out.push({ id: "read", text: T(h, unlocked ? (unlocked === 1 ? "{n} unlocked" : "{n} unlocked") : "Locked", { n: unlocked }), label: T(h, unlocked ? (unlocked === 1 ? "{n} lock unlocked" : "{n} locks unlocked") : "All locks are locked", { n: unlocked }), n: unlocked, warn: unlocked > 0, goal: unlocked ? "koll" : null });
  if (openingGive) out.push({ id: "isOpen", text: T(h, openUp ? (openUp === 1 ? "{n} open" : "{n} open") : "All closed", { n: openUp }), label: T(h, openUp ? (openUp === 1 ? "{n} door or window open" : "{n} doors or windows open") : "All doors and windows are closed", { n: openUp }), n: openUp, warn: openUp > 0, goal: openUp ? "koll" : null });
  const not = climateNot(k._data, k._data && k._data.surroundings);
  const ts = (k._data && k._data.roomGroups || []).filter((g) => !not.has(g.id)).map((g) => g.temp && S[g.temp] && parseFloat(S[g.temp].state)).filter((v) => Number.isFinite(v));
  if (ts.length) {
    const lo = Math.min(...ts), hi = Math.max(...ts), f = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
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
