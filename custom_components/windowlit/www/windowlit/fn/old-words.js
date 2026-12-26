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
export const ID_KEY = /^(id|rum|rumId|rum_id|room|roomId|room_id|area_id|m)$/, TEXT = /^(nameLabel|name_en|text|label|title|description|desc|note)$/;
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
