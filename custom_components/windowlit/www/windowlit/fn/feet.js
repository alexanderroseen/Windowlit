// Feet and inches on the screen, in a home that measures in miles. The drawing, the files and all the code go on in metres and centimetres.
// One pair of eyes on the card turns what is written: a text that says metres says feet, and a field for metres shows and takes feet. Whoever reads field.value still gets metres, or
// centimetres where the field is in centimetres. The card fetches this file only in such a home, so nothing changes anywhere else.
import { say } from "./lang.js";   // in English a meter is what measures the power: only metres are lengths there

const INCH = 0.0254, FOOT = 0.3048, METRE = say("feet") === "feet" ? "metres?" : "metres?|meters?", NUMBER = "[−-]?\\d+(?:[.,]\\d+)?";
const toNumber = (s) => Number(String(s).replace(",", ".").replace("−", "-")), sign = () => globalThis.sgD || ".";
const point = (s) => String(s).replace(".", sign());
const half = (inches) => { const n = Math.round(inches * 2) / 2, whole = Math.floor(n); return `${whole || n === whole ? whole : ""}${n > whole ? "½" : ""}″`; };

// ---------- to show ----------
/** 12′ 6″, to half an inch. Under a foot only inches, and from 100 feet only feet. */
export function feet(m) {
  const n = Math.round(Math.abs(m) / INCH * 2) / 2, minus = m < 0 && n ? "−" : ""; if (n >= 1200) return `${minus}${Math.round(n / 12)}′`;
  const f = Math.floor(n / 12), rest = n - f * 12; return minus + (!f ? half(rest) : rest ? `${f}′ ${half(rest)}` : `${f}′`);
}
/** Centimetres as inches: 23½″. */
export const inches = (cm) => { const n = Math.abs(cm) / 2.54; return (cm < 0 && Math.round(n * 2) ? "−" : "") + half(n); };
const square = (m2) => { const n = m2 / (FOOT * FOOT); return `${point(Math.abs(n) < 10 ? Math.round(n * 10) / 10 : Math.round(n))} ft²`; };

// "2.4 m", "3 × 4 m", "between 2 and 5 metres", "0.5–3 m", "12 m²". Not 5 min, 3 m/s, 4 km or 2 mm.
const SOME = new RegExp(`(?<![\\d.,′″½])(${NUMBER})((?:\\s?(?:[–×x]|\\p{L}{1,5})\\s?${NUMBER})*)(\\s?)(m²|cm|m|${METRE})(?![\\p{L}\\d²³/′″])`, "giu"), EACH = new RegExp(NUMBER, "g");
const AFTER = new RegExp(`\\b(${METRE})\\b([^\\d.]*)(${NUMBER})?(?:(–)(${NUMBER}))?`, "giu");
const PLACE = /([−-]?\d+[.,]\d+); ([−-]?\d+[.,]\d+)(?![\d;])/g;   // a place on the drawing: 3.05; 6.10
/** A text for people, with its lengths and areas in feet and inches. */
export function inFeetWords(text) {
  const s = String(text).replace(PLACE, (_, x, y) => `${feet(toNumber(x))}; ${feet(toNumber(y))}`); if (!/\d\s?(?:m|cm|m²)(?![\p{L}\d])|metre|meter|\((?:m|cm|m²)\)/iu.test(s)) return s;
  const out = s.replace(SOME, (all, first, more, _, unit) => { const to = unit === "m²" ? square : unit === "cm" ? inches : feet; if (/^(m|cm)$/i.test(unit) && unit !== unit.toLowerCase()) return all; return (first + more).replace(EACH, (n) => to(toNumber(n))); });
  return out.replace(/\(m\)/g, "(ft)").replace(/\(cm\)/g, "(in)").replace(/\(m²\)/g, "(ft²)")
    .replace(AFTER, (_, word, between, a, dash, b) => say("feet") + between + (a ? feet(toNumber(a)) : "") + (b ? dash + feet(toNumber(b)) : ""));
}

// ---------- to read ----------
const PART = { "½": 0.5, "¼": 0.25, "¾": 0.75 };
const amount = (s) => { let n = 0; for (const x of s.trim().split(/\s+/)) { const f = /^(\d+)\/(\d+)$/.exec(x), v = PART[x] ?? (f ? f[1] / f[2] : /^\d*[.,]?\d+$|^\d+[.,]$/.test(x) ? toNumber(x) : NaN); n += v; } return n; };
/** What somebody wrote, in metres, or NaN. 12′ 6½″, 12' 6", 12 ft 6 in, 12-6, 6 1/2 in, and also 3.8 m and 80 cm. A number alone is feet, or inches in a field for inches. */
export function readFeet(text, bare = "ft") {
  let s = String(text ?? "").trim().toLowerCase().replace(/[’‘`´]/g, "'").replace(/′/g, "'").replace(/''|[″”“]/g, '"').replace(/([½¼¾])/g, " $1").replace(/\s+/g, " "); if (!s) return NaN;
  const minus = /^[−-]/.test(s) ? -1 : 1; s = s.replace(/^[−-]\s*/, "");
  const metric = /^([\d.,]+) ?(m|cm|mm)$/.exec(s); if (metric) return minus * toNumber(metric[1]) * { m: 1, cm: 0.01, mm: 0.001 }[metric[2]];
  const both = /^([\d.,]+) ?(?:'|ft\.?|feet|foot|-)[ -]?(?:([\d.,/ ½¼¾]+?) ?(?:"|in\.?|inch|inches)?)?$/.exec(s); if (both) { if (/-$/.test(s)) return NaN; return minus * (amount(both[1]) * FOOT + (both[2] ? amount(both[2]) * INCH : 0)); }
  const one = /^([\d.,/ ½¼¾]+?) ?("|in\.?|inch|inches)?$/.exec(s); return one ? minus * amount(one[1]) * (one[2] || bare === "in" ? INCH : FOOT) : NaN;
}

// ---------- the fields ----------
const SEEN = new WeakMap(), tidy = (v) => String(Math.round(v * 1e4) / 1e4);
/** What a field is for, from its label: "m", "cm", "points" (x; y on every line), or "". data-unit on the field goes first. */
export function unitOf(label, own) { const s = String(label || ""); return own || (/x; y/.test(s) ? "points" : /\((?:cm|in)\)/.test(s) ? "cm" : /\((?:m|ft)\)/.test(s) || new RegExp(`\\b(?:${METRE}|feet)\\b`, "i").test(s) || s.includes(say("feet")) ? "m" : ""); }
const shown = (unit, raw) => {
  const one = (s, to) => { const n = toNumber(s); return s.trim() && Number.isFinite(n) ? to(n) : s; };
  return unit === "points" ? raw.split("\n").map((r) => r.split(";").map((s) => one(s.trim(), feet)).join("; ")).join("\n") : one(raw, unit === "cm" ? inches : feet);
};
const read = (unit, text) => { if (!text.trim()) return text; const m = readFeet(text, unit === "cm" ? "in" : "ft"); return Number.isFinite(m) ? tidy(unit === "cm" ? m * 100 : m) : text.trim() + "?"; };   // what cannot be read is no number for the one who asks either
/** What was there comes back untouched: only what somebody has changed is read again. */
function back(unit, was, text) {
  if (text === was.text) return was.raw; if (unit !== "points") return read(unit, text);
  const cells = (s) => s.split("\n").map((r) => r.split(";").map((x) => x.trim())), old = cells(was.text), raw = cells(was.raw), known = new Map(old.flatMap((r, i) => r.map((x, k) => [x, raw[i]?.[k]])));
  return cells(text).map((r, i) => r.map((x, k) => (old[i]?.[k] === x ? raw[i][k] : known.get(x) ?? read("m", x))).join("; ")).join("\n");
}
function field(el) {
  if (SEEN.has(el) || !/^(?:text|number|textarea)$/.test(el.type)) return;
  const label = el.closest?.("label") || el.labels?.[0], unit = unitOf(label ? label.textContent : el.getAttribute("aria-label"), el.dataset?.unit); if (!unit) return;
  let proto = Object.getPrototypeOf(el), own; while (proto && !(own = Object.getOwnPropertyDescriptor(proto, "value"))) proto = Object.getPrototypeOf(proto); if (!own) return;
  const was = { raw: "", text: "" }; SEEN.set(el, was);
  const put = (v) => { was.raw = String(v ?? ""); own.set.call(el, shown(unit, was.raw)); was.text = own.get.call(el); }, first = el.dataset.exact || own.get.call(el);
  if (el.type === "number") { el.type = "text"; el.style.width = "7.5em"; } if (unit !== "points") el.inputMode = "text";   // the marks for feet and inches are not on a keyboard for numbers
  if (el.placeholder && (unit === "points" || Number.isFinite(toNumber(el.placeholder)))) el.placeholder = shown(unit, el.placeholder);
  Object.defineProperty(el, "value", { configurable: true, get: () => back(unit, was, own.get.call(el)), set: put }); put(first);
}

// ---------- the page ----------
const ATTRS = ["aria-label", "aria-valuetext", "title"];
const words = (n) => { const s = n.nodeValue, x = inFeetWords(s); if (x !== s) n.nodeValue = x; };
const attr = (n, a) => { const s = n.getAttribute?.(a); if (s) { const x = inFeetWords(s); if (x !== s) n.setAttribute(a, x); } };
function canvas(c) {   // the drawing writes its lengths on a canvas
  if (SEEN.has(c)) return; SEEN.set(c, true); const get = c.getContext;
  c.getContext = function (kind, ...rest) {
    const x = get.call(c, kind, ...rest); if (kind !== "2d" || !x || SEEN.has(x)) return x; SEEN.set(x, true);
    for (const f of ["fillText", "strokeText", "measureText"]) { const old = x[f]; x[f] = (s, ...more) => old.call(x, inFeetWords(s), ...more); } return x;
  };
}
function fields(n) { if (/^(?:INPUT|TEXTAREA)$/.test(n.tagName)) field(n); else if (n.tagName === "CANVAS") canvas(n); else n.querySelectorAll?.("input,textarea,canvas").forEach((x) => (x.tagName === "CANVAS" ? canvas(x) : field(x))); }
function texts(n) {
  if (n.nodeType === 3) return words(n); if (n.nodeType !== 1 && n.nodeType !== 11 || /^(?:SCRIPT|STYLE|TEXTAREA)$/.test(n.tagName)) return;
  if (n.nodeType === 1) for (const a of ATTRS) attr(n, a); for (const c of n.childNodes) texts(c);
}
/** The fields first: the label says what a field is in. */
export const turn = (n) => { if (n.nodeType !== 3) fields(n); texts(n); };
/** Keep everything under root in feet and inches. */
export function watch(root) {
  if (!root || SEEN.has(root)) return; SEEN.set(root, true);
  const eyes = new MutationObserver((ms) => { for (const m of ms) if (m.type === "characterData") { if (!/^(?:SCRIPT|STYLE|TEXTAREA)$/.test(m.target.parentNode?.tagName)) words(m.target); } else if (m.type === "attributes") attr(m.target, m.attributeName); else for (const n of m.addedNodes) if (n.isConnected && !(n.nodeType === 3 && /^(?:SCRIPT|STYLE|TEXTAREA)$/.test(m.target.tagName))) turn(n); });
  eyes.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); turn(root);
}
