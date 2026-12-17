






import { esc } from "../text.js";
import { t as T } from "../lang.js";
import { OPENING, doorType } from "../door-type.js";

const hidden = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };


export function statusMode(k, h, lit) {
  if (!h || !h.states) return [];
  const S = h.states, out = [];
  const alarm = Object.keys(S).find((id) => id.startsWith("alarm_control_panel.") && !hidden(h, id));
  if (alarm) {
    const s = S[alarm].state, t = s === "disarmed" ? "Larm av" : s === "triggered" ? "Larmet går" : s.startsWith("armed") ? "Larmat" : s === "pending" || s === "arming" ? "Larmar strax" : null;
    if (t) out.push({ id: "alarm", text: T(h, t), label: T(h, t), of: s === "disarmed", warn: s === "triggered", goal: "alarm", ent: alarm });
  }
  out.push({ id: "isLit", text: T(h, lit ? (lit === 1 ? "{n} tänd" : "{n} tända") : "Allt släckt", { n: lit }), label: T(h, lit ? (lit === 1 ? "{n} lampa tänd" : "{n} lampor tända") : "Alla lampor är släckta", { n: lit }), goal: lit ? "isLit" : null });
  let openUp = 0, openingGive = 0, unlocked = 0, read = 0;
  for (const [id, s] of Object.entries(S)) {
    if (hidden(h, id)) continue;
    const dom = id.split(".")[0], dc = s.attributes.device_class;
    if (dom === "binary_sensor" && OPENING.has(dc)) { if (s.state === "unavailable" || s.state === "unknown" || doorType(k, id, dc) === "indoor") continue; openingGive++; if (s.state === "on") openUp++; }
    else if (dom === "lock") { if (s.state === "unavailable" || s.state === "unknown") continue; read++; if (s.state !== "locked") unlocked++; }
  }
  if (read) out.push({ id: "read", text: T(h, unlocked ? (unlocked === 1 ? "{n} olåst" : "{n} olåsta") : "Låst", { n: unlocked }), label: T(h, unlocked ? (unlocked === 1 ? "{n} lås olåst" : "{n} lås olåsta") : "Alla lås är låsta", { n: unlocked }), warn: unlocked > 0, goal: unlocked ? "koll" : null });
  if (openingGive) out.push({ id: "isOpen", text: T(h, openUp ? (openUp === 1 ? "{n} öppen" : "{n} öppna") : "Allt stängt", { n: openUp }), label: T(h, openUp ? (openUp === 1 ? "{n} dörr eller fönster öppen" : "{n} dörrar eller fönster öppna") : "Alla dörrar och fönster är stängda", { n: openUp }), warn: openUp > 0, goal: openUp ? "koll" : null });
  const not = new Set((k._data && k._data.surroundings && k._data.surroundings.climate_not) || []);
  const ts = (k._data && k._data.roomGroups || []).filter((g) => !not.has(g.id)).map((g) => g.temp && S[g.temp] && parseFloat(S[g.temp].state)).filter((v) => Number.isFinite(v));
  if (ts.length) {
    const lo = Math.min(...ts), hi = Math.max(...ts), f = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
    const t = T(h, "Inne {a}°", { a: f(lo) + (hi - lo >= 0.1 ? "–" + f(hi) : "") });
    out.push({ id: "climate", text: t, label: t + T(h, ". Klimat per rum"), goal: "climate" });
  }
  return out;
}

export function statusChipsHtml(itemList) {
  itemList = itemList.filter((c) => c.goal && c.id !== "climate" && (c.warn || c.id !== "alarm" || !c.of));
  if (!itemList.length) return "";
  return `<div class="sgstatus" role="group" aria-label="Läget i korthet">${itemList.map((c) => c.goal
    ? `<button type="button" class="sgsc${c.warn ? " varn" : ""}" data-b="status" data-mal="${c.goal}" data-e="${esc(c.ent || "")}" data-key="sc-${c.id}" aria-label="${esc(c.label)}">${esc(c.text)}</button>`
    : `<span class="sgsc tyst">${esc(c.text)}</span>`).join("")}</div>`;
}
