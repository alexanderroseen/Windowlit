/* What is it? The list under Add object: a search field, what was used last, and the groups with how many things they have. A group is closed until
   somebody opens it, and the pictures of a shelf are drawn first when the shelf is opened: a picture costs as much as drawing the thing itself. */
import { esc } from "../overview.js";
import { thumb } from "./thumbnail.js";
import { TYPES, SHELVES } from "./kit.js";
import { catalogEntries, loadCatalog } from "./lamp-models.js";
import { lampAnswers, rad } from "./lamp-search.js";
import { say } from "./lang.js";
import { useByArea } from "./area-icon.js";
import { roomChoices } from "./furnish-suggestions.js";

/* What is a part of the wall is drawn in the house planner and is never a thing on its own. The words for it lead there. */
const IN_THE_WALL = { garageDoor: { nameLabel: "Garage door", search: ["garageport", "garageportar", "garagedörr", "port till garage", "overhead door"], shelf: "wall" } };
/* What belongs to it has its name first: a garage door is not a garage door opener, so the word for the door alone still leads to the planner. */
const BELONGS = new Set(["garageDoorOpener"]);
const WALL_TEXT = { garageDoor: "A garage door is a part of the wall. Draw the house, put a door on the wall and choose Garage door as its type." };
const MORE = `<button type="button" data-fm="morehits">Show more</button>`, plainWords = (s) => String(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const KEPT = "sg_fm_used", RECENT = 6, PAGE = 24;
const GARDEN = ["Outdoor", "Plants", "Vehicles"];   // these come first when the new thing stands outside
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEPT)); return Array.isArray(v) ? v : []; } catch { return []; } };
/** Remembers what was added last, on this screen only. */
export function remember(type) { if (TYPES[type]?.shelf) try { localStorage.setItem(KEPT, JSON.stringify([type, ...read().filter((t) => t !== type)].slice(0, RECENT))); } catch { /* a screen that keeps nothing still works */ } }
export const usedLast = () => read().filter((t) => typeof t === "string" && Object.hasOwn(TYPES, t) && TYPES[t].shelf).slice(0, RECENT);

/** The groups in order: [heading, [[shelf, [type, …]], …]]. Nothing is left out: a shelf that is not known lies under Other. */
export function groups(outside) {
  const on = new Map(Object.keys(SHELVES).map((id) => [id, []])), out = new Map();
  for (const [id, t] of Object.entries(TYPES)) if (t.shelf) on.get(on.has(t.shelf) ? t.shelf : "other").push(id);
  for (const [id, list] of on) if (list.length) { const h = SHELVES[id].heading; out.set(h, [...(out.get(h) || []), [id, list]]); }
  return [...out].sort((a, b) => (outside ? GARDEN.includes(b[0]) - GARDEN.includes(a[0]) : 0));
}

const thing = (id) => `<button type="button" data-fm="type" data-v="${esc(id)}">${thumb(id, TYPES[id])}<span>${esc(TYPES[id].nameLabel)}</span></button>`;
const own = ([id, x]) => `<button type="button" data-fm="cat" data-v="${esc(id)}"><span>${esc(x.nameLabel)}</span></button>`;
const inTheWall = (id) => `<button type="button" data-fm="house" data-v="${esc(id)}"><span>${esc(IN_THE_WALL[id].nameLabel)}</span><span>Draw the house</span></button>`;
const LAMPS = `<button type="button" data-fm="lampItem"><span>Search lamp model …</span></button>`;
const lampModels = (l, show) => (l.length ? `<fieldset class="lsok"><legend><span>Lamp models</span> <span class="fmn">${l.length}</span></legend><ul>${l.slice(0, show).map(rad).join("")}</ul></fieldset>` : "");
const fold = (id, name, n) => `<div class="fmfold"><button type="button" class="fmopen" data-fm="shelf" data-v="${esc(id)}" aria-expanded="false" aria-controls="fmin-${esc(id)}"><span>${esc(name)}</span> <span class="fmn">${n}</span></button><div class="fmin" id="fmin-${esc(id)}" hidden></div></div>`;

export const SHELF_CSS = `.fmpanel .fmwhat [hidden]{display:none}
  .fmpanel .fmfind{display:block;min-height:44px;width:100%;box-sizing:border-box;margin:0 0 8px;padding:0 12px;font:inherit;color:var(--sg-text);background:var(--sg-kontroll);border:1px solid var(--sg-kant);border-radius:var(--sg-r);color-scheme:var(--sg-schema)}
  .fmpanel .fmwhat .fmtyp{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,8.5em),1fr));margin:0 0 8px}
  .fmpanel .fmwhat .fmtyp button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0;padding:8px 6px;text-align:center}
  .fmpanel .fmwhat .fmtyp span{min-width:0;max-width:100%;overflow-wrap:anywhere;hyphens:auto}
  .fmpanel .fmwhat .fmtyp .fmmin{margin:0;flex:none}
  .fmpanel .fmopen{display:flex;align-items:center;gap:8px;width:100%;margin:0 0 6px;text-align:left}
  .fmpanel .fmopen::before{content:"";flex:none;width:7px;height:7px;margin:0 3px 0 1px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg)}
  .fmpanel .fmopen[aria-expanded=true]::before{transform:rotate(45deg)}
  .fmpanel .fmopen span:first-child{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
  .fmpanel .fmn{flex:none;color:var(--sg-text-2);font-variant-numeric:tabular-nums}
  .fmpanel .fmin .fmin{margin-left:12px}.fmpanel .fmin .fmopen{margin-left:12px;width:calc(100% - 12px)}`;

/* The search and the words in the language of the home are fetched when the list is opened, not with the picture of the home. */
let S = null, W = null;
/** Resolves to true when the search came now, and to false when it was here already or could not be fetched. */
export const readSearch = () => (S ? Promise.resolve(false) : import("./catalogue-search.js").then((m) => { S = m; return true; }, () => false));
const homely = (find) => (W ? W.withWords(find) : find);

export const WHAT = {
  /* What is open and what is written belong to one new thing. The next one starts with everything closed. */
  whatNow() { const id = this.draft && this.draft.id; if (!this.what || this.what.id !== id) this.what = { id, open: new Set(), text: "", show: PAGE }; return this.what; },
  whatHtml(u) {
    this.whatNow(); const used = usedLast(), custom = Object.entries(this.catalog || {}), room = this.k._roomAt(u.x, u.z, u.y), list = this.whatGroups = groups(!room);
    const suggested = roomChoices(room, TYPES, useByArea(this.k._hass, this.k._data, room)).filter(id => !used.includes(id));
    return `<div class="fmwhat"><input type="search" class="fmfind" data-f="typesearch" value="${esc(this.what.text)}" placeholder="Search objects" aria-label="Search objects" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
      <p role="status" class="fmstat" hidden></p><div class="fmhits" hidden></div>
      <div class="fmall">${used.length ? `<fieldset><legend>Used last</legend><div class="fmtyp">${used.map(thing).join("")}</div></fieldset>` : ""}${suggested.length ? `<fieldset><legend>${esc(`${say("Suggestions for this room")}: ${say(room.nameLabel)}`)}</legend><div class="fmtyp">${suggested.map(thing).join("")}</div></fieldset>` : ""}${custom.length ? fold("mine", "My catalogue", custom.length) : ""}${list.map(([name, shelves]) => fold(slug(name), name, shelves.reduce((n, [, l]) => n + l.length, 0))).join("")}</div></div>`;
  },
  /** What lies behind one button: the shelves of a group, or the things when there is only one shelf. */
  shelfHtml(v) {
    if (v === "mine") return `<div class="fmtyp">${Object.entries(this.catalog).map(own).join("")}</div>`;
    const all = this.whatGroups || groups(), group = all.find(([name]) => slug(name) === v), lamps = v === slug("Lighting") ? `<div class="fmtyp">${LAMPS}</div>` : "";
    if (group && group[1].length > 1) return lamps + group[1].map(([id, l]) => fold(id, SHELVES[id].name, l.length)).join("");
    const shelf = group ? group[1][0] : all.flatMap(([, s]) => s).find(([id]) => id === v);
    return shelf ? `${lamps}<div class="fmtyp">${shelf[1].map(thing).join("")}</div>` : "";
  },
  shelfTurn(b, open = b.getAttribute("aria-expanded") !== "true") {
    const box = b.nextElementSibling, v = b.dataset.v; b.setAttribute("aria-expanded", String(open)); box.hidden = !open;
    if (open) { this.whatNow().open.add(v); if (!box.innerHTML) box.innerHTML = this.shelfHtml(v); } else this.whatNow().open.delete(v);
  },
  /** The answer to what is written: { text, html, more, lamps, wait }. Only the pictures of what is shown are drawn. Things come first and lamp models under them.
      wait: the lamp catalogue is needed and is not here yet. What was found without it is shown meanwhile. */
  hits(text, show = PAGE) {
    if (!S) return { text: say("Reading the furniture catalogue …"), more: false, html: "", lamps: "", wait: false };
    const { makeFinder, modelWords } = S;
    const mine = Object.fromEntries(Object.entries(this.catalog || {}).map(([id, x]) => [id, { nameLabel: x.nameLabel, search: [], shelf: "mine" }])), key = JSON.stringify([say("Sofa"), say("Chair"), Object.entries(mine).map(([id, x]) => [id, x.nameLabel])]);
    if (!this.finder || this.finder.key !== key || this.finder.words !== (W && W.wordsNow())) this.finder = { key, words: W && W.wordsNow(), find: homely(makeFinder({ ...TYPES, ...mine }, SHELVES, say)), wall: homely(makeFinder(IN_THE_WALL, { wall: { name: "", search: [] } }, say)) };
    const found = this.finder.find(text), q = text.trim(), model = found.own ? { any: false, only: false, alone: false } : modelWords(text), words = plainWords(q);
    const called = (id) => { const t = mine[id] || TYPES[id]; return [t.nameLabel, say(t.nameLabel), ...(t.search || [])].some((s) => plainWords(s).some((w) => words.includes(w))); };   // a maker is not a thing: only what has the very word is
    const wall = this.finder.wall(text), part = !wall.near && (found.near || found.hits.every((id) => BELONGS.has(id)) || (found.own && BELONGS.has(found.hits[0]))) ? wall.hits[0] : null;
    if (part) return { text: say(WALL_TEXT[part]), more: false, wait: false, html: `<div class="fmtyp">${inTheWall(part)}</div>` };
    const needed = found.near || model.any, here = !!catalogEntries() || !!this.lampsGone, lampList = needed && here ? lampAnswers(q) : [], wait = needed && !here;
    const hits = found.near ? (model.only || lampList.length ? [] : found.hits) : model.alone ? found.hits.filter(called) : found.hits;
    const near = found.near || !hits.length, gone = needed && this.lampsGone ? ` ${say("The full model list could not be fetched, so only the most common models are included.")}` : "", lampHtml = lampModels(lampList, show);
    if (wait && (found.near ? model.only || model.any : !hits.length)) return { text: say("Fetching the model list …"), more: false, html: "", lamps: "", wait };
    if (lampList.length && !hits.length) return { text: say(lampList.length === 1 ? "{n} hit" : "{n} hits", { n: lampList.length }) + gone, more: lampList.length > show, html: lampHtml + (lampList.length > show ? MORE : ""), lamps: lampHtml, wait };
    const list = hits.slice(0, show), box = near && !hits.includes("drawer") && TYPES.drawer ? ["drawer"] : [], n = hits.length + lampList.length, more = Math.max(hits.length, lampList.length) > show;
    const said = !near ? say(n === 1 ? "{n} hit" : "{n} hits", { n }) : hits.length ? say("Nothing is called “{q}”. This is closest:", { q }) : say("Nothing is called “{q}”, and nothing is close to it. Try another word, or start with a box and give it the right size.", { q });
    const lamps = hits.some((id) => TYPES[id]?.group === "Lighting") || (near && model.only) ? LAMPS : "";
    return { text: said + gone, more, lamps: lampHtml, wait, html: `<div class="fmtyp">${[...list, ...box].map((id) => (mine[id] ? own([id, mine[id]]) : thing(id))).join("")}${lamps}</div>${lampHtml}${more ? MORE : ""}` };
  },
  whatSearch(text, show = PAGE, again) {
    const p = this.panel, state = this.whatNow(), all = p.querySelector(".fmall"), out = p.querySelector(".fmhits"), stat = p.querySelector(".fmstat"); if (!all) return;
    state.text = text; state.show = show; if (state.asked !== text) { state.asked = text; this.lampsGone = false; } const on = !!text.trim();
    all.hidden = on; out.hidden = stat.hidden = !on; if (!on) { out.innerHTML = ""; stat.textContent = ""; return; }
    const r = this.hits(text, show), at = this.k.shadowRoot && this.k.shadowRoot.activeElement; stat.textContent = r.text;
    if (again && at && out.contains(at)) { if (r.lamps) out.insertAdjacentHTML("beforeend", r.lamps); } else out.innerHTML = r.html;   // somebody is already choosing: nothing moves under the finger
    if (!S) readSearch().then(() => { if (this.what !== state || state.text !== text || !this.draft || this.draft.type || this.draft.lampItem) return; if (S) this.whatSearch(text, state.show, true); else stat.textContent = say("The furniture was not read: the furniture catalogue could not be loaded."); });
    else if (r.wait) loadCatalog().then(() => { this.lampsGone = !catalogEntries(); if (this.what === state && state.text === text && this.draft && !this.draft.type && !this.draft.lampItem) this.whatSearch(text, state.show, true); });
    else if (state.enter === text) { state.enter = null; const b = p.querySelector(".fmhits button"); if (b && (!at || at.matches(".fmfind"))) b.focus(); }
  },
  /** After the panel is written: the keys of the search field, and what was open or written before is there again. */
  whatReady() {
    const inp = this.panel.querySelector(".fmfind"); if (!inp) return;
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && inp.value) { e.stopPropagation(); e.preventDefault(); inp.value = ""; this.whatLater(""); }
      else if ((e.key === "Enter" || e.key === "ArrowDown") && inp.value.trim()) { e.preventDefault(); clearTimeout(this.whatT); this.whatSearch(inp.value); const b = this.panel.querySelector(".fmhits button"); if (b) b.focus(); else this.what.enter = inp.value; }   // the lamps are on their way
    });
    Promise.all([readSearch(), import("./catalogue-words.js").then((m) => (W = m).loadWords(this.k && this.k._hass)).catch(() => false)]).then(([, other]) => { if (other && S && this.what && this.what.text && this.draft && !this.draft.type && !this.draft.lampItem && inp.isConnected) this.whatSearch(this.what.text, this.what.show, true); });   // somebody was faster than the words
    for (const v of [...this.what.open]) { const b = this.panel.querySelector(`[data-fm="shelf"][data-v="${v}"]`); if (b) this.shelfTurn(b, true); }
    if (this.what.text) this.whatSearch(this.what.text, this.what.show);
  },
  /** The search is seen when something new is added: on a phone it was at the edge, with every hit below it. A moment later, because turning the tool on takes the page to the picture first. */
  toPanel() { clearTimeout(this.toT); this.toT = setTimeout(() => { if (this.draft && !this.draft.type) this.furnish.scrollToTo(this.panel); }, 80); },
  whatLater(text) { this.whatNow().text = text; clearTimeout(this.whatT); this.whatT = setTimeout(() => { if (this.draft && !this.draft.type) this.whatSearch(text); }, text ? 120 : 0); },
  whatMore() { const from = this.what.show; this.whatSearch(this.what.text, from + PAGE); const b = [".fmhits .fmtyp button", ".fmhits [data-lmnr]"].map((s) => this.panel.querySelectorAll(s)[from]).find(Boolean); if (b) b.focus(); },
};
/** The name of a group as an id: Building parts is group-building-parts. */
export function slug(name) { return "group-" + name.toLowerCase().replace(/[^a-z]+/g, "-"); }
