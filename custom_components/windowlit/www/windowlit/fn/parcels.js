// The parcels on their way, one by one: who sent it, where it is and when it comes. A count says none of that.
//   parcelsOf(h, id)      the parcels the integrations tell about, each once, the first to arrive first
//   parcelText(h, p, now) what is said about one of them, in lines
//   openParcels(card, id) shows them. False when nothing is known but the number, and then Home Assistant's own dialog says it.
import { t, dateText, hhmm, byName, zoneOf } from "./lang.js";
import { daysFrom } from "./night-hours.js";

const STATUS = { registered: "Announced by the sender", in_transit: "On its way", out_for_delivery: "Out for delivery", ready_for_pickup: "Ready to collect", available_for_pickup: "Ready to collect", delayed: "Delayed", returned: "On its way back" };
const at = (s) => { const n = Date.parse(s || ""); return Number.isFinite(n) ? n : null; };

/** The chosen sensor first. One that only counts has no list of its own: then every sensor that has one. What the home sends itself has no sender, and does not arrive. */
export function parcelsOf(h, id) {
  const list = (s) => (s && Array.isArray(s.attributes?.parcels) ? s.attributes.parcels : []), S = (h && h.states) || {}, own = list(S[id]), seen = new Map();
  const all = own.length ? own : Object.keys(S).filter((e) => e.startsWith("sensor.")).sort().flatMap((e) => list(S[e]));
  for (const p of all) {
    if (!p || typeof p !== "object" || p.delivered || (!p.sender && p.receiver)) continue;
    const k = p.barcode || [p.carrier, p.sender, p.planned_from].join("|"), was = seen.get(k); if (!was || (!was.pickup_point && p.pickup_point)) seen.set(k, p);
  }
  return [...seen.values()].sort((a, b) => (at(a.planned_from) ?? Infinity) - (at(b.planned_from) ?? Infinity) || byName(String(a.sender || ""), String(b.sender || "")));
}
export const senderOf = (h, p) => String(p.sender || p.carrier || t(h, "Parcel")).trim().slice(0, 60);

function when(h, p, now) {
  const a = at(p.planned_from), b = at(p.planned_to), day = a ?? b; if (day == null) return "";
  const n = daysFrom(now, day, zoneOf(h)); if (n < 0) return "";
  const d = n === 0 ? t(h, "Today") : n === 1 ? t(h, "Tomorrow") : dateText(h, day, { weekday: "long", day: "numeric", month: "long" }), date = d.charAt(0).toUpperCase() + d.slice(1);
  return a != null && b != null && b > a && !daysFrom(a, b, zoneOf(h)) ? `${date} ${hhmm(h, a)}–${hhmm(h, b)}` : date;
}
export function parcelText(h, p, now = Date.now()) {
  const said = STATUS[p.status] ? t(h, STATUS[p.status]) : String(p.raw_status || "").trim();
  return [senderOf(h, p), [said, p.sender && p.carrier].filter(Boolean).join(" · "), when(h, p, now), p.pickup_point ? t(h, "Collect at {a}", { a: String(p.pickup_point).trim() }) : ""].filter(Boolean);
}

export async function openParcels(card, id, ask) {
  const h = card.hass, l = parcelsOf(h, id); if (!l.length) return false;
  const link = (p) => (/^https:\/\//.test(p.url || "") ? p.url : ""), show = l.slice(0, 8), more = l.length - show.length;
  const text = show.map((p) => parcelText(h, p).join("\n")).concat(more ? [t(h, "{n} more", { n: more })] : []).join("\n\n");
  const to = await (ask || (await import("./style.js")).ask)(card, { title: t(h, "Parcels on their way"), text, choice: [...show.filter(link).map((p) => ({ id: link(p), text: t(h, "Track {a}", { a: senderOf(h, p) }) })), { id: "", text: t(h, "Close") }] });
  if (to) window.open(to, "_blank", "noopener"); return true;
}
