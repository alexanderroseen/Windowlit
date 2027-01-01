// Values in one unit, whatever the integration reports. A sensor without a number is null, never 0.
import { number } from "../ui/kurva.js";
import { okS } from "./contract.js";
export * from "../home-units.js";   // temperature, wind and season
export const num = (s) => { if (!okS(s)) return null; const v = Number(s.state); return Number.isFinite(v) ? v : null; };
const unit = (s) => String((s.attributes && s.attributes.unit_of_measurement) || "").trim();
const W = { mW: 1e-3, W: 1, kW: 1e3, MW: 1e6, GW: 1e9 };
/** Watts, or null when the sensor does not measure power. */
export function watt(s) { const v = num(s); if (v == null) return null; const u = unit(s) || "W"; return Object.hasOwn(W, u) ? v * W[u] : null; }
export const isPower = (s) => !!s && Object.hasOwn(W, unit(s));
export const unitOf = unit;
export const powerText = (w) => { const a = Math.abs(w), t = a >= 1000 ? `${number(a / 1000, a >= 10000 ? 0 : 1)} kW` : `${Math.round(a)} W`; return (w < 0 ? "−" : "") + t; };
export const name = (h, id) => { const s = h.states[id]; return (s && s.attributes && s.attributes.friendly_name) || id; };
// Letters that are no other letter with an accent, as Home Assistant writes them in an id. Korean and Japanese letters are put together again.
const ONE = { ł: "l", ø: "o", æ: "ae", œ: "oe", ß: "ss", đ: "d", ð: "d", þ: "th", ı: "i" };
export const letters = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase().replace(/[łøæœßđðþı]/g, (c) => ONE[c]);
/** Words without case, accents or separators, to look for "heat pump" in whatever the sensor is called. */
export const plain = (...a) => letters(a.filter(Boolean).join(" | ")).replace(/[^\p{L}\p{N}|]+/gu, " ").trim();
