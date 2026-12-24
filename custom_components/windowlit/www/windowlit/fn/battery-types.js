// Which battery a device takes, from what the device registry says about it: manufacturer, model and model_id.
// Two models that look alike are never mixed up: a name must be the same all through, and a number we do not know is not guessed from the name.
//   batteryFor(list, device, own)   { type, charge }: type "2 × AAA" or "" when nobody knows, charge: it has a battery one charges
//   loadBatteries()                 fetches battery-types.json, once; nothing is fetched until someone asks
// The list is made by projekt/scripts/batterier/build.mjs, which uses the same key(), idOf(), isCode() and split().

// Spaces and capitals say nothing about the model, but "1 1" is not "11".
export const key = (s) => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[\u2010-\u2015]/g, "-").replace(/\s+/g, (m, i, all) => (/\d/.test(all[i - 1] || "") && /\d/.test(all[i + m.length] || "") ? " " : ""));
/** The same for model_id, where some write the number in a parenthesis of its own. */
export const idOf = (s) => key(s).replace(/^\(([^()]*)\)$/, "$1");
/** A model number: one word with both letters and digits ("RTCGQ11LM"), a long number, or parts put together ("HmIP-SWDO"). Not a version, a measure or a radio band. */
export const isCode = (s, digits = false) => { const x = String(s ?? "").trim(); return !/\s/.test(x) && x.length > 3 && !/^(v|ver|version|rev|gen|mk)?[\d.]+(st|nd|rd|th|[mg]hz|v|mm|cm|m|w)?$/i.test(x) ? /\d/.test(x) && /\p{L}/u.test(x) || !digits && x.length > 4 && /\p{L}[-_.]\p{L}/u.test(x) : /^\d{7,}$/.test(x); };
const COLOUR = /^(white|black|gr[ae]y|silver|anthracite|brown|beige|vit|svart|grå|weiß|schwarz)$/i, APART = /\b(plus|pro|mini|max|lite|ultra|new|old|gen|wired|mains|battery|solar|outdoor|indoor|single|double|triple|left|right|long|short|small|large|xl|v|i+)\b/i;
/** { whole, bare, number }: the name as it stands, the name without an addition that says nothing, and the model number in the parenthesis. */
export function split(model) {
  const s = String(model ?? "").trim(), extra = [...s.matchAll(/\(([^()]*)\)/g)].map((m) => m[1].trim()), out = s.replace(/\([^()]*\)/g, " ").trim(), code = isCode(out);
  const idle = extra.length > 0 && !!out && extra.every((x) => COLOUR.test(x) || (code && !/\d/.test(x) && !APART.test(x))), found = extra.filter((x) => isCode(x, true));
  return { whole: key(s), bare: idle ? key(out) : key(s), code, number: !code && found.length === 1 ? key(found[0]) : "" };
}

const CHARGED = /re-?charge|laddbar|\bakku|li-?(ion|po)|lipo|lifepo|^18650$|^LIR\d/i, FIXED = /irreplaceable|not replaceable|built.?in/i, SILENT = /^(|unknown|unavailable|other|manual|none|no.battery)$/i;
const text = (type, n) => (n > 1 ? `${n} × ` : "") + type;
/** own: what Home Assistant itself says ("2 × AA", "Rechargeable"). It goes before the list. */
export function batteryFor(list, device, own = "") {
  const said = String(own ?? "").trim(), none = { type: "", charge: false };
  if (!SILENT.test(said)) return CHARGED.test(said) ? { type: "", charge: true } : FIXED.test(said) ? none : { type: said, charge: false };
  const D = device || {}, maker = key(D.manufacturer), m = list && maker && list.get(maker); if (!m) return none;
  const hw = key(D.hw_version), look = (k) => (k && (m.get(k) || (hw && m.get(k + "@" + hw)))) || null, name = split(D.model), id = idOf(D.model_id);
  let hit;
  if (id && id !== name.whole) hit = (isCode(id) && look(id)) || look(name.whole + "|" + id) || (name.code ? look(name.whole) || look(name.bare) : null);   // an unknown number under a known name is another model
  else hit = look(name.whole) || (name.number ? look(name.number) : look(name.bare));
  return !hit ? none : hit.type ? { type: text(hit.type, hit.n), charge: false } : { type: "", charge: true };
}

/** The file as it is stored -> Map(manufacturer -> Map(key -> { type, n, source })). A row: [source, type or "" for one that is charged, number of batteries, [keys]]. */
export function readBatteries(file) {
  const out = new Map(); if (!file || file.format !== 1) return out;
  for (const [maker, rows] of Object.entries(file.devices)) { const m = new Map(); for (const [source, type, n, keys] of rows) { const v = { type, n, source }; for (const k of keys) m.set(k, v); } out.set(maker, m); }
  return out;
}
let asked = null;
export function loadBatteries() {
  return (asked ||= fetch(new URL("./battery-types.json" + new URL(import.meta.url).search, import.meta.url)).then((r) => { if (!r.ok) throw new Error("battery types: " + r.status); return r.json(); }).then(readBatteries).catch((e) => { asked = null; throw e; }));
}
