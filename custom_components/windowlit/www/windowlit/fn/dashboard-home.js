import { DASHBOARD_ROWS, INSET, nextArrow } from "./row-layout.js";
import { BathRows } from "./bath-rows.js";
// The Home view: the house as finished pictures (the quick card itself, no 3D), and beside it what the house has to say.
import { send } from "./send.js";
import { manyRooms } from "./speakers.js";
import { Few, homeNow, resident, people, temperatures, departures, player, number, clock, dead, entry, entries, nameOf } from "./dashboard-state.js";
import { Split, rows, drawnOutside, lampsAll, lampSum, lampsFrom, lampWords } from "./dashboard-lamps.js";
import { Agenda, CSS as AGENDA_CSS } from "./dashboard-agenda.js";
import { askRain, openSky, skyLines, skyRow } from "./rain-now.js";
import { Evening, periodAt, checkNow, eveningRow, goDark, CSS as EVENING_CSS } from "./dashboard-evening.js";
import { morph } from "./quick-morph.js";
import { layoutOf } from "./home-layout.js";
import { ON_PICTURE } from "./quick-model.js";
import { cleanRooms, machinesIn, marksIn } from "./house-mode.js";
import { readVacuumMaps, roomRobots } from "./room-facts.js";
import { sinceWhen } from "./last-move.js";
import { icon } from "./icons.js";
import { phrases, pic, menuWord } from "./dashboard-names.js";
import { esc } from "./text.js";
import { pictureHtml, mount } from "./person-picture.js";
import { t, hhmm, dateText, loc, why } from "./lang.js";

export const HOUSE = "windowlit-quick-card";
const ANSWER_MS = 15e3, RETRY_MS = 10e3, UNDO_MS = 7e3, CAMERA_MS = 10e3, AWAKE_MS = 5 * 60e3, MODE_MS = 2 * 60e3, MAPS_MS = 10 * 60e3, REST_MS = 60e3, WEEK = 7 * 864e5;

export const CSS = AGENDA_CSS + EVENING_CSS + DASHBOARD_ROWS + `
  .home{height:100%;box-sizing:border-box;display:grid;grid-template-columns:minmax(0,648fr) minmax(0,328fr);gap:16px;padding:16px}
  .home .left,.home .right{min-width:0;min-height:0;display:flex;flex-direction:column;gap:12px;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--d-edge) transparent}
  .home .time{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:0 14px;min-height:52px;padding:0 4px}.home .time b.k{font-size:2.5rem;font-weight:600;line-height:1}.home .time .d{flex:1 1 auto;min-width:0;color:var(--d-dim)}
  .home .temps{display:flex;flex-wrap:wrap;gap:4px 20px}.home .temps span.v{display:flex;align-items:center;gap:6px;white-space:nowrap}.home .temps b{font-weight:600}.home .temps i{font-style:normal;color:var(--d-dim);font-size:.9375rem}
  .home .house{flex:1 1 0;min-height:200px;max-height:calc((var(--d-w,1024px) - 48px)*.4426);position:relative;border-radius:20px;overflow:hidden;background:var(--d-card)}.home .house>*{position:absolute;inset:0;--sg-r-stor:20px}
  .home .house>[hidden]{display:none}.home .house>.none{position:static;box-sizing:border-box;height:100%;overflow:auto;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:10px;padding:24px 32px}.home .none .sg-i{width:32px;height:32px;color:var(--d-dim)}.home .none h2{margin:0;color:var(--d-text);font-size:1.375rem;font-weight:600;line-height:1.2}.home .none p{margin:0;max-width:34rem;color:var(--d-dim)}.home .none .btn{margin-top:6px}.home .house.guess{display:flex;flex-direction:column}.home .house.guess>*{position:relative;inset:auto;flex:1 1 0;min-height:0}.home .house.guess>.hint{flex:none;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:8px 16px;color:var(--d-dim)}.home .hint span{flex:1 1 12rem;min-width:0;overflow-wrap:break-word}
  .home .modes{flex:none;display:flex;flex-wrap:wrap;gap:8px}.home .modes:empty,.home.mine-on .modes{display:none}.home .modes button{flex:1 1 0;max-width:180px;min-width:min-content;min-height:48px;display:flex;align-items:center;justify-content:center;gap:8px;padding:0 14px;border:2px solid transparent;border-radius:14px;background:var(--d-card);color:var(--d-text);font:inherit;font-weight:500}
  .home .modes button[aria-pressed=true]{border-color:var(--d-main);font-weight:600}.home .modes svg{flex:none;width:22px;height:22px}.narrow .home .modes{order:3}.narrow .home .modes button{max-width:none;padding:0 6px;gap:6px}.narrow .home .modes:has(button:nth-of-type(4)) button{flex-direction:column;gap:2px;padding:6px 4px}.low .home .left:has(.modes:not(:empty)) .house{height:calc(100% - 100px)}.low .home .left:has(.clean:not(:empty)) .house{height:calc(100% - 164px)}.lost .home .modes button svg{opacity:.55}
  .home .clean{flex:none;display:flex;flex-direction:column;gap:8px}.home .clean:empty,.home.mine-on .clean{display:none}.narrow .home .clean{order:3}.home .clean .ro{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-height:48px}.home .clean .ro>svg{flex:none;width:22px;height:22px}.home .clean .ro>span{flex:1 1 10rem;min-width:0;overflow-wrap:anywhere}.home .clean .btn{min-height:48px;max-width:100%}
  .home .tiles{flex:none;display:flex;gap:12px}.home .tiles:empty{display:none}
  .home .tile{flex:1;min-width:0;padding:10px ${INSET};min-height:44px;overflow-wrap:anywhere;display:flex;flex-direction:column;justify-content:center}.home .tile .n{display:flex;align-items:center;gap:8px;font-size:.9375rem;color:var(--d-dim)}.home .tile .n svg{width:18px;height:18px}
  .home button.tile{border:0;font:inherit;color:inherit;text-align:left;align-items:stretch}.home .tile .n .go{margin-left:auto}.home .tile b{font-size:1.25rem;font-weight:600;margin-top:4px}.home .tile small,.home .play small{font-size:.9375rem;color:var(--d-dim)}
  .home .play{flex:2.1;min-width:0;padding:8px 10px 8px ${INSET};display:flex;align-items:center;gap:4px}.home .play .w{flex:1;min-width:0}.home .play .w>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.home .play b{font-weight:600}.home .play small .sg-i{width:16px;height:16px;margin-right:6px;vertical-align:-3px}.home .play small .sg-i.lit{color:var(--d-lit)}
  .home :is(.state,.grp){container-type:inline-size;flex:none;display:flex;flex-direction:column;gap:12px}.home :is(.state,.grp) .card{padding:0 ${INSET} 4px}.home .head{padding:14px 0 7px}.home .head h1{margin:0;font-size:1.375rem;font-weight:600;line-height:1.2;text-wrap:balance}.home .head p{margin:2px 0 0;font-size:.9375rem;color:var(--d-dim)}
  .home .row{display:flex;align-items:center;gap:12px;min-height:49px;width:100%;box-sizing:border-box;padding:4px 0;margin:0;border:0;border-top:1px solid var(--d-line);background:none;color:inherit;font:inherit;text-align:left}
  .home .row>.sg-i{color:var(--d-dim)}.home .row .n{flex:1;min-width:min-content;font-weight:500;overflow-wrap:break-word}.home .row .v{min-width:0;color:var(--d-dim);font-size:.9375rem;text-align:right}.home .row>.sg-i.ok{width:20px;height:20px;color:var(--d-ok)}.home .row>.sg-i.fine{color:var(--d-ok)}.home .row>.sg-i.lit{color:var(--d-lit)}
  .home .rest .row:first-child{border-top:0}.home .row.all .n{flex:none}.home .row.all .v{flex:1}
  .home .act{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;min-height:60px;border-top:1px solid var(--d-line)}.home .act .btn{margin:7px 0 7px auto}.home .act .more{flex:1;min-width:min-content;max-width:100%;display:flex;align-items:center;gap:12px;min-height:56px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}
  .home .act .btn{max-width:100%}.home .act .look{flex:none;width:48px;height:48px;margin-right:-8px;display:grid;place-items:center;padding:0;border:0;border-radius:14px;background:none;color:var(--d-text)}.home .act.alert .look .sg-i{color:inherit}.home .act .look[aria-pressed=true]{background:var(--d-inset);box-shadow:inset 0 0 0 2px var(--d-text)}.home .act .look+.btn{margin-left:0}.home .act .more>.sg-i{color:var(--d-dim)}.home .act .more span{min-width:0}.home .act b{display:block;font-weight:500;overflow-wrap:break-word}.home .act small{display:block;font-size:.9375rem;color:var(--d-dim)}.home .act.see .more>.sg-i:first-child{color:var(--d-lit)}.home .act.alert .sg-i,.home .act.alert small{color:var(--d-alert)}
  .home .people{flex:none;padding:10px 8px;display:flex}.home .people:empty{display:none}.home .who{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;font-size:.9375rem}.home .who>*{max-width:100%;overflow:hidden;text-overflow:ellipsis}
  .home .who .pp{border:2px solid var(--d-text)}.home .who.away .pp{border:2px dashed var(--d-edge)}
  .home .who b{font-weight:500}.home .who small{font-size:.9375rem;color:var(--d-dim)}
  .home .cam{flex:1 1 88px;min-height:56px;max-height:260px;position:relative;padding:0;border:0;border-radius:20px;overflow:hidden;background:var(--d-inset);color:var(--d-dim);font:inherit}.home .cam[hidden],.home.tight .cam,.home.tighter .people{display:none}.home.snug .right .row{min-height:45px}
  .home .cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.home .cam img:not([src]){display:none}.home .cam .c{position:absolute;left:10px;bottom:10px;background:rgba(18,18,18,.86);color:#ecebe8;border-radius:10px;padding:3px 9px;font-size:.9375rem}
  .lost .home .house,.lost .home .cam img,.lost .home .play svg,.lost .home .row>svg,.lost .home .act svg{opacity:.55}.home .head h1:focus{outline:3px solid var(--d-main);outline-offset:2px;border-radius:4px}
  .narrow .home{display:flex;flex-direction:column;gap:12px;height:auto;min-height:100%}.narrow .home .left,.narrow .home .right{display:contents}.narrow .home .time .k,.narrow .home .time .d{display:none}.narrow .home .time{order:1;min-height:24px}
  .narrow .home .house{order:3;flex:none;height:min(calc((var(--d-w,390px) - 32px)*1.3333),calc(var(--d-h,800px)*.64),calc(var(--d-h,800px) - 300px));min-height:260px;max-height:none}.narrow .home .state{order:4}.narrow .home .agenda{order:5}.narrow .home .people{order:6}.narrow .home .cam{order:7;flex:none;height:200px}.narrow .home .tiles{order:8;flex:none;max-height:none;flex-wrap:wrap}.narrow .home .play{flex:1 0 100%;box-sizing:border-box}.narrow .home .tile,.low .home .tile{min-width:min-content}
  /* on a phone what has to be done goes first, then the house, then the rest: the house is seen without scrolling */
  .narrow:not(.big) .home:is([data-tone=todo],[data-tone=silent],[data-tone=lost]) .state{display:contents}.narrow .home .state>.card{order:2}.narrow .home .state>.rest{order:4;margin-top:0}.narrow.big .home .state{order:2}
  .narrow .home[data-bare] .house{order:5;height:auto;min-height:0}.narrow .home .house>.none{padding:20px 16px}
  .home .hides{flex:none;padding:14px 16px}.home .hides:empty{display:none}.home .hides b{display:block;font-weight:600}.home .hides p{margin:2px 0 0;font-size:.9375rem;color:var(--d-dim)}.home .hides .btn{margin-top:10px}.narrow .home .hides{order:5}
  .home .pick{flex:none;display:flex;align-items:center;justify-content:center;gap:10px;min-height:48px}.home .pick .sg-i{color:var(--d-dim)}.narrow .home .pick{order:9}.home.soon{visibility:hidden}
  @container (max-width:17rem){.home .row{flex-wrap:wrap;gap:0 12px}.home .row .n,.home .row.all .n{flex:1 1 calc(100% - 34px)}.home .row .v{flex:1;padding-left:34px;text-align:left}}   /* large text on a phone: the value below the name */
  .low .home{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;padding:8px 12px}.low .home .time{min-height:28px}.low .home .time .k,.low .home .time .d{display:none}.low .home .house{flex:none;height:calc(100% - 40px);min-height:160px;max-height:none}.low .home .tiles{flex:none;max-height:none;flex-wrap:wrap}.low .home .play{flex:1 0 100%;box-sizing:border-box}
`;

// ---------- what an account has chosen ----------
export const OWN_KEY = "windowlit_home";
const SOON_MS = 1500, KEPT = "windowlit-home:";
/** A saved choice, or null when there is none that can be read: then Home is as it is for everyone. */
export function choiceOf(v) {
  const l = v && Array.isArray(v.items) ? v.items : null; if (!l) return null; const seen = new Set();
  return l.map((x) => (typeof x === "string" ? { id: x } : x && typeof x.id === "string" ? { id: x.id, ...(typeof x.name === "string" && x.name ? { name: x.name } : {}) } : null)).filter((x) => x && x.id && !seen.has(x.id) && seen.add(x.id));
}
export const kept = (id) => { try { return choiceOf(JSON.parse(localStorage.getItem(KEPT + id) || "null")); } catch (e) { return null; } };
export const keep = (id, l) => { try { if (l) localStorage.setItem(KEPT + id, JSON.stringify({ v: 1, items: l })); else if (localStorage.getItem(KEPT + id)) localStorage.removeItem(KEPT + id); } catch (e) { /* asked for again the next time */ } };

const key = (b) => (b && b.dataset ? ["act", "e", "more", "go", "eve", "tell", "visit", "at", "away", "own", "id", "hides", "look"].map((n) => b.dataset[n]).join() : "");   // which button it is, whatever row it has been moved to
const OFF = ' aria-disabled="true"';
export const row = (r, h, lost) => { const inner = `${icon(r.icon, { cls: r.lit ? "lit" : r.fine ? "fine" : "" })}<span class="n">${esc(r.name)}</span><span class="v">${phrases(r.value)}</span>${r.ok ? icon("trestle", { cls: "ok" }) : r.go || r.eve || r.act || r.ent || r.tell ? nextArrow() : ""}`;
  return r.go || r.eve || r.act || r.ent || r.tell ? `<button type="button" class="row" data-id="${esc(r.id)}" ${r.act ? `data-act="${r.act}" aria-haspopup="dialog"` : r.go ? `data-go="${r.go}"` : r.eve ? `data-eve="${r.eve}" aria-haspopup="dialog"` : r.tell ? `data-tell="${esc(r.tell)}"` : `data-more="${esc(r.ent)}"`}${lost && !r.go ? OFF : ""}>${inner}</button>` : `<div class="row${r.id === "rest" ? " all" : ""}">${inner}</div>`; };
/** head: the headline just above. What it already says is not said once more in the first row: there only what is new is left. */
const act = (r, h, lost, head = "") => { const said = !!r.text && !!r.name && head.toLowerCase().includes(r.name.toLowerCase()); return `<div class="act ${r.tone || "see"}">${r.still ? `<div class="more">` : `<button type="button" class="more" data-more="${esc(r.ent)}"${said ? ` aria-label="${esc(r.name)}: ${esc(r.text)}"` : ""}${lost ? OFF : ""}>`}${icon(r.icon)}<span>${said ? "" : `<b>${esc(r.name)}</b>`}${r.text ? `<small>${esc(r.text)}</small>` : ""}</span></${r.still ? "div" : "button"}>${r.look && !lost ? `<button type="button" class="look" data-look="${esc(r.look)}" data-e="${esc(r.ent)}" aria-pressed="${!!r.seen}" title="${esc(t(h, "Show in the house"))}" aria-label="${esc(t(h, "Show in the house"))}: ${esc(r.name)}">${icon("eye")}</button>` : ""}${r.button ? `<button type="button" class="btn${r.button.primary ? " main" : ""}" data-act="${r.button.act}"${r.button.act === "code" ? ' aria-haspopup="dialog"' : ""} data-e="${esc(r.ent)}" aria-label="${esc(r.button.label)}: ${esc(r.name)}"${r.busy ? OFF + ' aria-busy="true"' : lost ? OFF : ""}>${esc(r.button.label)}</button>` : ""}</div>`; };

/** The state card(s): the headline first, then what needs someone, then what is fine. lamps: from lampSum(), a number (those lit in the rooms), or null while the rooms are not known. eve: the row that follows the day (dashboard-evening.js), always just below the lamps. mine: the rows of a Home of one's own (dashboard-own.js), as markup; what needs someone is shown whatever they chose. */
export function stateHtml(h, s, lamps, lost = "", eve = null, mine = null) {
  const L = typeof lamps === "number" ? lampsFrom(h, lamps) : lamps, lamp = lampRow(h, L), day = [].concat(eve || []), runs = s.extra.filter(isRunning), extra = s.extra.filter((r) => !isRunning(r));   // what runs has a time that counts down: it goes first, and is gone when it is done
  const head = (a, b) => `<div class="head" role="status"><h1 tabindex="-1">${esc(a)}</h1>${b ? `<p>${esc(b)}</p>` : ""}</div>`;
  if (mine !== null) { const top = lost ? head(t(h, "No connection to Home Assistant"), t(h, "This is how it was {k}. The buttons work again when the connection is back.", { k: lost })) : head(s.title, s.under);
    return s.urgent.length || lost ? `<div class="card">${top}${s.urgent.map((r, i) => act(r, h, !!lost, i || lost ? "" : s.title)).join("")}</div><div class="card rest">${mine}</div>` : `<div class="card">${top}${mine}</div>`; }
  if (lost) return `<div class="card">${head(t(h, "No connection to Home Assistant"), t(h, "This is how it was {k}. The buttons work again when the connection is back.", { k: lost }))}${s.urgent.map((r) => act(r, h, true)).join("")}</div><div class="card rest">${[...runs, ...s.calm.map((r) => ({ ...r, ok: false, fine: false })), lamp, ...extra].map((r) => row(r, h, true)).join("")}</div>`;
  const top = head(s.title, s.under);
  if (s.tone === "todo") { const rest = extra.map((r) => (r.icon === "parcel" ? r.name + ": " + r.value : r.name + " " + r.value.toLowerCase())).join(", ");
    return `<div class="card">${top}${s.urgent.map((r, i) => act(r, h, false, i ? "" : s.title)).join("")}</div><div class="card rest">${[...runs, lamp, ...day].map((r) => row(r, h)).join("")}${s.calm.length && s.calm.every((r) => r.ok) && !s.urgent.some((r) => r.id === "alarm" || r.kind === "alarm") ? row({ id: "rest", icon: "trestle", fine: true, name: t(h, "The rest is calm"), value: rest }, h) : [...s.calm, ...extra].map((r) => row(r, h)).join("")}</div>`; }
  return `<div class="card">${top}${s.urgent.map((r, i) => act(r, h, false, i ? "" : s.title)).join("")}${s.urgent.length ? `</div><div class="card rest">` : ""}${[...runs, ...s.calm, lamp, ...day, ...extra, ...(s.urgent.length || !s.tasks ? [] : [s.tasks])].map((r) => row(r, h)).join("")}</div>`;
}

const isRunning = (r) => String(r.id).startsWith("left:");   // from machines() in dashboard-state.js
/** The rows of the state card by name, so that they can be chosen one at a time. */
export function rowsOf(s, lamp, day = []) {
  const is = (ik) => s.extra.filter((r) => r.icon === ik), id = (k) => s.calm.filter((r) => r.id === k);
  return { running: s.extra.filter(isRunning), locks: id("locks"), doors: id("doors"), lights: [lamp], day, bins: is("bin"), parcels: is("parcel"), tasks: [...s.extra.filter((r) => r.id === "tasks"), ...(s.urgent.length || !s.tasks ? [] : [s.tasks])] };
}
export const lampRow = (h, L) => ({ id: "lamps", icon: "lampItem", lit: !!L && L.on + L.out + L.other > 0, name: t(h, "Lights"), value: L ? lampWords(h, L, true) : "–", go: "lighting" });

/** only: "music", "bus" or "power" one at a time, for a Home of one's own. */
export function tilesHtml(h, c, now, lost = 0, only = null) {
  if (only) { const one = (k) => tilesHtml(h, { media: [], ...(k === "music" ? { media: c.media } : k === "bus" ? { bus: c.bus } : { energy: c.energy }), hides: c.hides }, now, lost); return only.map(one).join(""); }
  const tile = (ik, name, a, b, act = "") => `<${act ? `button type="button" data-act="${act}"${lost ? OFF : ""}` : "div"} class="card tile"><span class="n">${icon(ik)}${esc(name)}${act ? nextArrow() : ""}</span><b>${esc(a)}</b><small>${esc(b)}</small></${act ? "button" : "div"}>`, p = player(h, c);
  const btn = (a, ik, label, on, bg = "") => (on ? `<button type="button" class="round${bg}" data-act="${a}" data-e="${esc(p.ent)}" aria-label="${esc(label)}"${lost ? OFF : ""}>${icon(ik)}</button>` : "");
  const there = entries(c.media).filter((x) => h.states[x.entity]), silent = there.length > 0 && there.every((x) => dead(h, x.entity));
  // The button for more rooms is there also while nothing plays: then for the first speaker that answers.
  const at = p ? p.ent : (there.find((x) => !dead(h, x.entity)) || {}).entity, many = at && manyRooms(h.liveHome || h, at) ? `<button type="button" class="round" data-act="rooms" data-e="${esc(at)}" aria-haspopup="dialog" aria-label="${esc(t(h, "Play in more rooms"))}" title="${esc(t(h, "Play in more rooms"))}"${lost ? OFF : ""}>${icon("rooms")}</button>` : "";
  const play = !entries1(c.media) && !(p && p.playing) ? "" : p ? `<div class="card play"><span class="w"><small>${pic("music", p.playing ? "lit" : "")}${esc(p.room)}</small><b>${esc(p.title)}</b><small>${esc(p.artist)}</small></span>${btn("previous", "previous", t(h, "Previous track"), p.previous)}${btn("play", p.playing ? "pause" : "play", t(h, p.playing ? "Pause" : "Play"), p.pause, " fill")}${btn("next", "next", t(h, "Next track"), p.next)}${many}</div>`
    : `<div class="card play"><span class="w"><small>${esc(t(h, "Music"))}</small><b>${esc(t(h, silent ? "Not responding" : "Nothing is playing"))}</b></span>${many}</div>`;
  const b = c.bus && departures(h, c.bus, now), e = c.energy || {}, power = entry(e.power), cost = entry(e.cost);
  return play + (b ? tile("bus", c.bus.name || t(h, "Bus"), b.now, b.then) : "") + (power ? tile("lightning", t(h, "Power now"), dead(h, power.entity) ? t(h, "Not responding") : number(h, power.entity), cost && !dead(h, cost.entity) ? t(h, "{v} in {m}", { v: number(h, cost.entity), m: dateText(h, now, { month: "short" }).replace(".", "") }) : "", c.hides ? "" : "electricity") : "");
}
const entries1 = (m) => !!(m && (Array.isArray(m) ? m.length : 1));

export const peopleHtml = (h, c) => people(h, c).map((p) => `<div class="who${p.home ? "" : " away"}">${pictureHtml(h, p.id, { name: p.name, size: 44, beside: true, icon: p.car ? "car" : undefined })}<b>${esc(p.name)}</b><small>${esc(p.text)}</small></div>`).join("");

/** What the settings of the dashboard show or hide on the picture of the house: house: { image: { lamp_dots: false } }. */
export const ON_HOUSE = ["lamp_dots", "room_signs"];
export function houseConfig(c) {
  const own = c.house || {}, image = { aspect: "fill", fit: "contain", names: false, weather_chip: false, weather: false, effects: "off", room_sheet: "picture", hide: ["people", "climate", "warnings", "latest_event", "names_button", "zoom_buttons", "lamp_button"], ...own.image };
  for (const k of ON_HOUSE) if (typeof image[k] === "boolean") { const l = (image.hide === "all" ? ON_PICTURE : [].concat(image.hide || [])).filter((x) => x !== k); image.hide = image[k] ? l : [...l, k]; delete image[k]; }   // chosen in the settings of the dashboard
  if (c.hides) image.hide = [...new Set([...[].concat(image.hide || []), "open_3d", "people", "latest_event", "warnings", "car"])];   // guest mode, whatever the settings say
  return { title: "", layout: "image_only", ...(/^(light|dark)$/.test(c.theme) ? { theme: c.theme } : {}), ...(c.look ? { look: c.look } : {}), ...own, image, ...(c.view3d ? { footer: { view3d: c.view3d } } : {}) };
}

/** What a silent lock or door said last. The recorder knows; without it the row says since when there has been no answer. */
export async function lastWords(h, ents, now = Date.now()) {
  const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - WEEK).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ents, minimal_response: true, no_attributes: true, significant_changes_only: false }), out = new Map();
  for (const e of ents) { const l = (r && r[e]) || []; for (let i = l.length - 1; i >= 0; i--) { const s = l[i].s; if (s === "unavailable" || s === "unknown" || s === undefined) continue; const next = l[i + 1] || l[i]; out.set(e, { state: s, at: (next.lu || next.lc) * 1000 }); break; } }
  return out;
}

// On a screen with three dots to a pixel the house asks for its largest picture, and a home may only have the smaller one. The card takes that for a house without pictures,
// so the answer is stopped here once and the smaller one is asked for. If that is missing too the card hears of it.
const smaller = (root) => root && root.addEventListener("error", (ev) => { const i = ev.target; if (!i || i.nodeName !== "IMG" || !i.hasAttribute("srcset")) return; ev.stopPropagation(); i.removeAttribute("srcset"); }, true);

export class HomeView {
  constructor(card) {
    this.card = card; this.last = new Map(); this.pending = new Map(); this.asked = new Set(); this.html = {}; this.few = new Few(card.config, card.seen); this.split = new Split(); this.agenda = new Agenda(card.config, () => card.redraw());
    const el = this.el = document.createElement("div"); el.className = "home";
    el.innerHTML = `<div class="left"><div class="time"></div><div class="house"></div><div class="modes"></div><div class="clean"></div><div class="agenda"></div><div class="tiles"></div></div><div class="right"><div class="back"></div><div class="state"></div><div class="visit"></div><div class="card people"></div><div class="card hides"></div><button type="button" class="cam" aria-label="${esc(t(card.hass, "Camera"))}" hidden><img alt=""><span class="c"></span></button></div>`;
    this.$ = (s) => el.querySelector(s);
    // The rows are reused, so a button can become another row's while a finger is on it: such a press is not meant for what stands there now.
    for (const ev of ["pointerdown", "keydown"]) el.addEventListener(ev, () => this.modeRest(), { passive: true });
    el.addEventListener("pointerdown", (ev) => { this.down = key(ev.target.closest("button")); });
    el.addEventListener("click", (ev) => { const d = this.down; this.down = null; if (d && ev.detail !== 0 && d !== key(ev.target.closest("button"))) return; this.click(ev); });
    const cam = this.$(".cam img"); this.cam = cam;
  }
  /** Says it at the bottom of the screen, or in the sheet when one lies above it. */
  say(text, undo) { if (this.own && this.own.open) return this.own.tell(text, undo); return this.evening && this.evening.open ? this.evening.tell(text, undo) : this.card.say(text, undo); }
  async start() { await this.load(); }
  /** Fetches the house. It is asked for again by a press, and by itself when the contact is back. */
  async load() {
    if (this.house || this.loading) return; this.loading = true; this.failed = false;
    try { await import("./quick-card.js"); await customElements.whenDefined(HOUSE); } catch (e) { console.error("windowlit dashboard:", e); this.failed = true; this.loading = false; this.$(".house").innerHTML = this.againHtml("The house could not be loaded"); return this.card.redraw(); }
    // The house is told its width before it asks for its first picture: else it guesses 640, and a phone fetches a larger one than it shows.
    this.loading = false; this.$(".house").replaceChildren(); const k = this.house = document.createElement(HOUSE); k.hides = () => this.card.hides; k.setConfig(houseConfig(this.card.config)); k._width ||= this.$(".house").clientWidth || 320; if (this.card.hass) k.hass = this.card.hass; this.$(".house").append(k); smaller(k.shadowRoot);
    this.cancelHouseDraws(); this.askOutside();
    if (this.card.isConnected !== false) this.houseDraws = [400, 1500, 4000].map((ms) => setTimeout(() => this.card.redraw(), ms));   // the house reads its rooms after it is drawn: then the number of lit lamps is known
    this.card.redraw();
  }
  /** The lamps outside in the picture of the plot. A slow start may give no answer in time, and the lit ones would then be said to be elsewhere until the page is loaded again: it is asked for again, a few times. */
  askOutside(left = 3) {
    return drawnOutside(this.card, () => this.house).then((l) => {
      this.card.drawn = l; this.outsideKnown = true; this.card.redraw();
      if (!l.length && !this.card.plotLamps && !this.card.config.outdoor && left > 0 && this.card.isConnected !== false) (this.houseDraws ||= []).push(setTimeout(() => this.askOutside(left - 1), 10000));
    });
  }
  againHtml(s) { const h = this.card.hass; return `<div class="wait"><p>${esc(t(h, s))}</p><button type="button" class="btn" data-again>${esc(t(h, "Try again"))}</button></div>`; }
  // Some browsers remember that a file could not be fetched. Then only a new page helps.
  async again() { await this.load(); if (this.failed && !this.card.lost) location.reload?.(); }
  // ---------- a Home of one's own, on the phone (dashboard-own.js) ----------
  // The choice belongs to the account in Home Assistant (frontend/set_user_data, which every user may write for themselves), so it is there on the next phone as well. The last answer is
  // kept in the browser, one for each account, so that Home does not change shape a moment after it was opened. Without a choice nothing more is fetched. A tablet on the wall never asks.
  /** Who is looking. True when that has changed: nothing of the last one's stays. */
  whose(h) {
    const id = (this.card.phone && (h.user || {}).id) || ""; if (id === this.uid) return false; const had = this.uid !== undefined; this.uid = id; this.asked0 = 0; if (this.own) this.own.leave(); this.choice = id ? kept(id) : null;
    if (this.choice) this.fetchOwn(true); return had;
  }
  async askOwn(h) {
    const id = this.uid; if (!id || !h.callWS || this.card.lost || (this.asked0 && this.asked0 >= Math.max(this.card.shown || 0, this.woken || 0, this.since0 || 0)) || (this.own && this.own.busy)) return; this.asked0 = Date.now() + 1;
    let v; try { v = await h.callWS({ type: "frontend/get_user_data", key: OWN_KEY }); } catch (e) { return; }   // what was known last stays, else Home is as it is for everyone
    if (id !== this.uid || (this.own && this.own.busy)) return; const c = choiceOf(v && v.value); keep(id, c); if (JSON.stringify(c) === JSON.stringify(this.choice)) return; this.choice = c; if (c) await this.fetchOwn(); this.card.redraw();
  }
  /** wait: Home is not shown in the common order first, for a second and a half at most. */
  fetchOwn(wait = false) {
    if (this.own) return Promise.resolve(this.own); if (wait) { this.el.classList.add("soon"); setTimeout(() => this.el.classList.remove("soon"), SOON_MS); }
    return (this.owning ||= import("./dashboard-own.js").then((m) => { const st = document.createElement("style"); st.textContent = m.CSS; this.el.prepend(st); return (this.own = m.open(this)); }).catch((e) => { this.owning = null; console.error("windowlit dashboard:", e); return null; }).then((o) => { this.el.classList.remove("soon"); this.card.redraw(); return o; }));
  }
  async pick() { const o = await this.fetchOwn(); if (o) o.show(); else this.say(t(this.card.hass, "The view could not be loaded")); }
  /** The button for it lies last, and only on a phone whose account is known. */
  pickButton(h, lost) {
    const on = !!this.uid && !this.card.hides, d = this.card.shadowRoot && this.card.shadowRoot.querySelector(".dash"), at = d && d.classList.contains("low") && !this.el.classList.contains("mine-on") ? this.$(".right") : this.el; let b = this.pickEl; if (!on) { if (b) b.remove(); return; }
    const x = `<button type="button" class="btn pick" data-own="pick" aria-haspopup="dialog">${icon("pencil")}<span>${esc(t(h, "Choose what is on Home"))}</span></button>`;
    if (!b || x !== this.pickX) { const d0 = document.createElement("div"); d0.innerHTML = x; if (b) b.remove(); b = this.pickEl = d0.firstChild; this.pickX = x; } if (b.parentNode !== at) at.append(b); if (lost) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
  }
  /** Guest mode says what it does, and what it does not do. */
  hidesHtml(h) {
    const k = this.card.mode, all = !this.card.hides; if (!k) return ""; const title = t(h, k === "sitter" ? "Babysitter mode is on" : "Guest mode is on");
    return `<b>${esc(title)}</b><p>${esc(t(h, all ? "Everything is still shown here, because you live here." : k === "sitter" ? "Cameras, calendars, people and history are not shown, and the locks cannot be changed here. This hides them but does not protect them: Home Assistant can still be opened on this screen." : "Locks, cameras, calendars, people and history are not shown. This hides them but does not protect them: Home Assistant can still be opened on this screen."))}</p>${this.card.mine ? `<button type="button" class="btn" data-hides="${all ? "" : "1"}">${esc(t(h, all ? "Hide it here too" : "Show everything here"))}</button>` : ""}`;
  }
  show() { if (this.card.wantFocus) { this.card.wantFocus = ""; this.$("[data-act=electricity]")?.focus(); } this.woken = Date.now(); this.late = 0; this.snap(); clearInterval(this.camT); this.camT = setInterval(() => this.beat(), CAMERA_MS); }
  /** Under the picture: what it is used for. A home without lamps, machines and a robot for its rooms has nothing to choose between. */
  modesOf(h) { const k = this.house; return !k ? [] : [...((this.list || []).some((l) => l.total) ? ["lights"] : []), ...(machinesIn(h, k.rooms || []).size ? ["machines"] : []), ...(this.cleanable(h).size ? ["clean"] : [])]; }
  /** The rooms that a robot can be sent to. Which room of the robot's map is which area is asked for when Home comes up and then now and then: it is set once, in Home Assistant. */
  cleanable(h) {
    const ids = roomRobots(h), R = this.house && this.house.rooms, now = Date.now(), none = this.noRooms ||= new Map(); if (!ids.length || !R) return none;
    if (!this.card.lost && !(now - this.mapsAt < MAPS_MS)) { this.mapsAt = now; readVacuumMaps(h).then((m) => { if (JSON.stringify(m) === JSON.stringify(this.maps || {})) return; this.maps = m; this.card.redraw(); }); }
    const seen = [R, this.maps, h.entities, h.devices, h.areas, h.services, ...ids.map((e) => h.states[e])], c = this.canClean; if (c && c.seen.length === seen.length && c.seen.every((x, i) => x === seen[i])) return c.by;
    return (this.canClean = { seen, by: cleanRooms(h, R, this.maps || {}) }).by;
  }
  drawClean() { const k = this.house, on = !!this.cleaner && !!k && k.houseMode === "clean"; if (on) { this.cleaner.read(); k.cleaning = this.cleaner.state(); } this.stay(this.$(".clean"), () => this.put(".clean", on ? this.cleaner.html() : ""), () => this.$(".modes [aria-pressed=true]") || this.$("h1")); }
  modesHtml(h, own, lost) {
    const has = own || this.bare ? [] : this.modesOf(this.card.hass), end = this.at && this.at.wide ? this.full.menuEnd(h, this.at, this.card.shut) : ""; if (!has.length) return end;
    return `<div role="group" aria-label="${esc(t(h, "The house"))}" style="display:contents">${[["", "home", "Home"], ["lights", "lightBulb", "Lights"], ["machines", "laundry", "Machines"], ["clean", "robot", "Clean"]].filter(([m]) => !m || has.includes(m)).map(([m, i, n]) => `<button type="button" data-mode="${m}" aria-pressed="${this.house.houseMode === m}"${lost ? ' aria-disabled="true"' : ""}>${icon(i)}<span>${esc(menuWord(h, n))}</span></button>`).join("")}</div>${end}`;
  }
  /** Home as a full picture (dashboard-full.js), where it is chosen. Until it has come Home stands as the overview. */
  layout(h, s, want, must) {
    if (want && !this.full && !this.fulling) this.fulling = import("./dashboard-full.js").then((m) => { const st = document.createElement("style"); st.textContent = m.CSS; this.el.append(st); this.full = m; if (!this.el.hidden) this.card.redraw(); }).catch((e) => { console.error("windowlit dashboard:", e); });
    if (!this.full) return; this.at = this.full.shape(this, want, must); this.full.chip(this, h, this.at, s);
  }
  /** The choice is for the one who stands there: after two minutes without a touch the house is as always again. */
  setMode(m) {
    const k = this.house; if (!k) return; clearTimeout(this.modeT);
    k.pressRoom ||= (id) => { this.modeRest(); if (k.houseMode === "clean") return this.cleaner ? this.cleaner.press(id) : true; if (this.lights) return this.lights.press(k.rooms || [], id); this.modeLib?.then(() => this.lights?.press(k.rooms || [], id)); return true; };
    k.dimRoom ||= (id, pct) => { this.modeRest(); const go = () => this.lights?.dim(k.rooms || [], id, pct); if (this.lights) go(); else this.modeLib?.then(go); };
    if (this.cleaner && m !== "clean") this.cleaner.clear(); k.houseMode = m; this.drawClean(); if (this.html[".modes"]) this.put(".modes", this.modesHtml(this.card.hass, false, !!this.card.lost)); if (!k.houseMode) return;
    this.modeRest(); if (m === "clean" && !this.cleaner) import("./dashboard-clean.js").then((x) => { this.cleaner ||= new x.HouseClean({ hass: () => this.card.hass, hides: () => this.card.hides, lost: () => !!this.card.lost, can: () => this.cleanable(this.card.hass), rooms: () => k.rooms || [], say: (s) => this.say(s), redraw: () => { this.drawClean(); if (k.houseMode === "clean") k.hass = this.card.hass; } }); this.cleaner.on.redraw(); }).catch((e) => { console.error("windowlit dashboard:", e); this.setMode(""); });
    if (m === "lights" && !this.lights) this.modeLib = import("./dashboard-mode.js").then((x) => { this.lights ||= new x.HouseLights({ hass: () => this.card.hass, hides: () => this.card.hides, lost: () => !!this.card.lost, say: (s, undo) => this.say(s, undo), redraw: () => { if (k.houseMode === "lights") this.lights.read(this.card.hass, k.rooms || []); } }); }).catch((e) => { console.error("windowlit dashboard:", e); this.setMode(""); });
  }
  /** To the room of what needs somebody, and back with a second press. After two minutes the whole house is shown again. */
  look(id) {
    const k = this.house; if (!k || !k.lookAt) return; clearTimeout(this.lookT); if (k.houseMode) this.setMode(""); const to = k.lookingAt === id ? "" : id; if (!k.lookAt(to)) return;
    if (to) { this.lookT = setTimeout(() => { if (k.lookingAt === to) { k.lookAt(""); this.card.redraw(); } }, MODE_MS); this.$(".house").scrollIntoView?.({ block: "nearest" }); } this.card.redraw();
  }
  modeRest() { clearTimeout(this.modeT); if (this.house && this.house.houseMode) this.modeT = setTimeout(() => (this.house.sheetOpen ? this.modeRest() : this.setMode("")), MODE_MS); }
  cancelHouseDraws() { for (const id of this.houseDraws || []) clearTimeout(id); this.houseDraws = null; }
  hide() { if (this.card.isConnected === false) this.cancelHouseDraws(); this.setMode(""); clearTimeout(this.lookT); if (this.house && this.house.lookingAt) this.house.lookAt(""); if (this.full) this.full.leave(this); clearInterval(this.camT); if (this.own) this.own.close(); if (this.evening) this.evening.hide(); if (this.back) this.back.hide(); if (this.many) this.many.close(); }
  /** What has happened while you were away (dashboard-away.js): fetched only when the account is a person's. A wall tablet does not know who is looking. */
  welcome(h, minute) {
    if (this.back || this.backing || this.card.config.away === false || this.card.preview || this.nobody === minute) return; this.nobody = minute; if (!resident(h)) return;
    this.backing = true; import("./dashboard-away.js").then((m) => { const st = document.createElement("style"); st.textContent = m.CSS; this.el.prepend(st); this.back = m.open({ card: this.card, el: this.el, lamps: () => (this.house && this.house.rooms ? this.list : this.bare ? [] : null), stay: (...a) => this.stay(...a) }); this.card.redraw(); }).catch((e) => console.error("windowlit dashboard:", e));
  }
  // Every ten seconds while someone is there, once a minute when nobody has touched the page for five minutes: the wall is alone most of the day.
  beat() {
    const now = Date.now(); if (this.snapping) { if (++this.late < 2) return; this.unanswered(); }   // twenty seconds without a picture or a no
    if (now - Math.max(this.woken || 0, this.card.touched || 0) > AWAKE_MS && now - (this.askedAt || 0) < REST_MS - 500) return; this.snap();
  }

  /** The lamps outside, by the setting, the picture of the plot and the areas. */
  outside(h, rooms) {
    return this.split.out(h, rooms, this.card.config.outdoor, this.card.drawn);
  }
  /** The rain on its way, thunder close by and the northern lights: one row, and only when there is something to say. */
  sky(h) {
    askRain(h, () => { this.skyAt = 0; this.card.redraw(); }); const now = Date.now(), l = now - (this.skyAt || 0) < 1e4 ? this.skyNow : ((this.skyAt = now), (this.skyNow = skyLines(h))); if (!l.length) return l;
    return skyRow(h, l, l.some((r) => r.id === "aurora") && this.litOutside(h).length > 0);
  }
  litOutside(h) { const R = this.house && this.house.rooms; return R ? [...this.outside(h, R)].filter((e) => h.states[e]?.state === "on") : []; }
  put(sel, html) { if (this.html[sel] === html) return; this.html[sel] = html; morph(this.$(sel), html); }
  // Worked out only when something in the house has changed: a power reading has nothing to do with the lamps.
  lamps(h, changed) {
    const R = this.house && this.house.rooms; if (!R) return this.bare ? lampsAll(h) : null; if (!changed && this.sum && this.sumOf === R) return this.sum;
    const out = this.outside(h, R); this.sumOf = R; this.list = rows(h, R, out, this.split); return (this.sum = lampSum(h, this.list, out, this.split.C.ids("light")));
  }
  draw(full, lost, force = true) {
    if (this.whose(full)) force = true; const c = this.card.config, now = Date.now(), lang = loc(full), f = this.few.take(this.card.eyes || full, now), h = f.h, minute = Math.floor(now / 6e4), sheet = this.house && this.house._sheet;
    if (this.house && !lost && (f.house || sheet || force || ["machines", "clean"].includes(this.house.houseMode))) { if (this.house.houseMode === "clean") this.drawClean(); this.house.hass = full; }   // an open room shows more than the picture does: then it follows everything
    if (lost) this.cut = true; else if (this.cut) { this.cut = false; this.since0 = now; this.agenda.stale(); if (this.failed) this.load(); }
    if (!lost) { this.agenda.ask(full, now); this.askOwn(full); }
    // Few omits water heaters. Watch the actual thermostats as well.
    const source = this.card.eyes || full, showBaths = !lost && !this.card.hides && !this.card.mode;
    if (showBaths && this.baths?.changed(source)) force = true;
    if (!force && !f.own && !f.house && minute === this.minute) return;
    if (!showBaths) this.baths = null;
    else if (!this.baths || force || minute !== this.minute) {
      this.baths ||= new BathRows();
      this.water = this.baths.rows(source, this.bathThings || [], now);
      if (!this.bathRead && full.callWS && Object.keys(source.states).some(id => /^(climate|water_heater)\./.test(id))) {
        this.bathRead = true;
        import("./quick-values.js").then(m => m.readPlaces(full)).then(({ things }) => {
          this.bathThings = things; this.baths = null; this.card.redraw();
        }).catch(() => { this.bathRead = false; });
      }
    }
    const all = force || f.own || minute !== this.minute || !this.state || [...this.pending.values()].some((p) => p.met(h)); this.minute = minute;   // else a lamp: only the picture and what is said about the lamps
    this.$(".house").inert = !!lost;
    for (const [e, p] of this.pending) if (p.met(h)) this.settle(e);
    const s = this.state = !all ? this.state : homeNow(h, c, { start: f.start, indoor: this.card.indoor, last: this.last, pending: this.pending, now, moved: (e) => sinceWhen(h, e, this.known ||= () => this.card.redraw(), now) });
    if (this.house && this.house.rooms && this.house.lookAt) for (const r of s.urgent) { const at = lost ? [] : marksIn(full, this.house.rooms, [r]); r.look = at.length === 1 ? at[0][0] : ""; r.seen = !!r.look && this.house.lookingAt === r.look; }   // about things in several rooms: each has its sign, and there is no one place to go to
    if (all) this.askLast(h, s); this.el.dataset.tone = lost ? "lost" : s.tone;
    this.nothing(full); const sum = this.lamps(full, f.house || force || sheet), open = this.evening && this.evening.open, rings = !!s.urgent[0] && s.urgent[0].id === "alarm", kind = lost || rings ? "" : periodAt(c, now), k = kind || open ? checkNow(h, c, { s, list: sum && this.list, sum, indoor: this.card.indoor, all: full }) : null;
    const dark = open && !lost && !rings && this.el.classList.contains("wide") ? goDark(k) : [], darkNow = dark.join();
    if ((all || darkNow !== (this.darkWas || "")) && this.house && this.house.rooms) { this.darkWas = darkNow; this.house.marks = lost ? [] : marksIn(full, this.house.rooms, s.urgent, dark); }   // with no contact nobody knows how it is there now
    const own = this.uid && this.choice && this.own ? this.own : null, day = lost ? eveningRow(h, kind, k) : [...this.sky(full), eveningRow(h, kind, k), ...(showBaths ? this.water : [])].filter(Boolean), said = lost ? clock(h, lost, now) : ""; if (own) own.draw({ h, full, s, sum, day, said, lost, now }); else { if (this.own) this.own.off(); this.stay(this.$(".state"), () => this.put(".state", stateHtml(h, s, sum, said, day))); }
    this.layout(h, s, layoutOf(c) === "picture" && !own && !this.bare, !!lost || rings);
    const modes = this.modesHtml(h, own, lost); if (this.house && this.house.houseMode && !modes.includes(`data-mode="${this.house.houseMode}"`)) this.setMode(""); this.put(".modes", modes); if (this.lights && this.house.houseMode === "lights") this.lights.read(full, this.house.rooms || []);
    this.pickButton(full, lost); this.stay(this.$(".hides"), () => this.put(".hides", this.hidesHtml(full)));
    if (open) { if (rings) this.evening.dialog.close(); else { this.check = { h, k, o: { lost, now, failed: this.failed } }; this.evening.draw(); } } else this.check = k && { h, k, o: { lost, now, failed: this.failed } };
    if (!lost) { this.welcome(full, minute); if (this.back) this.back.take(rings); } if (this.back) this.stay(this.$(".back"), () => this.put(".back", this.back.html(h, rings)));
    if (!all) return this.fit(); const bell = this.card.bell, visit = this.$(".visit"); this.stay(visit, () => this.put(".visit", bell ? bell.html(h, now) : "")); if (bell) bell.pictures(visit);
    const temps = temperatures(h, c).map((x) => `<span class="v">${icon(x.icon)}<span><b>${esc(x.value)}</b> <i>${esc(x.label)}</i></span></span>`).join("");
    this.put(".time", `<b class="k">${esc(hhmm(h, now))}</b><span class="d">${esc(dateText(h, now, { weekday: "long", day: "numeric", month: "long" }))}</span><span class="temps">${temps}</span>`);
    this.put(".agenda", this.agenda.html(h, now)); this.put(".tiles", own ? "" : tilesHtml(h, c, now, lost)); mount(this.card.shadowRoot, () => this.card.hass); this.put(".people", peopleHtml(h, c)); if (lost) this.$(".cam").setAttribute("aria-disabled", "true"); else this.$(".cam").removeAttribute("aria-disabled");
    const cam = entry(c.camera); this.$(".cam").hidden = !cam; if (cam && !this.cam.src && !this.snapping) this.snap(); this.fit();
  }
  // The state of the house and what has to be done go first: when they need the room, the camera gives up its place, and then the people, before anything has to be scrolled. While all is calm both stay. The rows sit closer before any of that, in every state.
  fit() {
    if (this.at && this.at.wide) { this.fitted = ""; return this.el.classList.remove("snug", "tight", "tighter"); }   // there the cards are scrolled
    const r = this.$(".right"), at = [r.clientHeight, r.clientWidth, this.html[".back"], this.html[".state"], this.html[".visit"], this.html[".people"]].join(); if (at === this.fitted) return; this.fitted = at;
    const over = () => r.scrollHeight > r.clientHeight + 1; this.el.classList.remove("snug", "tight", "tighter"); if (over()) this.el.classList.add("snug"); if (!this.state.urgent.length && !this.html[".visit"] && !this.html[".back"]) return; if (over()) this.el.classList.add("tight"); if (over()) this.el.classList.add("tighter");
  }
  // A new home has no picture yet. Then it says so, and leads to where it is made, instead of an empty frame.
  nothing(h) {
    this.guessed(h); const bare = !!(this.house && this.house.empty); if (bare === !!this.bare) return; this.bare = bare; this.el.toggleAttribute("data-bare", bare); this.house.hidden = bare; const box = this.$(".house"); box.querySelector(".none")?.remove(); if (!bare) return;
    const d = document.createElement("div"); d.innerHTML = this.noneHtml(h); box.append(d.firstChild);
  }
  /** Rooms out of the areas are not the home as it is: a line below them says so, and leads to where it is drawn. */
  guessed(h) {
    const on = !!(this.house && this.house.guess), box = this.$(".house"); if (on === !!this.guess) return; this.guess = on; box.classList.toggle("guess", on); box.querySelector(".hint")?.remove(); if (!on) return;
    const d = document.createElement("div"); d.className = "hint"; d.innerHTML = `<span>${esc(t(h, "The rooms come from your areas, not to scale"))}</span>${(h.user || {}).is_admin ? `<button type="button" class="btn" data-make>${esc(t(h, "Draw your home"))}</button>` : ""}`; box.append(d);
  }
  noneHtml(h) {
    const boss = !!(h.user || {}).is_admin; return `<div class="none">${icon("home")}<h2>${esc(t(h, "There is no picture of your home yet"))}</h2><p>${esc(t(h, boss ? "Draw the home or bring in a model in the 3D view. Then the rooms and their lamps can be seen and pressed here." : "An administrator can make it in the 3D view. Then the rooms and their lamps can be seen and pressed here."))}</p>${boss ? `<button type="button" class="btn" data-make>${esc(t(h, "Open the 3D view"))}</button>` : ""}</div>`;
  }
  /** "Play in more rooms", the same sheet as in the 3D view. Back closes it, and then what was open before is what Back closes. */
  async openRooms(ent) {
    let m; try { m = await import("./play-rooms.js"); } catch (e) { console.error("windowlit dashboard:", e); return this.say(t(this.card.hass, "The view could not be loaded")); } if (this.many) return;
    const was = this.dialog; await m.openFrom(this.el, ent, { swipes: true, hass: () => this.card.hass, rules: () => ({ hides: this.card.hides }), lost: () => !!this.card.lost, no: (text) => this.say(text), opened: (s) => { this.many = s; this.dialog = s.d; }, closed: () => { this.many = null; this.dialog = was; } });
  }
  /** With every change in the home, whatever Home itself shows. An alarm goes first. */
  followRooms(rings) { if (this.many) { if (rings) this.many.close(); else this.many.update(); } }
  /** The sheet for the evening or the morning. */
  openEvening(kind) {
    if (!this.check) return; const view = this;
    this.evening ||= new Evening({ card: this.card, el: this.el, act, now: () => this.check, stay: (...a) => this.stay(...a), say: (...a) => this.say(...a), shut: () => view.card.redraw(), lights: () => { const R = view.house && view.house.rooms, h = view.card.hass; return R ? { h, rooms: R, outside: view.outside(h, R) } : null; } });
    if (this.house && this.house.houseMode) this.setMode("");   // the signs of a mode would be in the place of what goes dark
    this.evening.show(kind); this.dialog = this.evening.dialog; this.card.redraw();
  }
  // The rows are reused, and one can go away under the keyboard's place: it follows its button, else it goes to the next one, else to the headline.
  stay(box, put, other = () => this.$("h1")) {
    const root = this.el.getRootNode(), at = root && root.activeElement, all = () => [...box.querySelectorAll("button")];
    if (!at || !box.contains(at)) return put(); const was = key(at), i = all().indexOf(at); put(); if (i < 0 || (at.isConnected && key(at) === was)) return;
    const l = all(), to = l.find((b) => key(b) === was) || l[Math.min(i, l.length - 1)] || other(); if (to) to.focus();
  }
  askLast(h, s) {
    const quiet = s.urgent.filter((r) => r.quiet && h.states[r.ent]).map((r) => r.ent), now = new Set(quiet);
    for (const e of this.asked) if (!now.has(e)) { this.asked.delete(e); this.last.delete(e); }
    const fresh = quiet.filter((e) => !this.asked.has(e)); if (!fresh.length || !h.callWS) return;
    fresh.forEach((e) => this.asked.add(e));
    lastWords(h, fresh).then((m) => { m.forEach((v, e) => this.last.set(e, v)); this.card.redraw(); }).catch(() => {});
  }
  // A still every ten seconds, and only while someone can see it. The label says when it was taken; a press opens the live view.
  snap() {
    const h = this.card.hass, x = entry(this.card.config.camera), s = x && h && h.states[x.entity]; if (!x || !h || this.card.lost || document.hidden || this.snapping || !this.el.isConnected || (this.own && this.own.without(this.$(".cam")))) return;
    const name = s ? nameOf(h, x) : x.name || x.entity, label = this.$(".cam .c"), btn = this.$(".cam"), src = s && s.attributes.entity_picture;
    const say = (text) => { label.textContent = text; btn.setAttribute("aria-label", `${text}. ${t(h, "Show live")}`); };
    const fail = () => { this.snapping = false; if (this.cam.src) say(`${name}, ${t(h, "not responding")} · ${hhmm(h, this.camAt)}`); else say(`${name}: ${t(h, "not responding")}`); };
    btn.dataset.more = x.entity; this.askedAt = Date.now(); this.unanswered = () => { this.asked1 = null; fail(); }; if (!src || s.state === "unavailable") return fail();
    const u = src + (src.includes("?") ? "&" : "?") + "t=" + Date.now(), img = this.asked1 = new Image(), mine = (f) => () => { if (this.asked1 === img) f(); }; this.snapping = true; this.late = 0;
    img.onload = mine(() => { this.snapping = false; this.cam.src = img.src; this.camAt = Date.now(); say(`${name} ${hhmm(h, this.camAt)}`); }); img.onerror = mine(fail); img.src = h.hassUrl ? h.hassUrl(u) : u;
  }

  make() { if (this.card.preview) return; this.card.step(this.card.config.view3d || "/windowlit"); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); }
  click(ev) {
    const b = ev.target.closest("button"); if (!b) return; if (b.dataset.again !== undefined) return this.again(); if (b.dataset.make !== undefined) return this.make(); if (this.$(".house").contains(b)) return;
    if (b.dataset.go) return this.card.go(b.dataset.go); if (b.dataset.close !== undefined) return this.dialog.close();
    if (b.dataset.away) { this.back.act(b.dataset.away, b.dataset.i); if (this.back.open) this.dialog = this.back.dialog; return; }
    if (b.dataset.visit && !(this.card.lost && b.dataset.visit === "clip")) return this.card.bell && this.card.bell.act(b.dataset.visit, b.dataset.at);
    if (b.dataset.cards !== undefined) return this.full.toggle(this, !!b.dataset.cards);
    if (b.dataset.hides !== undefined) return this.card.showAll(!!b.dataset.hides);
    if (this.card.lost) return this.say(t(this.card.hass, "No connection to Home Assistant"));
    if (b.dataset.mode !== undefined) return this.setMode(b.dataset.mode);
    if (b.dataset.look) return this.look(b.dataset.look);
    if (b.dataset.clean) { this.modeRest(); return this.cleaner && this.cleaner.act(b.dataset.clean, b.dataset.e); }
    if (b.getAttribute("aria-disabled") === "true") return;
    if (b.dataset.own === "pick") return this.pick(); if (b.dataset.own) return this.own && this.own.act(b.dataset, b);
    if (b.dataset.act === "electricity") return this.card.openPower(); if (b.dataset.tell) return this.say(b.dataset.tell);
    if (b.dataset.eve) return this.openEvening(b.dataset.eve);
    const see = b.dataset.act === "code" ? b.dataset.e : b.dataset.more;
    if (see) { if (this.evening && this.evening.open) this.evening.dialog.close(); return this.card.more(see); }   // Home Assistant's own dialog would open behind the sheet
    const h = this.card.hass, e = b.dataset.e, a = b.dataset.act; if (!a) return;
    if (a === "sky") return openSky(h, this.skyNow || [], this.litOutside(h), (o) => import("./style.js").then((m) => m.ask(this.card, o)), (s) => this.say(s)); if (a === "rooms") return this.openRooms(e); if (a === "play") return this.play(e); if (a === "alloff") return this.evening.allOff();
    const media = { previous: "media_previous_track", next: "media_next_track" }[a];
    if (media) return this.call("media_player", media, e);
    const name = (this.state.urgent.find((r) => r.ent === e) || {}).name || e, is = (v) => (x) => (x.states[e] || {}).state === v;
    if (a === "lock") { this.wait(e, is("locked"), ANSWER_MS, () => (dead(this.card.hass, e) ? t(h, "{a} is not responding", { a: name }) : t(h, "{a} did not answer. It is not locked.", { a: name }))); return this.call("lock", "lock", e); }
    if (a === "retry") { const dom = e.split(".")[0]; this.wait(e, (x) => !dead(x, e), RETRY_MS, t(h, "{a} is still not responding", { a: name })); return this.call("homeassistant", "update_entity", e, dom); }
    if (a === "done") { const dom = e.split(".")[0]; this.wait(e, is("off"), ANSWER_MS, t(h, "{a} could not be marked as done", { a: name }), () => this.say(t(h, "{a}: done", { a: name }), { label: t(h, "Undo"), ms: UNDO_MS, run: () => this.call(dom, "turn_on", e) })); return this.call(dom, "turn_off", e); }
  }
  // Pause means pause: a second press before the player has answered does not start the music again.
  play(e) {
    const s = this.card.hass.states[e] || { attributes: {} }, on = s.state === "playing", now = Date.now(), p = this.played, f = Number(s.attributes.supported_features) || 0; if (p && p.e === e && p.state === s.state && now - p.at < 3e3) return;
    this.played = { e, state: s.state, at: now }; return this.call("media_player", f & (on ? 1 : 16384) ? (on ? "media_pause" : "media_play") : "media_play_pause", e);
  }
  call(domain, service, e) {
    return Promise.resolve(send(this.card.hass, domain, service, { entity_id: e }, undefined, { hides: this.card.hides })).catch((err) => { clearTimeout((this.pending.get(e) || {}).timer); this.pending.delete(e); this.say(t(this.card.hass, "Home Assistant said no: {m}", { m: why(err) })); this.card.redraw(); });
  }
  wait(e, met, ms, failed, then) {
    const timer = setTimeout(() => { this.pending.delete(e); this.say(typeof failed === "function" ? failed() : failed); this.card.redraw(); }, ms);
    this.pending.set(e, { met, timer, then }); this.card.redraw();
  }
  settle(e) { const p = this.pending.get(e); clearTimeout(p.timer); this.pending.delete(e); if (p.then) p.then(); }
}
export const open = (card) => new HomeView(card);
