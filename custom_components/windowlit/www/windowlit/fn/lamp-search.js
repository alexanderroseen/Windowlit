

import { esc } from "../overview.js";
import { FAMILIES, MODELS, catalogEntries, loadCatalog } from "./lamp-models.js";
import { say, byName } from "./lang.js";
import { LAMP_WORDS, maker } from "./makers.js";
import { LEVELS, validNr } from "./lamp-build.js";
import { formImage } from "./lamp-search-html.js";

const SIDE = 24;
const rent = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""), tatt = (t) => rent(t).replace(/[^a-z0-9]/g, "");
let INDEX = null, indexCat = null;
function index() {
  const K = catalogEntries(); if (INDEX && indexCat === K) return INDEX;
  const out = [], custom = new Set(), equal = new Map();
  for (const r of MODELS) { for (const n of r.nr) custom.add(n.toUpperCase()); out.push({ nr: r.nr, nameLabel: r.nameLabel.startsWith(r.mfr) ? r.nameLabel : `${r.mfr} ${r.nameLabel}`, fam: r.fam, level: "known", len: r.len, seg: r.seg, own: true }); }
  for (const [nr, [fam, source, nameLabel, len, body, count]] of Object.entries(K || {})) {
    if (nr.toUpperCase().split(/\s*\/\s*/).some((n) => custom.has(n)) || !FAMILIES[fam] || !validNr(nr)) continue;
    const seg = Number.isInteger(count) && count > 0 && FAMILIES[fam].seg ? Math.min(count, 500) : undefined;
    const k = [fam, source, nameLabel, len, body || "", seg || ""].join("|"), f = equal.get(k); if (f) { f.nr.push(nr); continue; }
    const p = { nr: [nr], nameLabel, fam, source, level: source === "g?" ? "guess" : source === "gs" ? "series" : "known", len: Number.isFinite(len) ? len : undefined, seg }; equal.set(k, p); out.push(p);
  }
  for (const p of out) { p.s = rent(`${p.nameLabel} ${p.nr.join(" ")} ${FAMILIES[p.fam].nameLabel}`); p.t = p.nr.map(tatt); }
  INDEX = out; indexCat = K; return out;
}

/* The words of a name or a question: GU 10, gu-10 and GU10 are one word, and so are GU5.3 and gu53. */
const wordsOf = (plain) => plain.replace(/(^|[^a-z0-9])(gu|gx|g|e|b|mr|par|br)[ -](?=\d)/g, "$1$2").replace(/(\d)[.,](?=\d)/g, "$1").split(/[^a-z0-9]+/).filter(Boolean), wordsIn = (t) => wordsOf(rent(t));
/** The same models for the search under Add object, where the words are about anything in a home: a word has to start a word of the lamp, and a whole word goes before a started one. */
export function lampAnswers(text) {
  const all = wordsIn(text), some = all.filter((w) => !LAMP_WORDS.has(w)), word = (some.length ? some : all).map((w) => maker(w) || w), q = tatt(text); if (q.length < 2) return [];
  const digit = /\d/.test(q) && !/^\d{1,3}$/.test(q), out = [], kind = {};
  for (const p of index()) {
    p.w ||= ` ${wordsOf(p.s).join(" ")} ${kind[p.fam] ||= wordsIn(say(FAMILIES[p.fam].nameLabel)).join(" ")} `;
    let i = p.t.indexOf(q), v = 0;
    if (i < 0 && digit && q.length > 3) { i = p.t.findIndex((t) => t.startsWith(q)); v = 1; }
    if (i < 0 && word.every((o) => p.w.includes(` ${o} `))) { i = 0; v = 2; }
    if (i < 0 && digit && q.length === 3) { i = p.t.findIndex((t) => t.startsWith(q)); v = 3; }
    if (i < 0 && word.every((o) => o.length > 2 && p.w.includes(` ${o}`))) { i = 0; v = 3; }
    if (i < 0 && digit && q.length > 3) { i = p.t.findIndex((t) => t.includes(q)); v = 3; }
    if (i < 0) continue;
    if (v > 1 && !i) i = Math.max(0, p.nr.findIndex((n) => word.some((o) => o.length > 2 && rent(n).includes(o))));
    out.push({ v, e: p.own ? 0 : 1, nr: p.nr[i], nameLabel: p.nameLabel, fam: p.fam, level: p.level, len: p.len, seg: p.seg, multi: p.nr.length - 1 });
  }
  return inOrder(out.some((x) => x.v < 3) ? out.filter((x) => x.v < 3) : out);
}
const inOrder = (l) => l.sort((a, b) => a.v - b.v || a.e - b.e || (a.level === "guess") - (b.level === "guess") || byName(a.nameLabel, b.nameLabel) || (a.nr < b.nr ? -1 : 1));

export function searchModelRef(text) {
  const word = rent(text).split(/\s+/).filter(Boolean), q = tatt(text); if (q.length < 2) return [];
  const out = [];
  for (const p of index()) {
    let i = p.t.indexOf(q), v = 0;
    if (i < 0) { i = p.t.findIndex((t) => t.startsWith(q)); v = 1; }
    if (i < 0 && q.length > 2) { i = p.t.findIndex((t) => t.includes(q)); v = 2; }
    if (i < 0) { if (!word.every((o) => p.s.includes(o))) continue; v = 3; i = Math.max(0, p.nr.findIndex((n) => word.some((o) => o.length > 2 && rent(n).includes(o)))); }
    out.push({ v, e: p.own ? 0 : 1, nr: p.nr[i], nameLabel: p.nameLabel, fam: p.fam, level: p.level, len: p.len, seg: p.seg, multi: p.nr.length - 1 });
  }
  return inOrder(out);
}
export function findModelRef(nr) { const s = String(nr).toUpperCase(), p = index().find((q) => q.nr.some((n) => n.toUpperCase() === s)); return p ? { nr: p.nr.find((n) => n.toUpperCase() === s), nameLabel: p.nameLabel, fam: p.fam, level: p.level, len: p.len, seg: p.seg } : null; }

const number = (v) => String(Math.round(v * 100) / 100).replace(".", globalThis.sgD || ",");
export const rad = (p) => {
  const F = FAMILIES[p.fam], len = F.line && (p.len || F.len), seg = F.seg && (p.seg || null);
  const facts = [say(F.nameLabel), len && p.len ? `${number(len)} m` : "", seg ? say(seg === 1 ? "{n} light" : "{n} lights", { n: seg }) : ""].filter(Boolean).join(", ");
  const unsure = p.level === "series" || p.level === "guess";
  return `<li><button type="button" data-lmnr="${esc(p.nr)}"${unsure ? ' class="lgiss"' : ""}>${formImage(p.fam, p.nr)}<span><b>${esc(p.nameLabel)}</b><small>${esc(p.nr)}${p.multi ? ` ${say(p.multi === 1 ? "and {n} more number" : "and {n} more numbers", { n: p.multi })}` : ""}</small><small>${esc(facts)}${unsure ? `. <strong>${esc(say(LEVELS[p.level]))}</strong>${p.level === "series" ? ` (${say("guessed from the model series")})` : ""}` : ""}</small></span></button></li>`;
};

function connect(el, o, save) {
  const inp = el.querySelector("[data-lsok]"), stat = el.querySelector(".lstat"), ul = el.querySelector("ul"), more = el.querySelector(".lmer");
  let show = SIDE, t = 0;
  const draw = (focus) => {
    const q = inp.value.trim(), l = o.search(q);
    stat.textContent = o.stat(q, l, show);
    ul.innerHTML = l.slice(0, show).map(o.rad).join("");
    more.innerHTML = (l.length > show ? `<button type="button" class="lfler" data-lfler>Show more</button> ` : "") + (o.extra ? o.extra() : "");
    if (focus) { const b = ul.querySelectorAll("button")[focus]; if (b) b.focus(); }
  };
  inp.addEventListener("input", () => { save(inp.value); show = SIDE; clearTimeout(t); t = setTimeout(() => draw(), 120); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); clearTimeout(t); draw(); const b = ul.querySelector("button"); if (b) b.focus(); } });
  more.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); if ("lom" in b.dataset) { inp.focus(); o.about(); return draw(); } const from = show; show += SIDE; draw(from); });
  draw(); return draw;
}
const count = (l, show, lamps) => {
  const n = l.length; if (n > show) return say(lamps ? "{n} lights, the first {a} shown." : "{n} hits, the first {a} shown.", { n, a: show });
  return lamps ? say(n === 1 ? "{n} light." : "{n} lights.", { n }) : say(n === 1 ? "{n} hit." : "{n} hits.", { n });
};

export function searchConnect(rotation, save) {
  const el = rotation.querySelector('[data-lsok="m"]'), lsok = el && el.closest(".lsok"); if (!lsok) return;
  let done = false; const error = () => done && !catalogEntries(), card = (q) => tatt(q).length < 2;
  const retrieve = () => { done = false; loadCatalog().then(() => { done = true; if (lsok.isConnected) draw(); }); };
  const draw = connect(lsok, { rad, about: retrieve, search: (q) => (card(q) ? [] : searchModelRef(q)),
    stat: (q, l, show) => (card(q) ? say("Type at least two characters.") : !done ? say("Fetching the model list …") : l.length ? count(l, show) : say("No model found. Try fewer words, or pick the closest basic shape."))
      + (error() ? ` ${say("The full model list could not be fetched, so only the most common models are included.")}` : ""),
    extra: () => (error() ? `<button type="button" class="lfler" data-lom>Try again</button>` : "") }, save);
  retrieve();
}

export function entSearchConnect(rotation, poster, save) {
  const el = rotation.querySelector('[data-lsok="e"]'); if (!el) return;
  for (const p of poster) p.s = rent(`${p.nameLabel} ${p.e}`);
  const lamps = poster.every((p) => p.e.startsWith("light."));
  connect(el.closest(".lsok"), {
    search: (q) => { const word = rent(q).split(/\s+/).filter(Boolean); return poster.filter((p) => word.every((o) => p.s.includes(o))); },
    rad: (p) => `<li><button type="button" data-lment="${esc(p.e)}"><span><b>${esc(p.nameLabel)}</b><small>${esc(p.e)}</small><small>${esc(p.group)}</small></span></button></li>`,
    stat: (q, l, show) => (l.length ? count(l, show, lamps) + (q ? "" : ` ${say("Type to search.")}`) : lamps && !q ? "No lights found in Home Assistant." : lamps ? "No lamp found. Try fewer words." : "Nothing found. Try another word, for example a room."),
  }, save);
}
