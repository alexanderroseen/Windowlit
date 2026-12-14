// N13 (REGISTER PRODUKT-I36, I40, I41; förebild bild 41, 44): två delar överst i Styr, bara med designflaggan.
// - statusChips: korta tryckbara meningar (Larm av · 2 tända · 5 öppna · 1 olåst · Inne 20–22°) som öppnar rätt ställe.
//   Bara det huset har givare för; texten bär betydelsen, färgen (varning) förstärker bara.
// - kommande: det som händer de närmaste 24 timmarna med klockslag – solen, kalendrar, timers, datum/tid-hjälpare,
//   framtida tidsstämplar (t.ex. nästa väckning) och billigaste 3-timmarsfönstret för el (I41). Automationers nästa körning
//   finns inte i HA:s tillstånd – det sägs ärligt under listan (I43) i stället för att gissas.
// Kommande ligger i fn/ui/kommande.js (laddas efter starten, startvikten KS-1d). Rena funktioner av hass + kortets data: inget eget HA-anrop.
import { esc } from "../text.js";
import { t as T } from "../sprak.js";   // HX-3b
import { OPPNING, dorrTyp } from "../dorrtyp.js";   // AX-1: innerdörrar räknas inte

const dold = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };

/** Statuschipsen: [{id, text, etikett, varn, mal}] – mal = vad ett tryck gör (larm/lyser/koll/klimat). */
export function statusLage(k, h, tanda) {
  if (!h || !h.states) return [];
  const S = h.states, ut = [];
  const larm = Object.keys(S).find((id) => id.startsWith("alarm_control_panel.") && !dold(h, id));
  if (larm) {
    const s = S[larm].state, t = s === "disarmed" ? "Larm av" : s === "triggered" ? "Larmet går" : s.startsWith("armed") ? "Larmat" : s === "pending" || s === "arming" ? "Larmar strax" : null;
    if (t) ut.push({ id: "larm", text: T(h, t), etikett: T(h, t), av: s === "disarmed", varn: s === "triggered", mal: "larm", ent: larm });
  }
  ut.push({ id: "lyser", text: T(h, tanda ? (tanda === 1 ? "{n} tänd" : "{n} tända") : "Allt släckt", { n: tanda }), etikett: T(h, tanda ? (tanda === 1 ? "{n} lampa tänd" : "{n} lampor tända") : "Alla lampor är släckta", { n: tanda }), mal: tanda ? "lyser" : null });
  let oppna = 0, oppGiv = 0, olast = 0, las = 0;
  for (const [id, s] of Object.entries(S)) {
    if (dold(h, id)) continue;
    const dom = id.split(".")[0], dc = s.attributes.device_class;
    if (dom === "binary_sensor" && OPPNING.has(dc)) { if (s.state === "unavailable" || s.state === "unknown" || dorrTyp(k, id, dc) === "inne") continue; oppGiv++; if (s.state === "on") oppna++; }
    else if (dom === "lock") { if (s.state === "unavailable" || s.state === "unknown") continue; las++; if (s.state !== "locked") olast++; }
  }
  if (las) ut.push({ id: "las", text: T(h, olast ? (olast === 1 ? "{n} olåst" : "{n} olåsta") : "Låst", { n: olast }), etikett: T(h, olast ? (olast === 1 ? "{n} lås olåst" : "{n} lås olåsta") : "Alla lås är låsta", { n: olast }), varn: olast > 0, mal: olast ? "koll" : null });
  if (oppGiv) ut.push({ id: "oppet", text: T(h, oppna ? (oppna === 1 ? "{n} öppen" : "{n} öppna") : "Allt stängt", { n: oppna }), etikett: T(h, oppna ? (oppna === 1 ? "{n} dörr eller fönster öppen" : "{n} dörrar eller fönster öppna") : "Alla dörrar och fönster är stängda", { n: oppna }), varn: oppna > 0, mal: oppna ? "koll" : null });
  const ej = new Set((k._data && k._data.omgivning && k._data.omgivning.klimat_ej) || []);   // bastu/garage räknas inte in i Inne (som fn/klimat.js)
  const ts = (k._data && k._data.rumgrupper || []).filter((g) => !ej.has(g.id)).map((g) => g.temp && S[g.temp] && parseFloat(S[g.temp].state)).filter((v) => Number.isFinite(v));
  if (ts.length) {
    const lo = Math.min(...ts), hi = Math.max(...ts), f = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
    const t = T(h, "Inne {a}°", { a: f(lo) + (hi - lo >= 0.1 ? "–" + f(hi) : "") });
    ut.push({ id: "klimat", text: t, etikett: t + T(h, ". Klimat per rum"), mal: "klimat" });
  }
  return ut;
}

export function statusChipsHtml(lista) {
  lista = lista.filter((c) => c.mal && c.id !== "klimat" && (c.varn || c.id !== "larm" || !c.av));   // UX-G6: bara avvikelser som knappar; "Larm av", allt-bra och temperaturen hör till rubriken
  if (!lista.length) return "";
  return `<div class="sgstatus" role="group" aria-label="Läget i korthet">${lista.map((c) => c.mal
    ? `<button type="button" class="sgsc${c.varn ? " varn" : ""}" data-b="status" data-mal="${c.mal}" data-e="${esc(c.ent || "")}" data-key="sc-${c.id}" aria-label="${esc(c.etikett)}">${esc(c.text)}</button>`
    : `<span class="sgsc tyst">${esc(c.text)}</span>`).join("")}</div>`;
}
