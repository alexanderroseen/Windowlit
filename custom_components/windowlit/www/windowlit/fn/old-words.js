/* Saved data can have the names of before. field-names.js knows them all and is large: it is fetched when an old name is seen.
   Here is only a mark for each, enough to say that a word is not one. Written by produkt/old_words.mjs. */
import { setLanguage } from "./lang.js";

const SALT = 2162, RANGE = 704501, WORDS = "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";
export const number = (w, salt = SALT, range = RANGE) => { let n = salt; for (const c of w) n = Math.imul(n ^ c.charCodeAt(0), 16777619); return ((n ^ n >>> 15) >>> 0) % range; };
export const partsOf = (w) => (w.match(/[A-Z]?[a-z]{3,}/g) || []).map((p) => "-" + p);   // one mark can be for a part that many old names share
const MARKS = new Set(); let sum = 0, q = 0, r = 0, left = -1;   // left: -1 while the large steps are counted, then the bits that remain
for (const c of atob(WORDS)) for (let i = 7; i >= 0; i--) {
  const b = c.charCodeAt(0) >> i & 1; if (left > 0) { r = r * 2 + b; left--; } else if (b) q++; else left = 8;
  if (!left) { MARKS.add(sum += q * 256 + r); q = r = 0; left = -1; }
}
const old = (w) => w.length < 25 && !/[^\wåö]/.test(w) && [w, ...partsOf(w)].some((x) => MARKS.has(number(x)));

// People's own words are never old names.
export const ID_KEY = /^(id|rum|rumId|rum_id|room|roomId|room_id|area_id|areaByName|m)$/, TEXT = /^(nameLabel|name_en|name|text|label|title|description|desc|note|paintCode|filter|manual)$|^(trad|foremal|rum|rumdel):/;
export const idList = (k, x) => /^(rum|rooms?)$/.test(k) && Array.isArray(x) && x.every((s) => typeof s === "string");
/** Can this have an old name? The same way through as translateData. all: a card's settings, where every key counts. */
export function hasOld(v, all, own, things) {
  if (typeof v === "string") return v !== "hall" && old(v);   // a room; only as a name of a field can it be something else
  if (!v || typeof v !== "object") return false;
  if (Array.isArray(v)) return v.some((x) => hasOld(x, all));
  return Object.keys(v).some((k) => {
    const x = v[k], deep = !all && !own && /^(material|furnishings|furnitureName|regions|clickable|snow)$/.test(k);
    if ((!own || things) && old(k) && (all || k !== "hall" || typeof x === "number")) return true;
    return !(typeof x === "string" && (own || TEXT.test(k) || ID_KEY.test(k)) || idList(k, x)) && hasOld(x, all, deep, deep && /^[cs]/.test(k));
  });
}
const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).map((k) => [k, copy(v[k])])) : v);

let F, asked, tries = 0;
const names = () => (asked ||= (tries ? import(new URL("./field-names.js#" + tries, import.meta.url).href) : import("./field-names.js")).then((m) => (F = m), (e) => {
  tries++; console.warn("Windowlit: field-names.js", e);
  return new Promise((ok) => setTimeout(ok, 5e3)).then(() => { asked = 0; return names(); });
}));
/** With the names of now, at once: right when ready() has seen it. */
export const asNow = (v) => (F ? F.translateData(v) : copy(v));
export const ready = async (v) => { if (!F && hasOld(v)) await names(); };
export const asNew = async (v) => { await ready(v); return asNow(v); };
/** For who follows a value: every one, in order. */
export function inOrder(cb) {
  let last;
  return (v) => { if (!last && (F || !hasOld(v))) return cb(asNow(v)); const mine = last = Promise.resolve(last).then(() => asNew(v)).then(cb).catch(console.error).then(() => { if (last === mine) last = 0; }); };
}
/** A card's settings. null when they have old names: again() is called when those are known. */
export function settings(c, again) {
  if (F) return F.adaptConfig(c);
  if (hasOld(c, true)) { names().then(again); return null; }
  if (typeof c?.language === "string") setLanguage(c.language);
  return copy(c);
}
