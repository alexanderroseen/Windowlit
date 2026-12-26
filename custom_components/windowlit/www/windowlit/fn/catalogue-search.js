/* Finds things in the furniture catalogue. It takes the words people write in Swedish and English: other endings, words written together or apart,
   letters without their dots, and one wrong letter. The best answer is first. When nothing has the word, the closest things come instead and near is true.
   Other languages have their words in files of their own (catalogue-words.js), which are searched with the same code. */

import { LAMP_WORDS, WORDLIKE, maker, oneOff, plain } from "./makers.js";
export { maker, oneOff };
const wordsOf = (s) => String(s).normalize("NFC").toLowerCase().replace(/ß/g, "ss").replace(/ł/g, "l").replace(/œ/g, "oe").split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const joined = (s) => wordsOf(s).join("");
/** One word without its dots and strokes. */
export const plainWord = (s) => plain(joined(s));
/* Small words that say nothing about the thing, in both languages. */
const SMALL = new Set("a an the for with and of in on to my en ett den det och med till av som min".split(" "));
const ENDINGS = "arnas ornas ernas arna orna erna ens ets ars ors ers en et an ar or er na es n t r s a e".split(" ");
/* Colours, sizes and materials: they can be chosen afterwards, so a thing that does not say them is not a worse answer. */
const CHOSEN = new Set("white black grey gray brown red green blue yellow beige pink big small large little new vit vitt vita svart svarta gra gratt graa brun brunt bruna rod rott roda gron gront grona bla blatt blaa gul gult gula rosa stor stort stora liten litet sma ny nytt nya wood wooden oak pine metal steel tra ek furu metall stal".split(" "));
/* After one of these the rest says what it is for: a lamp for the kitchen is a lamp, but a kitchen lamp is a lamp too. */
const FOR = new Set("for with of in on to pa i till med av som".split(" "));
const ASKED = 60;   // from here it is what was asked for, below it is only close
const known = new Map();
/* The word and what may be left when an ending is taken away: cykel, cykeln and cyklar all have cykl. */
export function stems(word, ends) {   // ends: more endings in another language, [ending, what stands there instead]. What is found with them is not remembered here.
  if (ends && ends.length) return [...new Set([...stems(word), ...ends.filter(([end]) => word.endsWith(end) && word.length - end.length >= 3).map(([end, instead = ""]) => word.slice(0, -end.length) + instead)])];
  let out = known.get(word); if (out) return out;
  out = new Set([word]);
  if (word.length > 3) {
    for (const end of ENDINGS) if (word.endsWith(end) && word.length - end.length >= 3) out.add(word.slice(0, -end.length));
    if (word.endsWith("ves")) out.add(word.slice(0, -3) + "f"); if (word.endsWith("ies")) out.add(word.slice(0, -3) + "y");
    for (const s of [...out]) { const m = /^(.+[^aeiouy])e([lnr])$/.exec(s); if (m && s.length > 4) out.add(m[1] + m[2]); if (s !== word && /(mm|nn)$/.test(s)) out.add(s.slice(0, -1)); }
  }
  known.set(word, out = [...out]); return out;
}
const meet = (a, b) => a.some((s) => b.includes(s));


/* How well one written word fits one word of the catalogue, 0 to 100. */
function fit(q, w, whole) {
  if (q.word === w.word) return q.raw === w.raw ? 100 : 96;   // hall and the Swedish word for a hob differ only in the dots
  if (meet(q.stems, w.stems)) return 94;
  let best = 0; const longer = Math.abs(w.word.length - q.word.length) / 2, say = (n) => { best = Math.max(best, n - Math.min(8, longer)); };
  const parts = q.long, own = w.long;
  if (q.word.length >= 3) {
    if (parts.some((s) => s.length >= 3 && own.some((t) => t.length > s.length && t.endsWith(s)))) say(76);   // a corner sofa is a sofa
    if (w.word.startsWith(q.word)) say(70); else if (parts.some((s) => s.length >= 4 && w.word.startsWith(s))) say(56);   // still being written
  } else if (w.word.startsWith(q.word)) say(66);
  if (best || whole) return best;
  if (q.word.length >= 6 && own.some((t) => t.length >= 3 && parts.some((s) => s.length >= t.length + 3 && s.endsWith(t)))) say(q.built && (w.word.length > 3 ? own.some((t) => t.length > 3 && parts.some((s) => s.endsWith(t))) : q.word.endsWith(w.word)) ? 69 : 54);   // a living room rug is a rug
  if (q.word.length >= 4 && w.word.includes(q.word)) say(50);
  if (best) return best;
  if (q.word.length >= 4 && w.word.length >= 3 && oneOff(q.word, w.word)) return (q.word[0] === w.word[0] ? 58 : q.word.length + w.word.length < 9 ? 20 : 48) - longer;   // bump is not pump
  if (q.word.length >= 5) {
    if (parts.some((s) => s.length >= 4 && own.some((t) => t.length >= 4 && s[0] === t[0] && oneOff(s, t)))) return 52 - Math.min(4, longer);
    if (q.word.length >= 6 && own.some((t) => t.length >= 4 && q.word.startsWith(t))) return 30;   // something for a fridge is near the fridge
    if (q.word.length >= 8 && w.word.length === 3 && q.word.startsWith(w.word)) return 30;
    if (q.word.length >= 8 && w.word.length > q.word.length + 2 && (oneOff(q.word, w.word.slice(0, q.word.length)) || oneOff(q.word, w.word.slice(-q.word.length)))) return 28;
  }
  return 0;
}

/** A model number or a socket: digits, or letters and digits together. Not 3-seater, 55inch or sofa2. */
export const isNumber = (word) => { const w = plain(word).replace(/[^a-z0-9]/g, ""); return /\d/.test(w) && !/^\d+[a-z]{3,}$/.test(w) && !/^[a-z]{4,}\d{1,2}$/.test(w); };
/** What is written, read as a lamp somebody has the box of. any: a maker, a number or a socket is in it. only: there is nothing else. alone: and no maker has a name that is a word. */
export function modelWords(text) {
  const all = String(text).normalize("NFC").replace(/(^|\s)(gu|gx|g|e|b|mr|par|br)\s+(?=\d)/gi, "$1$2").split(/[\s,;/]+/).filter((w) => /[\p{L}\p{N}]/u.test(w)), makers = all.map(maker), rest = all.filter((w, k) => !makers[k] && !isNumber(w) && !LAMP_WORDS.has(plain(w))), short = rest.filter((w) => /^[a-z]{1,2}$/i.test(w));   // BY 165
  const named = all.filter((w, k) => makers[k] || isNumber(w)), only = named.length > 0 && rest.length === short.length;
  return { any: named.some((w) => !/^\d{1,3}$/.test(w)), only, alone: only && !short.length && !makers.some((m) => WORDLIKE.has(m)) };   // 140 alone is a width
}

const pairs = (s) => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
function alike(a, b) { let n = 0; for (const p of a) if (b.has(p)) n++; return (2 * n) / (a.size + b.size || 1); }
const met = new Map();   // a word is the same object wherever it stands, so that it is compared once per search
const word = (raw, how) => { const kept = how ? how.met : met; let w = kept.get(raw); if (!w) { const s = plain(raw); const all = stems(s, how && how.ends); kept.set(raw, w = { raw, word: s, stems: all, long: all.filter((x) => x.length >= 4 || x === s) }); } return w; };
const asked = (raw, how) => { const q = { ...word(raw, how), built: !!how && !how.first }, seen = [new Map(), new Map()]; return { ...q, fit: (w, whole) => { const m = seen[whole ? 1 : 0]; let v = m.get(w); if (v === undefined) m.set(w, v = fit(q, w, whole)); return v; } }; };

/** types: the rows of the catalogue. shelves: where they lie. tr: gives the name in the language of the page. Returns (text) => { hits: ids, near }, and rank, which gives best too: how good the first one is.
    lang: { ends, first } for a list of words in another language: its endings, and whether the first word says what it is (mesa de cocina) or the last one does (Küchentisch). */
export function makeFinder(types, shelves, tr = (s) => s, lang = null) {
  const how = lang && { ...lang, met: new Map() };
  const shelfTerms = Object.fromEntries(Object.entries(shelves || {}).map(([id, s]) => [id, [...new Set([tr(s.name), s.name, ...s.search])].map((t) => word(joined(t)))]));
  const list = Object.entries(types).filter(([, t]) => t.shelf).map(([id, t], order) => {
    const names = [...new Set([tr(t.nameLabel), t.nameLabel])], terms = [...names, ...(t.search || [])].map((text, k) => ({ whole: word(joined(text), how), words: wordsOf(text).map((w) => word(w, how)), first: k < names.length ? 5 : Math.max(0, 5 - (k - names.length)) }));
    return { id, order, shelf: shelfTerms[t.shelf] || [], terms, size: names[0].length, names: names.length, pairs: terms.map((x) => pairs(x.whole.word)) };
  });
  const score = (item, tokens, all, head) => {
    let best = 0;
    for (const t of item.terms) {   // the whole of what was written against the whole of a name: tv bench, tv-bench and tvbench are the same
      const v = all.fit(t.whole, tokens.length > 1); if (v) best = Math.max(best, v < ASKED ? v : v + (v > 90 ? 4 : 0) + t.first / 5);
    }
    if (tokens.length === 1 || best < 90) {
      let sum = 0, missing = 0, n = 0, main = 0;
      for (const q of tokens) {
        let one = 0; for (const t of item.terms) for (const w of t.words) { const v = q.fit(w); if (v) one = Math.max(one, v - (t.words.length > 1 ? 6 : 0) + (v < ASKED ? 0 : t.first / 5)); }
        if (one < ASKED && tokens.length > 1 && item.shelf.some((w) => meet(q.stems, w.stems))) one = ASKED;   // a bathroom sink
        if (!one && CHOSEN.has(q.word) && tokens.length > 1) continue;
        if (!one) missing++; if (q === head) main = one; sum += n ? one * 0.9 : one; n++;   // the first word says what it is: a lamp for the kitchen
      }
      const mean = n ? sum / n : 0; best = Math.max(best, missing ? Math.min(ASKED - 5, (mean + main) / 2) : mean);   // a patio umbrella is nearer an umbrella than a patio
    }
    if (best < ASKED && all.word.length > 1 && item.shelf.some((w) => meet(all.stems, w.stems))) best = ASKED;   // everything on the shelf with that name
    return best;
  };
  const rank = (text) => {
    const written = wordsOf(text), left = written.filter((w) => !SMALL.has(plain(w))), tokens = (left.length ? left : written).map((w) => asked(w, how)), all = asked(tokens.map((t) => t.raw).join(""), how), head = (how && how.first) || written.some((w) => FOR.has(plain(w))) ? tokens[0] : tokens[tokens.length - 1];
    if (!tokens.length) return { hits: [], near: false, best: 0 };
    const order = (l) => l.sort((a, b) => b.v - a.v || a.item.size - b.item.size || a.item.order - b.item.order);
    const scored = order(list.map((item) => ({ item, v: score(item, tokens, all, head) })).filter((x) => x.v > 0)), good = scored.filter((x) => x.v >= ASKED);
    if (good.length) return { hits: good.map((x) => x.item.id), near: false, best: good[0].v };
    const mine = pairs(all.word), named = new Map(), name = ({ item }) => { let n = named.get(item); if (n === undefined) named.set(item, n = Math.max(...item.pairs.slice(0, item.names).map((p) => alike(mine, p)))); return n; };
    if (scored.length) return { best: scored[0].v, hits: scored.sort((x, y) => y.v - x.v || name(y) - name(x)).slice(0, 12).map((x) => x.item.id), near: true };   // equally close: the one that is called something like it
    const close = all.word.length < 4 ? [] : order(list.map((item) => ({ item, v: Math.max(...item.pairs.map((p) => alike(mine, p))) })).filter((x) => x.v >= 0.5));
    return { hits: close.slice(0, 6).map((x) => x.item.id), near: true, best: 0 };
  };
  return Object.assign((text) => { const { hits, near } = rank(text); return { hits, near }; }, { rank });
}
