/* What people call their furniture in a language that the catalogue itself does not have. One small file for each language, words/<code>.json, is fetched when the catalogue
   is opened: { "sofa": "divano, sofà" }, the English word first. What is written is read there and then asked for in English, so a word finds as much as the English one does.
   The language is that of Home Assistant, also when Windowlit has no texts in it. The catalogue knows Swedish and English by itself, and nothing is fetched for them. */
import { makeFinder, plainWord, stems } from "./catalogue-search.js";
import { wanted } from "./lang.js";

export const WORD_FILES = ["cs", "da", "de", "el", "es", "fi", "fr", "hu", "it", "nb", "nl", "pl", "pt", "ro", "ru", "sk", "tr", "uk"];
const SAME = { nn: "nb", no: "nb", gsw: "de" }, SURE = 90, WHOLE = 96, KEYS = 8, asked = new Map(), readers = new WeakMap();
let now = [];
/** The words in use. It is the same list until the language changes. */
export const wordsNow = () => now;
/** The files for this home: the language of Home Assistant first, then the one that is chosen for Windowlit. */
export const wordCodes = (h) => [...new Set([(h && ((h.locale && h.locale.language) || h.language)) || "", wanted(null)].map((s) => String(s).toLowerCase().split(/[-_]/)[0]).map((c) => SAME[c] || c))].filter((c) => WORD_FILES.includes(c));
const get = (c) => { if (!asked.has(c)) asked.set(c, fetch(new URL(`./words/${c}.json`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).then((d) => (d && d.words ? d : null)).catch(() => null).then((d) => { if (!d) asked.delete(c); return d; })); return asked.get(c); };   // asked for again the next time, if it did not come
let turn = 0;
/** Fetches the words for this home. Resolves to true when other words are in use than before. It never fails: without them the search is as it was. */
export async function loadWords(h) {
  const mine = ++turn, list = (await Promise.all(wordCodes(h).map(get))).filter(Boolean); if (mine !== turn || (list.length === now.length && list.every((d, i) => d === now[i]))) return false;
  now = list; return true;
}

/** text => { keys: English words, best, sure }, or { all: every word on its own in English } when they are not in the list together. */
function reader(d) {
  let read = readers.get(d); if (read) return read;
  const split = (s) => String(s || "").split(" ").filter(Boolean), ends = split(d.ends).map((e) => e.split(">").map(plainWord)), small = new Set(split(d.small).map(plainWord)), looks = new Set(split(d.looks).flatMap((w) => stems(plainWord(w), ends)));
  const rows = Object.fromEntries(Object.entries(d.words).map(([en, l]) => { const [nameLabel, ...search] = l.split(", "); return [en, { nameLabel, search, shelf: "words" }]; })), find = makeFinder(rows, {}, undefined, { ends, first: !!d.first });
  const without = (list, f) => { const l = list.filter((w) => !f(plainWord(w))); return l.length ? l : list; };
  let last = null, answer = null;
  readers.set(d, read = (text) => {
    if (text === last) return answer; last = text;
    const all = String(text).normalize("NFC").split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8), said = without(all, (w) => small.has(w)), bare = without(said, (w) => /^\d/.test(w) || stems(w, ends).some((s) => looks.has(s)));   // the size, the colour and where it stands can be left out
    const ways = [...new Set([all.join(" "), said.join(" "), bare.join(" "), bare.join(" ").replace(/([ao])e/gi, "$1").replace(/ue/gi, "u").replace(/aa/gi, "a")])];   // Kuehlschrank and laenestol: written without the letters of the language
    let near = null, found = null; for (const way of ways) {
      const r = find.rank(way), it = { keys: r.hits.slice(0, KEYS), best: r.best, sure: !r.near }; if (!r.hits.length) continue; if (it.sure && it.best >= SURE) return answer = it;
      if (it.sure) { if (!found || it.best > found.best) found = it; } else if (!near || it.best > near.best) near = it;
    }
    if (found) return answer = found;
    for (let n = Math.min(5, all.length - 1); n > 1; n--) for (let i = 0; i + n <= all.length; i++) { const r = find.rank(all.slice(i, i + n).join(" ")); if (!r.near && r.best >= WHOLE) return answer = { keys: r.hits.slice(0, KEYS), best: r.best, sure: true }; }   // chaise haute bébé: the longest part that is the name of something
    const each = bare.length > 1 ? bare.map((w) => find.rank(w)) : [];   // a table for the kitchen: both words are known, but not together
    if (each.length && each.every((r) => r.best >= SURE)) { const l = each.map((r) => r.hits[0]); near = { ...(near || { keys: [], best: 0, sure: false }), all: (d.first ? l.reverse() : l).join(" ") }; }
    const outer = [each[0], each[each.length - 1]], head = (d.first ? [each[0]] : said.length < all.length ? outer : [outer[1]]).find((r) => r && r.best >= WHOLE); if (head) near = { ...near, keys: head.hits.slice(0, KEYS), best: SURE - 1, sure: true };   // a parasol for the garden, a low table: the word for the thing itself is known
    return answer = near;
  });
  return read;
}

/** The same finder, and the words of the home before what is only a guess in English. A finder without such words is given back as it is. */
export function withWords(find, list = now) {
  if (!list.length) return find;
  const known = new Map(), join = (a, b) => [...new Set([...a, ...b])];
  const of = (k) => { let l = known.get(k); if (!l) { const r = find.rank(k); known.set(k, l = r.near ? [] : r.hits); } return l; }, ids = (keys) => join(keys.flatMap(of), []);
  const own = (text) => {
    let guess = null;
    for (const d of list) {
      const r = reader(d)(text); if (!r) continue;
      if (r.all) { const both = find.rank(r.all); if (!both.near && both.hits.length) return { hits: both.hits, best: SURE, sure: true }; }
      const hits = ids(r.keys); if (!hits.length) continue; if (r.sure) return { hits, best: r.best, sure: true }; if (!guess || r.best > guess.best) guess = { hits, best: r.best, sure: false };
    }
    return guess;
  };
  const rank = (text) => {
    const usual = find.rank(text), mine = own(text), said = !usual.near && usual.hits.length > 0; if (!mine) return usual;
    if (!mine.sure) return said || mine.best < 50 ? usual : { hits: join(mine.hits, usual.hits).slice(0, 12), near: true, best: mine.best };
    const exact = mine.best >= SURE, too = said && usual.best >= Math.min(SURE, mine.best);   // English in a home that speaks something else is still English
    return { hits: !too ? mine.hits : mine.best >= usual.best - 3 ? join(mine.hits, usual.hits) : join(usual.hits, mine.hits), near: false, best: Math.max(mine.best, usual.best), ...(exact ? { own: true } : {}) };
  };
  return Object.assign((text) => { const { hits, near, own: is } = rank(text); return is ? { hits, near, own: is } : { hits, near }; }, { rank });
}
