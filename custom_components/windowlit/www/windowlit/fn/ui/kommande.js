// N13 (REGISTER PRODUKT-I40, I41; förebild bild 41, 44): "Kommande" i Styr – det som händer de närmaste 24 timmarna med klockslag:
// solen, kalendrar, timers, datum/tid-hjälpare, framtida tidsstämplar (t.ex. nästa väckning) och billigaste 3-timmarsfönstret för el (I41).
// Automationers nästa körning finns inte i HA:s tillstånd – det sägs ärligt under listan (I43) i stället för att gissas.
// Laddas av fn/ui/styrpanel.js efter starten (startvikten, KS-1d). Rena funktioner av hass: inget eget HA-anrop.
import { esc } from "../text.js";
import { powerPriceHours, kl } from "./kurva.js";

const FULL_DAY = 24 * 3600e3, MAX_UPCOMING = 4;
const hidden = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };
const nameLabel = (h, id) => String((h.states[id] && h.states[id].attributes.friendly_name) || id.split(".")[1].replace(/_/g, " "));

// billigaste sammanhängande 3 timmar framåt (i dag + i morgon), med hur mycket under snittet de ligger
export function cheapWindowPane(s, now = Date.now()) {
  const p = [...powerPriceHours(s, "raw_today"), ...powerPriceHours(s, "raw_tomorrow")].filter((q) => q.to > now && q.t < now + FULL_DAY).sort((a, b) => a.t - b.t);
  if (p.length < 6) return null;
  const section = p.reduce((x, q) => x + q.v, 0) / p.length; let bestOf = null;
  for (let i = 0; i + 3 <= p.length; i++) {
    if (p[i + 2].t - p[i].t !== 2 * 3600e3) continue;   // bara hela timmar i följd
    const v = (p[i].v + p[i + 1].v + p[i + 2].v) / 3; if (!bestOf || v < bestOf.v) bestOf = { t: p[i].t, to: p[i + 2].to, v };
  }
  if (!bestOf || !(section > 0)) return null;
  const under = Math.round((1 - bestOf.v / section) * 100);
  return under >= 10 ? { t: bestOf.t, to: bestOf.to, under } : null;   // under 10 % är inte värt att säga
}

/** Det som händer de närmaste 24 h: [{t, text, ent}], sorterat. prisEnt = elprisets sensor (energi-modulen) om den finns. */
// SL-39: hur många minuter längre (+) eller kortare (−) dagen är än i går, för hemmets breddgrad
export function daylightChange(lat, now) {
  if (!Number.isFinite(lat)) return 0;
  const rad = Math.PI / 180, length = (t) => {
    const d = new Date(t), n = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5), decl = -23.44 * rad * Math.cos(((2 * Math.PI) / 365) * (n + 10));
    const c = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
    return (Math.acos(Math.max(-1, Math.min(1, c))) / rad / 15) * 2 * 60;
  };
  return Math.round(length(now) - length(now - 864e5));
}

export function upcoming(h, priceEnt, now = Date.now(), bus = []) {
  if (!h || !h.states) return [];
  const S = h.states, out = [], within = (t) => Number.isFinite(t) && t > now && t <= now + FULL_DAY;
  const sun = S["sun.sun"] && S["sun.sun"].attributes;
  const min = daylightChange(h.config && h.config.latitude, now), daylight = min && sun && Date.parse(sun.next_setting) < Date.parse(sun.next_rising) ? ` · dagen ${Math.abs(min)} min ${min > 0 ? "längre" : "kortare"}` : "";
  if (sun) for (const [f, t] of [["next_setting", "Solnedgång"], ["next_rising", "Soluppgång"]]) { const x = Date.parse(sun[f]); if (within(x)) out.push({ t: x, text: t + (f === "next_setting" ? daylight : ""), ent: "sun.sun" }); }
  for (const [id, s] of Object.entries(S)) {
    if (hidden(h, id)) continue;
    const dom = id.split(".")[0], a = s.attributes;
    if (dom === "timer" && s.state === "active") { const x = Date.parse(a.finishes_at); if (within(x)) out.push({ t: x, text: `${nameLabel(h, id)} klar`, ent: id }); }
    else if (dom === "calendar" && a.start_time) { const x = Date.parse(String(a.start_time).replace(" ", "T")); if (within(x)) out.push({ t: x, text: a.message || nameLabel(h, id), ent: id }); }
    else if (dom === "input_datetime" && a.has_time) {
      let x;
      if (a.has_date) x = Date.parse(String(s.state).replace(" ", "T"));
      else { const [hh, mm] = String(s.state).split(":").map(Number); const d = new Date(now); d.setHours(hh, mm, 0, 0); x = d.getTime(); if (x <= now) x += FULL_DAY; }
      if (within(x)) out.push({ t: x, text: nameLabel(h, id), ent: id });
    } else if (dom === "sensor" && a.device_class === "timestamp") { const x = Date.parse(s.state); if (within(x)) out.push({ t: x, text: nameLabel(h, id), ent: id }); }
  }
  const b = priceEnt && S[priceEnt] && cheapWindowPane(S[priceEnt], now);
  if (b) out.push({ t: b.t, text: `Billigast el till ${kl(b.to)} · ${b.under} % under snittet`, ent: priceEnt });
  // N13-9: nästa buss ur bussfunktionen (bara en, listan ska inte bli en tidtabell)
  const next = (bus || []).find((x) => !x.setting && x.time.getTime() > now && x.time.getTime() <= now + FULL_DAY);
  if (next) out.push({ t: next.time.getTime(), text: next.line ? `Buss ${next.line}` : "Bussen", ent: "" });
  return out.sort((x, y) => x.t - y.t).slice(0, MAX_UPCOMING);
}

export function upcomingHtml(itemList) {
  if (!itemList.length) return "";
  const rows = itemList.map((x) => `<li><span class="tid">${x.t <= Date.now() ? "Nu" : kl(x.t)}</span><button type="button" class="txt" data-b="show" data-e="${esc(x.ent || "")}" data-key="k-${esc(x.ent)}-${x.t}">${esc(x.text)}</button></li>`).join("");
  return `<ul class="sgkom">${rows}</ul>`;
}
