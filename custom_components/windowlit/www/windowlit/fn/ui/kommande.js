// N13 (REGISTER PRODUKT-I40, I41; förebild bild 41, 44): "Kommande" i Styr – det som händer de närmaste 24 timmarna med klockslag:
// solen, kalendrar, timers, datum/tid-hjälpare, framtida tidsstämplar (t.ex. nästa väckning) och billigaste 3-timmarsfönstret för el (I41).
// Automationers nästa körning finns inte i HA:s tillstånd – det sägs ärligt under listan (I43) i stället för att gissas.
// Laddas av fn/ui/styrpanel.js efter starten (startvikten, KS-1d). Rena funktioner av hass: inget eget HA-anrop.
import { esc } from "../text.js";
import { elprisTimmar, kl } from "./kurva.js";

const DYGN = 24 * 3600e3, MAX_KOMMANDE = 4;
const dold = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };
const namn = (h, id) => String((h.states[id] && h.states[id].attributes.friendly_name) || id.split(".")[1].replace(/_/g, " "));

// billigaste sammanhängande 3 timmar framåt (i dag + i morgon), med hur mycket under snittet de ligger
export function billigFonster(s, nu = Date.now()) {
  const p = [...elprisTimmar(s, "raw_today"), ...elprisTimmar(s, "raw_tomorrow")].filter((q) => q.till > nu && q.t < nu + DYGN).sort((a, b) => a.t - b.t);
  if (p.length < 6) return null;
  const snitt = p.reduce((x, q) => x + q.v, 0) / p.length; let bast = null;
  for (let i = 0; i + 3 <= p.length; i++) {
    if (p[i + 2].t - p[i].t !== 2 * 3600e3) continue;   // bara hela timmar i följd
    const v = (p[i].v + p[i + 1].v + p[i + 2].v) / 3; if (!bast || v < bast.v) bast = { t: p[i].t, till: p[i + 2].till, v };
  }
  if (!bast || !(snitt > 0)) return null;
  const under = Math.round((1 - bast.v / snitt) * 100);
  return under >= 10 ? { t: bast.t, till: bast.till, under } : null;   // under 10 % är inte värt att säga
}

/** Det som händer de närmaste 24 h: [{t, text, ent}], sorterat. prisEnt = elprisets sensor (energi-modulen) om den finns. */
export function kommande(h, prisEnt, nu = Date.now()) {
  if (!h || !h.states) return [];
  const S = h.states, ut = [], inom = (t) => Number.isFinite(t) && t > nu && t <= nu + DYGN;
  const sol = S["sun.sun"] && S["sun.sun"].attributes;
  if (sol) for (const [f, t] of [["next_setting", "Solnedgång"], ["next_rising", "Soluppgång"]]) { const x = Date.parse(sol[f]); if (inom(x)) ut.push({ t: x, text: t, ent: "sun.sun" }); }
  for (const [id, s] of Object.entries(S)) {
    if (dold(h, id)) continue;
    const dom = id.split(".")[0], a = s.attributes;
    if (dom === "timer" && s.state === "active") { const x = Date.parse(a.finishes_at); if (inom(x)) ut.push({ t: x, text: `${namn(h, id)} klar`, ent: id }); }
    else if (dom === "calendar" && a.start_time) { const x = Date.parse(String(a.start_time).replace(" ", "T")); if (inom(x)) ut.push({ t: x, text: a.message || namn(h, id), ent: id }); }
    else if (dom === "input_datetime" && a.has_time) {
      let x;
      if (a.has_date) x = Date.parse(String(s.state).replace(" ", "T"));
      else { const [hh, mm] = String(s.state).split(":").map(Number); const d = new Date(nu); d.setHours(hh, mm, 0, 0); x = d.getTime(); if (x <= nu) x += DYGN; }
      if (inom(x)) ut.push({ t: x, text: namn(h, id), ent: id });
    } else if (dom === "sensor" && a.device_class === "timestamp") { const x = Date.parse(s.state); if (inom(x)) ut.push({ t: x, text: namn(h, id), ent: id }); }
  }
  const b = prisEnt && S[prisEnt] && billigFonster(S[prisEnt], nu);
  if (b) ut.push({ t: b.t, text: `Billigast el till ${kl(b.till)} · ${b.under} % under snittet`, ent: prisEnt });
  return ut.sort((x, y) => x.t - y.t).slice(0, MAX_KOMMANDE);
}

export function kommandeHtml(lista) {
  if (!lista.length) return "";
  const rader = lista.map((x) => `<li><span class="tid">${x.t <= Date.now() ? "Nu" : kl(x.t)}</span><button type="button" class="txt" data-b="visa" data-e="${esc(x.ent || "")}" data-key="k-${esc(x.ent)}-${x.t}">${esc(x.text)}</button></li>`).join("");
  return `<ul class="sgkom">${rader}</ul>`;
}
