


import { esc } from "../overview.js";
import { FAMILIES, MODELS, catalogEntries, loadCatalog } from "./lamp-models.js";
import { say } from "./lang.js";
import { LEVELS, validNr, thumbnail } from "./lamp-build.js";

const SIDE = 24;
const CSS = `.lsok{margin:0 0 8px}.lsok input[type=search]{display:block;width:100%;max-width:30em;min-height:44px;box-sizing:border-box;margin:4px 0 6px;padding:0 10px;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;color-scheme:var(--sg-schema)}
  .lsok input:focus-visible,.lsok button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .lsok ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(min(100%,17em),1fr))}
  .lsok li button{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;box-sizing:border-box;padding:6px 10px;text-align:left;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  .lsok li img{flex:none;border:1px solid transparent;border-radius:var(--sg-r-xs,4px)}.lsok li .lgiss img{border:1px dashed var(--sg-kant)}.lsok li strong{font-weight:600;color:var(--sg-text)}.lsok li b,.lsok li small{display:block;overflow-wrap:anywhere}.lsok li span{min-width:0}.lsok li small{font-size:.875em;color:var(--sg-text-2)}
  .lsok .lfler{min-height:44px;margin-top:6px;padding:0 12px;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  button.lmbild{display:inline-flex;align-items:center;gap:8px;text-align:left}`;
export function searchStyle(rotation) { if (rotation.querySelector("style.lsokstil")) return; const s = document.createElement("style"); s.className = "lsokstil"; s.textContent = CSS; rotation.appendChild(s); }
export const formImage = (fam, nr, b = 56) => { const u = thumbnail(fam, nr); return u ? `<img src="${u}" alt="" width="${b}" height="${Math.round(b * 0.75)}">` : ""; };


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
  return out.sort((a, b) => a.v - b.v || a.e - b.e || (a.level === "guess") - (b.level === "guess") || a.nameLabel.localeCompare(b.nameLabel, "sv") || (a.nr < b.nr ? -1 : 1));
}
export function findModelRef(nr) { const s = String(nr).toUpperCase(), p = index().find((q) => q.nr.some((n) => n.toUpperCase() === s)); return p ? { nr: p.nr.find((n) => n.toUpperCase() === s), nameLabel: p.nameLabel, fam: p.fam, level: p.level, len: p.len, seg: p.seg } : null; }


// The names used in the code for what is searched, in words.
const WORDS = { lampItem: "lamp", mediaspelare: "media player", termostat: "thermostat", klippare: "lawn mower" };
const cell = (text, type, aria, label, ph) => `<div class="lsok" role="search" aria-label="${aria}"><label>${label}<input type="search" data-lsok="${type}" maxlength="60" value="${esc(text)}" placeholder="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><p role="status" class="lstat"></p><ul></ul><div class="lmer"></div></div>`;
export const searchHtml = (text = "") => cell(text, "m", "Search light model", "Manufacturer, name or model number", "e.g. H7038 or Ikea GU10");
export const entSearchHtml = (text = "", word = "lampItem") => cell(text, "e", say("Search {a} in Home Assistant", { a: say(WORDS[word] || word) }), say("Search {a} in Home Assistant", { a: say(WORDS[word] || word) }), word === "lampItem" ? "e.g. ceiling lamp or light.kok" : "name or entity");
const number = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
const rad = (p) => {
  const F = FAMILIES[p.fam], len = F.line && (p.len || F.len), seg = F.seg && (p.seg || null);
  const facts = [say(F.nameLabel), len && p.len ? `${number(len)} m` : "", seg ? say(seg === 1 ? "{n} light" : "{n} lights", { n: seg }) : ""].filter(Boolean).join(", ");
  const unsure = p.level === "series" || p.level === "guess";
  return `<li><button type="button" data-lmnr="${esc(p.nr)}"${unsure ? ' class="lgiss"' : ""}>${formImage(p.fam, p.nr)}<span><b>${esc(p.nameLabel)}</b><small>${esc(p.nr)}${p.multi ? ` ${say(p.multi === 1 ? "and {n} more number" : "and {n} more numbers", { n: p.multi })}` : ""}</small><small>${esc(facts)}${unsure ? `. <strong>${esc(say(LEVELS[p.level]))}</strong>${p.level === "series" ? ` (${say("guessed from the model series")})` : ""}` : ""}</small></span></button></li>`;
};

export const sourceHtml = (k) => !k ? "" : `${esc(k.text)}${k.url ? ` <a class="lkalla" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;display:inline-block;padding:12px 2px;margin:-12px 0">${k.search ? "Search the model at Govee" : "Show the source"}<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap"> (opens in a new tab)</span></a>` : ""}`;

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
