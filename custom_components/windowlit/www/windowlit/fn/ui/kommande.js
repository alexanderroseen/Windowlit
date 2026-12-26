

import { esc } from "../text.js";
import { hidden } from "../entity-names.js";
import { kl } from "./kurva.js";
import { askPrices, priceHours } from "../system/price-list.js";
import { row } from "./ui.js";
import { t as T, zoneOf } from "../lang.js";
import { homeTime, midnight, sameDay } from "../night-hours.js";

const FULL_DAY = 24 * 3600e3, MAX_UPCOMING = 4;
const nameLabel = (h, id) => String((h.states[id] && h.states[id].attributes.friendly_name) || id.split(".")[1].replace(/_/g, " "));

// Times that nobody plans their day by: the backup looks after itself, and the sun has its own rows here.
const OWN_TIME = new Set(["backup", "sun"]);
const minds = (h, id) => { const r = h.entities && h.entities[id]; return OWN_TIME.has((r && r.platform) || (/^sensor\.(backup|sun)_/.exec(id) || [])[1]); };

// Tomorrow's prices are used when they are out.
export function cheapWindowPane(s, now = Date.now(), h = null) {
  const p = [...priceHours(h, s, "today", now), ...priceHours(h, s, "tomorrow", now)].filter((q) => q.to > now && q.t < now + FULL_DAY).sort((a, b) => a.t - b.t);
  if (p.length < 6) return null;
  const section = p.reduce((x, q) => x + q.v, 0) / p.length; let bestOf = null;
  for (let i = 0; i + 3 <= p.length; i++) {
    if (p[i + 2].t - p[i].t !== 2 * 3600e3) continue;
    const v = (p[i].v + p[i + 1].v + p[i + 2].v) / 3; if (!bestOf || v < bestOf.v) bestOf = { t: p[i].t, to: p[i + 2].to, v };
  }
  if (!bestOf || !(section > 0)) return null;
  const under = Math.round((1 - bestOf.v / section) * 100);
  return under >= 10 ? { t: bestOf.t, to: bestOf.to, under } : null;
}

export function daylightChange(lat, now) {
  if (!Number.isFinite(lat)) return 0;
  const rad = Math.PI / 180, length = (t) => {
    const d = new Date(t), n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), decl = -23.44 * rad * Math.cos(((2 * Math.PI) / 365) * (n + 10));
    const c = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
    return (Math.acos(Math.max(-1, Math.min(1, c))) / rad / 15) * 2 * 60;
  };
  return Math.round(length(now) - length(now - 864e5));
}

const TIMED = new Set(["timer", "calendar", "input_datetime", "sensor"]);
export function upcoming(h, priceEnt, now = Date.now(), bus = []) {
  if (!h || !h.states) return [];
  const S = h.states, out = [], within = (t) => Number.isFinite(t) && t > now && t <= now + FULL_DAY;
  const sun = S["sun.sun"] && S["sun.sun"].attributes;
  const min = daylightChange(h.config && h.config.latitude, now), daylight = min && sun && Date.parse(sun.next_setting) < Date.parse(sun.next_rising) ? T(h, min > 0 ? "the day is {n} min longer" : "the day is {n} min shorter", { n: Math.abs(min) }) : "";
  if (sun) for (const [f, t] of [["next_setting", "Sunset"], ["next_rising", "Sunrise"]]) { const x = Date.parse(sun[f]); if (within(x)) out.push({ t: x, icon: f === "next_setting" ? "sunDown" : "sunUp", text: T(h, t), note: f === "next_setting" ? daylight : "", ent: "sun.sun" }); }
  for (const [id, s] of Object.entries(S)) {
    const dom = id.slice(0, id.indexOf(".")), a = s.attributes; if (!TIMED.has(dom) || (dom === "sensor" && a.device_class !== "timestamp") || hidden(h, id)) continue;
    if (dom === "timer" && s.state === "active") { const x = Date.parse(a.finishes_at); if (within(x)) out.push({ t: x, icon: "clock", text: T(h, "{a} done", { a: nameLabel(h, id) }), ent: id }); }
    else if (dom === "calendar" && a.start_time) { const x = homeTime(h, a.start_time); if (within(x)) out.push({ t: x, icon: "calendar", text: a.message || nameLabel(h, id), ent: id, ...(a.all_day === true ? { allDay: true } : {}) }); }
    else if (dom === "input_datetime" && a.has_time) {
      let x;
      if (a.has_date) x = homeTime(h, s.state);
      else { const [hh, mm] = String(s.state).split(":").map(Number); const z = h.config?.time_zone || ""; x = midnight(now, 0, z, hh, mm); if (x <= now) x = midnight(now, 1, z, hh, mm); }
      if (within(x)) out.push({ t: x, icon: "clock", text: nameLabel(h, id), ent: id });
    } else if (dom === "sensor" && a.device_class === "timestamp" && !minds(h, id)) { const x = Date.parse(s.state); if (within(x)) out.push({ t: x, icon: "clock", text: nameLabel(h, id), ent: id }); }
  }
  if (priceEnt) askPrices(h, priceEnt, now);
  const b = priceEnt && S[priceEnt] && cheapWindowPane(S[priceEnt], now, h);
  if (b) out.push({ t: b.t, to: b.to, icon: "lightning", text: T(h, "Cheapest electricity"), note: T(h, "{n}% below average", { n: b.under }), ent: priceEnt });
  const next = (bus || []).find((x) => !x.setting && x.time.getTime() > now && x.time.getTime() <= now + FULL_DAY);
  if (next) out.push({ t: next.time.getTime(), icon: "bus", text: next.line ? T(h, "Bus {l}", { l: next.line }) : T(h, "The bus"), ent: "" });
  return out.sort((x, y) => x.t - y.t).slice(0, MAX_UPCOMING);
}

export function whenText(h, x, now = Date.now()) {
  const day = sameDay(x.t, now, zoneOf(h));
  if (x.allDay && x.t > now) return T(h, "tomorrow");   // a whole day has no clock time, and one that has not begun starts at midnight
  return x.t <= now ? T(h, "Now") + (x.to ? `–${kl(x.to)}` : "") : (day ? "" : T(h, "tomorrow") + " ") + kl(x.t) + (x.to ? `–${kl(x.to)}` : "");
}
export function upcomingHtml(itemList, h) {
  return `<ul class="sgkom">${itemList.map((x) => row({ icon: x.icon, title: x.text, sub: `<span class="lage">${esc(whenText(h, x))}</span>${x.note ? " · " + esc(x.note) : ""}`,
    attr: x.ent ? `data-b="show" data-e="${esc(x.ent)}" data-key="k-${esc(x.ent)}-${x.t}" title="${esc(T(h, "More info"))}"` : "" })).join("")}</ul>`;
}
