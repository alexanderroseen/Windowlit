/* What a panel draws of the lamp search before anybody searches. The search itself is lamp-search.js. */
import { esc } from "../overview.js";
import { say } from "./lang.js";
import { thumbnail } from "./lamp-build.js";

const CSS = `.lsok{margin:0 0 8px}.lsok input[type=search]{display:block;width:100%;max-width:30em;min-height:44px;box-sizing:border-box;margin:4px 0 6px;padding:0 10px;border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);border:1px solid var(--sg-kant);font:inherit;color-scheme:var(--sg-schema)}
  .lsok input:focus-visible,.lsok button:focus-visible{outline:3px solid var(--sg-aktiv);outline-offset:2px}
  .lsok ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;grid-template-columns:repeat(auto-fill,minmax(min(100%,17em),1fr))}
  .lsok li button{display:flex;align-items:center;gap:10px;width:100%;min-height:60px;box-sizing:border-box;padding:6px 10px;text-align:left;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  .lsok li img{flex:none;border:1px solid transparent;border-radius:var(--sg-r-xs,4px)}.lsok li .lgiss img{border:1px dashed var(--sg-kant)}.lsok li strong{font-weight:600;color:var(--sg-text)}.lsok li b,.lsok li small{display:block;overflow-wrap:anywhere}.lsok li span{min-width:0}.lsok li small{font-size:.875em;color:var(--sg-text-2)}
  .lsok .lfler{min-height:44px;margin-top:6px;padding:0 12px;font:inherit;color:var(--sg-text);background:rgba(255,255,255,.06);border:1px solid var(--sg-kant-yta);border-radius:var(--sg-r);cursor:pointer}
  button.lmbild{display:inline-flex;align-items:center;gap:8px;text-align:left}`;
export function searchStyle(rotation) { if (rotation.querySelector("style.lsokstil")) return; const s = document.createElement("style"); s.className = "lsokstil"; s.textContent = CSS; rotation.appendChild(s); }
export const formImage = (fam, nr, b = 56) => { const u = thumbnail(fam, nr); return u ? `<img src="${u}" alt="" width="${b}" height="${Math.round(b * 0.75)}">` : ""; };

// The names used in the code for what is searched, in words.
const WORDS = { lampItem: "lamp", mediaspelare: "media player", termostat: "thermostat", klippare: "lawn mower" };
const cell = (text, type, aria, label, ph) => `<div class="lsok" role="search" aria-label="${aria}"><label>${label}<input type="search" data-lsok="${type}" maxlength="60" value="${esc(text)}" placeholder="${ph}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"></label><p role="status" class="lstat"></p><ul></ul><div class="lmer"></div></div>`;
export const searchHtml = (text = "") => cell(text, "m", "Search light model", "Manufacturer, name or model number", "e.g. H7038 or Ikea GU10");
export const entSearchHtml = (text = "", word = "lampItem") => cell(text, "e", say("Search {a} in Home Assistant", { a: say(WORDS[word] || word) }), say("Search {a} in Home Assistant", { a: say(WORDS[word] || word) }), word === "lampItem" ? "e.g. ceiling lamp or light.kok" : "name or entity");

export const sourceHtml = (k) => !k ? "" : `${esc(k.text)}${k.url ? ` <a class="lkalla" href="${esc(k.url)}" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:underline;display:inline-block;padding:12px 2px;margin:-12px 0">${k.search ? "Search the model at Govee" : "Show the source"}<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap"> (opens in a new tab)</span></a>` : ""}`;
