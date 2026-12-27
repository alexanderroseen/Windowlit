/* Things without a room: each one with the area that fits, put there with one press. Also: another area for one thing, and two areas made one.
   It writes in the registries of Home Assistant (the area of a device or an entity) and nothing else. Every move can be undone here.
   Before a move the automations are read: one that is aimed at an area begins to control what comes there, and that is said first.
   An area is only removed when it is empty, nothing names it, and somebody has said yes twice. */
import { styleEl, esc } from "../overview.js";
import { icon } from "./icons.js";
import { t as tr, listCard, byName } from "./lang.js";
import { readPos } from "./placement.js";
import { readHome, buildGraph, keepReading, keptReading } from "./automation-map.js";
import { withoutArea, suggest, affected, areaOf, targetOf, followers, movesOut, namedBy } from "./area-things.js";

const CSS = `
  .sgomr{position:relative;display:flex;flex-direction:column;gap:18px;overflow-wrap:anywhere;color:var(--sg-text)}
  .sgomr [hidden]{display:none!important}
  .sgomr :is(h3,h4,p,ul){margin:0}
  .sgomr h3{font-size:var(--sg-fs-l,1.125rem);line-height:1.3}.sgomr h3:focus,.sgomr li:focus{outline:none}
  .sgomr .omsagt{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .sgomr .omdel{display:flex;flex-direction:column;gap:8px}
  .sgomr .omm{color:var(--sg-text-gra);font-size:var(--sg-fs-s)}
  .sgomr ul.omlista{list-style:none;padding:0 12px;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta-rad))}
  .sgomr .omlista>li{display:flex;flex-direction:column;gap:8px;padding:12px 0}
  .sgomr .omlista>li+li{border-top:1px solid var(--sg-linje)}
  .sgomr .omrad{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
  .sgomr .omrad>:is(select,.omklar){flex:1 1 11rem;min-width:0}
  .sgomr .omklar{display:flex;align-items:center;gap:8px}.sgomr .omklar svg{flex:none;width:1.25rem;height:1.25rem}
  .sgomr label{display:flex;flex-direction:column;gap:4px}
  .sgomr select{box-sizing:border-box;width:100%;min-height:48px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit}
  .sgomr :is(select,summary):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgark .sgomr .omkn:not(.primar){box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);text-align:start}
  .sgomr .omkn svg{flex:none;width:1.125rem;height:1.125rem}
  .sgomr .omkn[aria-busy=true]{opacity:.7}
  .sgomr .omfraga{display:flex;flex-direction:column;gap:8px;padding-inline-start:12px;border-inline-start:4px solid var(--sg-varning)}
  .sgomr summary{display:flex;align-items:center;gap:10px;min-height:48px;cursor:pointer;list-style:none;font-weight:600}
  .sgomr summary::-webkit-details-marker{display:none}
  .sgomr summary svg{flex:none;width:1.125rem;height:1.125rem;margin-inline-start:auto}
  .sgomr details[open]>summary svg{transform:rotate(180deg)}
  .sgomr details>.omdel{padding-top:4px}
`;
const KEY = "sg_omraden";   // "Rooms for the devices": here only the things that need no room
const SORT = { light: "A light", switch: "A switch", lock: "A lock", cover: "A cover", climate: "Heating", media_player: "Sound and picture", camera: "A camera", fan: "A fan", vacuum: "A robot vacuum", valve: "A valve", siren: "A siren", alarm_control_panel: "An alarm", humidifier: "A humidifier", water_heater: "A water heater", lawn_mower: "A robot mower", sensor: "A sensor", binary_sensor: "A sensor", event: "A button" };
let nr = 0;

/** { entity: area } for what somebody has put in a drawn room: moved there by hand, or connected to something that stands there. */
export async function placesOf(card) {
  const d = card._data || {}, area = Object.fromEntries(Object.entries(d.regions || {}).map(([a, r]) => [r, a])), out = {};
  const put = (id, x, z, y) => { if (!Number.isFinite(x) || !Number.isFinite(z)) return; const r = card._roomAt(x, z, y), a = r && (area[r.id] || r.area_id); if (a) out[id] = a; };
  for (const key of ["sg_lampor_pos", "sg_enheter_pos"]) try { for (const [id, v] of Object.entries((await card._readOut(key)) || {})) { const p = readPos(v); if (p) put(id, p.x, p.z, p.h); } } catch (e) { /* a name is enough */ }
  try { for (const [id, p] of Object.entries(card._entAnchor())) put(id, p.x, p.z, p.y); } catch (e) { /* the house is not drawn yet */ }
  return out;
}

export class AreaView {
  /** at: the entity whose box asked for another area. */
  constructor(card, at = null) {
    this.k = card; this.at = at; this.nr = ++nr; this.rows = null; this.run = 0; this.pick = {}; this.now = {}; this.places = {}; this.away = {}; this.joins = []; this.join = { from: "", to: "" }; this.busy = false;
    const el = (this.el = document.createElement("div")); el.className = "sgomr";
    el.append(styleEl(CSS), (this.say = document.createElement("p")), (this.body = document.createElement("div")));
    this.say.className = "omsagt"; this.say.setAttribute("role", "status"); this.body.className = "omdel"; this.body.style.gap = "18px";
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-a]"); if (b) { e.stopPropagation(); this.press(b); } });
    el.addEventListener("change", (e) => { const s = e.target; if (!s.matches("select")) return; e.stopPropagation(); if (s.dataset.join) { this.join[s.dataset.join] = s.value; this.join.ask = null; this.join.error = ""; this.joinDraw(); } else { this.pick[s.dataset.key] = s.value; if (this.now[s.dataset.key]) delete this.now[s.dataset.key]; this.item(s.dataset.key); } });
  }
  get h() { return this.k._hassLive || this.k._hass; }
  T(s, v) { return tr(this.h, s, v); }
  E(s, v) { return esc(this.T(s, v)); }
  tell(s) { this.say.textContent = s; }
  stop() { this.run++; }
  areas() { return Object.values(this.h.areas || {}).filter((a) => a && a.area_id && !(this.gone || []).includes(a.area_id)).sort((a, b) => byName(a.name, b.name)); }
  areaName(id) { return ((this.h.areas || {})[id] || {}).name || id; }

  async mount(goal) {
    goal.appendChild(this.el); if (this.rows) return; const run = ++this.run;
    this.body.innerHTML = `<p>${this.E("Looking for things without a room …")}</p>`;
    this.places = await placesOf(this.k); try { this.away = { ...((await this.k._readOut(KEY)) || {}).away }; } catch (e) { this.away = {}; }
    if (run !== this.run) return; this.load(); this.draw();
  }
  load() {
    this.rows = this.at ? [] : withoutArea(this.h);
    if (this.at) { const t = targetOf(this.h, this.at), S = (this.h.states[this.at] || {}).attributes || {}; if (t) this.rows = [{ key: `${t.kind}:${t.id}`, ...t, name: this.k._name ? this.k._name(this.at) : S.friendly_name || this.at, about: "", sort: this.at.split(".")[0], control: true, ents: followers(this.h, t), was: areaOf(this.h, this.at) }]; }
    for (const r of this.rows) { r.hint = suggest(this.h, r, this.places); if (r.hint && r.hint.area === r.was) r.hint = null; if (this.pick[r.key] === undefined) this.pick[r.key] = r.hint ? r.hint.area : r.was || ""; }
  }
  row(key) { return this.rows.find((r) => r.key === key); }
  /** Not yet done and not put aside. */
  left(l = this.rows) { return l.filter((r) => !this.away[r.key] && !(this.now[r.key] && this.now[r.key].done)); }

  /* ---------- the page ---------- */
  button(a, text, { key = "", ic, yes, about } = {}) { return `<button type="button" class="omkn${yes ? " sg-knapp primar" : ""}" data-a="${a}"${key ? ` data-key="${esc(key)}"` : ""}${about ? ` aria-label="${esc(`${text}: ${about}`)}"` : ""}>${ic ? icon(ic) : ""}<span>${esc(text)}</span></button>`; }
  choices(sel, none, skip) { return `<option value="">${this.E(none)}</option>${this.areas().filter((a) => a.area_id !== skip).map((a) => `<option value="${esc(a.area_id)}"${a.area_id === sel ? " selected" : ""}>${esc(a.name)}</option>`).join("")}`; }
  noted(l) {   // what the automations will do, in one sentence each way
    const say = (what, one, many) => { const x = l.filter((n) => n[what].length); return x.length ? `<p>${this.E(x.length === 1 ? one : many, { a: listCard(this.h, x.map((n) => n.name), 4) })}</p>` : ""; };
    return say("gains", "The automation {a} is aimed at that room and will include this too.", "These automations are aimed at that room and will include this too: {a}.") + say("loses", "The automation {a} is aimed at the room it leaves and will no longer include this.", "These automations are aimed at the room it leaves and will no longer include this: {a}.");
  }
  question(q, yes, a, key) { return `<div class="omfraga">${q.blind ? `<p>${this.E("The automations could not be read, so what follows from this is not known.")}</p>` : this.noted(q.list)}<div class="omrad">${this.button(a, yes, { key, yes: true })}${this.button("no", this.T("Cancel"), { key })}</div></div>`; }
  inside(r) {
    const n = this.now[r.key] || {}, T = (s, v) => this.E(s, v), bad = n.error ? `<p>${esc(n.error)}</p>` : "", meta = [this.T(SORT[r.sort] || "A thing"), r.about].filter(Boolean).join(" · ");
    const head = `<div><b>${esc(r.name)}</b><div class="omm">${esc(meta)}</div>${r.ents.length > 1 && this.at ? `<div class="omm">${T("The whole device moves, with its {n} parts.", { n: r.ents.length })}</div>` : ""}${r.was ? `<div class="omm">${T("Now in: {a}", { a: this.areaName(r.was) })}</div>` : ""}</div>`;
    if (this.away[r.key]) return `${head}<div class="omrad"><span class="omklar">${T("Needs no room")}</span>${this.button("back", this.T("Undo"), { key: r.key, ic: "undo", about: r.name })}</div>${bad}`;
    if (n.done) return `${head}<div class="omrad"><span class="omklar">${icon("tick")}<span>${T("Now in: {a}", { a: this.areaName(n.done) })}</span></span>${this.button("undo", this.T("Undo"), { key: r.key, ic: "undo", about: r.name })}</div>${bad}`;
    const why = r.hint && this.pick[r.key] === r.hint.area ? `<div class="omm">${T(r.hint.from === "place" ? "Suggested: it stands there in the house." : "Suggested: its name says so.")}</div>` : "", chosen = this.pick[r.key] && this.pick[r.key] !== r.was;
    return `${head}${why}<div class="omrad"><select data-key="${esc(r.key)}" aria-label="${T("Room for {a}", { a: r.name })}">${this.choices(this.pick[r.key], "Choose a room")}</select>${chosen && !n.ask ? this.button("put", this.T("Put here"), { key: r.key, yes: true, about: r.name }) : ""}${this.at || n.ask ? "" : this.button("away", this.T("Needs no room"), { key: r.key, about: r.name })}</div>${n.ask ? this.question(n.ask, this.T("Put here anyway"), "sure", r.key) : ""}${bad}`;
  }
  list(l) { return `<ul class="omlista">${l.map((r) => `<li data-rad="${esc(r.key)}" tabindex="-1">${this.inside(r)}</li>`).join("")}</ul>`; }
  item(key, focus) {
    const li = [...this.el.querySelectorAll("li[data-rad]")].find((x) => x.dataset.rad === key); if (!li) return;
    const had = li.contains(this.el.getRootNode().activeElement), was = had && this.el.getRootNode().activeElement.dataset.a; li.innerHTML = this.inside(this.row(key));
    if (had || focus) (li.querySelector(focus || (was ? `[data-a="${was}"]` : "select")) || li.querySelector("button,select") || li).focus({ preventScroll: true });
    this.heads();
  }
  draw() {
    const T = (s, v) => this.E(s, v), b = this.body;
    if (!this.areas().length) { b.innerHTML = `<p>${T("There are no areas in Home Assistant yet. Make them under Settings, Areas, and come back.")}</p>`; return; }
    if (this.at) { b.innerHTML = `<h3 tabindex="-1">${T("Which room is it in?")}</h3>${this.rows.length ? this.list(this.rows) : `<p>${T("Home Assistant has no entry for this, so it cannot get a room.")}</p>`}`; return; }
    const open = this.rows.filter((r) => !this.away[r.key]), hint = open.filter((r) => r.hint), own = open.filter((r) => !r.hint && r.control), tells = open.filter((r) => !r.hint && !r.control), away = this.rows.filter((r) => this.away[r.key]);
    const fold = (id, head, l) => (l.length ? `<details data-fold="${id}"><summary><span>${T(head)} (${l.length})</span>${icon("pil-ned")}</summary><div class="omdel">${this.list(l)}</div></details>` : "");
    b.innerHTML = `<div class="omdel"><h3 tabindex="-1" data-antal></h3><p class="omm">${T("A room here is an area in Home Assistant. When a thing has one, it shows in the right room in the house, in the menus and by voice.")}</p></div>
      ${hint.length ? `<div class="omdel"><h4>${T("With a suggestion")}</h4><div data-alla></div>${this.list(hint)}</div>` : ""}
      ${own.length ? `<div class="omdel"><h4>${T("What you control")}</h4>${this.list(own)}</div>` : ""}
      ${fold("tells", "Sensors and buttons", tells)}${fold("away", "Things that need no room", away)}
      <details data-fold="join"><summary><span>${T("Make two rooms one")}</span>${icon("pil-ned")}</summary><div class="omdel" data-join></div></details>`;
    this.joinDraw(); this.heads();
  }
  /** The count and the button for all of them: they follow every press without the lists moving. */
  heads() {
    const h = this.el.querySelector("[data-antal]"), all = this.el.querySelector("[data-alla]"), n = this.rows ? this.left().length : 0; if (h) h.textContent = n ? this.T(n === 1 ? "1 thing without a room" : "{n} things without a room", { n }) : this.T("Everything has a room");
    if (!all) return; const l = this.suggested(), q = this.allAsk;
    all.innerHTML = q ? this.question(q, this.T("Put them there anyway"), "allsure", "") : l.length > 1 ? this.button("all", this.T("Put all {n} in the suggested rooms", { n: l.length }), { yes: true }) : "";
  }
  suggested() { return this.left().filter((r) => r.hint && this.pick[r.key] === r.hint.area); }

  /* ---------- what happens ---------- */
  /** The automations, read once and used for ten minutes. null when they cannot be read. */
  async reading(moves = []) {
    const kept = keptReading(this.h), knows = (m) => (m.kind === "device" ? kept.home.devices.some((d) => d.id === m.id) : kept.home.entities.some((e) => e.entity_id === m.id)); if (kept && moves.every(knows)) return kept;
    const s = this.hot && this.hot.querySelector("span"), words = this.T("Reading the automations …"); this.tell(words); if (s) s.textContent = words;   // the button is drawn anew afterwards
    try { const home = await readHome(this.h); if (home.why) return null; const graph = buildGraph(home); keepReading(this.h, home, graph); return { home, graph }; } catch (e) { console.error("sg-hus-3d: area-view.js", e); return null; } finally { this.tell(""); }
  }
  /** The registries as they are now, whatever the kept reading says: a move a minute ago counts. */
  fresh(r) { const at = (kind, l, key) => (l || []).filter(Boolean).map((x) => { const n = (this.h[kind] || {})[x[key]]; return n && (n.area_id || null) !== (x.area_id || null) ? { ...x, area_id: n.area_id || null } : x; }); return { ...r.home, devices: at("devices", r.home.devices, "id"), entities: at("entities", r.home.entities, "entity_id") }; }
  async ask(moves) { const r = await this.reading(moves); if (!r) return { blind: true, list: [] }; const list = affected(this.fresh(r), moves); return list.length ? { list } : null; }
  async write(m) {
    const h = this.h; if (!this.k.isAdmin() || typeof h.callWS !== "function") throw new Error(this.T("Only an administrator can change this."));
    await h.callWS(m.kind === "device" ? { type: "config/device_registry/update", device_id: m.id, area_id: m.area || null } : { type: "config/entity_registry/update", entity_id: m.id, area_id: m.area || null });
  }
  failed(e) { console.error("sg-hus-3d: area-view.js", e); return this.T("Home Assistant did not save this. Try again."); }

  async press(b) {
    const a = b.dataset.a, key = b.dataset.key; if (this.busy) return;
    this.busy = true; this.hot = b; b.setAttribute("aria-busy", "true");
    try {
      if (a === "put" || a === "sure") await this.put(key, a === "sure");
      else if (a === "undo") await this.undo(key);
      else if (a === "no") { if (key === "join") { this.join.ask = null; this.joinDraw("[data-a]"); } else if (key) { delete this.now[key]; this.item(key, "[data-a=put]"); } else { this.allAsk = null; this.heads(); this.focus("[data-a=all]"); } }
      else if (a === "away" || a === "back") await this.aside(key, a === "away");
      else if (a === "all" || a === "allsure") await this.all(a === "allsure");
      else await this.joining(a);
    } finally { this.busy = false; this.hot = null; if (b.isConnected) b.removeAttribute("aria-busy"); }
  }
  focus(sel) { const e = this.el.querySelector(sel); if (e) e.focus({ preventScroll: true }); }
  async put(key, sure) {
    const r = this.row(key), area = this.pick[key], move = { kind: r.kind, id: r.id, area }; if (!area) return;
    const q = sure ? null : await this.ask([move]);
    if (q) { this.now[key] = { ask: q }; return this.item(key, "[data-a=sure]"); }
    try { await this.write(move); this.now[key] = { done: area }; this.tell(this.T("{a} is now in {b}.", { a: r.name, b: this.areaName(area) })); } catch (e) { this.now[key] = { error: this.failed(e) }; this.tell(this.now[key].error); }
    this.item(key, this.now[key].done ? "[data-a=undo]" : "[data-a=put]");
  }
  async undo(key) {
    const r = this.row(key);
    try { await this.write({ kind: r.kind, id: r.id, area: r.was || null }); delete this.now[key]; this.tell(r.was ? this.T("{a} is now in {b}.", { a: r.name, b: this.areaName(r.was) }) : this.T("{a} has no room again.", { a: r.name })); } catch (e) { this.now[key].error = this.failed(e); this.tell(this.now[key].error); }
    this.item(key, "[data-a]");
  }
  async aside(key, yes) {
    try {
      const v = await this.k._others(KEY, (doc) => { const away = { ...doc.away }; if (yes) away[key] = true; else delete away[key]; if (Object.keys(away).length) doc.away = away; else delete doc.away; });
      this.away = { ...(v && v.away) }; this.item(key, yes ? "[data-a=back]" : "[data-a=away]");
    } catch (e) { (this.now[key] ||= {}).error = this.failed(e); this.tell(this.now[key].error); this.item(key); }
  }
  async all(sure) {
    const l = this.suggested(), moves = l.map((r) => ({ kind: r.kind, id: r.id, area: this.pick[r.key] })), q = sure ? null : await this.ask(moves);
    if (q) { this.allAsk = q; this.heads(); return this.focus("[data-a=allsure]"); }
    this.allAsk = null; let n = 0, error = "";
    for (const [i, r] of l.entries()) { try { await this.write(moves[i]); this.now[r.key] = { done: moves[i].area }; n++; } catch (e) { error = this.failed(e); this.now[r.key] = { error }; } this.item(r.key); }
    this.tell(error || this.T("{n} things are in their rooms.", { n })); this.focus("h3");
  }

  /* ---------- two areas made one ---------- */
  joinDraw(focus) {
    const goal = this.el.querySelector("[data-join]"); if (!goal) return;
    const J = this.join, T = (s, v) => this.E(s, v), n = J.from ? movesOut(this.h, J.from, "").length : 0, held = goal.contains(this.el.getRootNode().activeElement), was = held && this.el.getRootNode().activeElement.dataset.join, last = this.joins[this.joins.length - 1];
    const sel = (what, label, none, skip) => `<label>${T(label)}<select data-join="${what}">${this.choices(J[what], none, skip)}</select></label>`;
    const empty = J.from && !n, house = J.from && Object.keys((this.k._data || {}).regions || {}).includes(J.from);
    goal.innerHTML = `<p class="omm">${T("Everything in the first room moves to the second. The first is left empty, and you choose if it goes.")}</p>${sel("from", "Empty this room", "Choose a room")}${empty ? "" : sel("to", "Move everything to", "Choose a room", J.from)}
      ${J.from && !empty ? `<p>${T(n === 1 ? "1 thing moves." : "{n} things move.", { n })}</p>` : ""}
      ${J.ask && J.ask.list ? this.question(J.ask, this.T("Move everything anyway"), "joinsure", "join") : ""}
      ${J.from && J.to && !empty && !J.ask ? `<div class="omrad">${this.button("join", this.T("Move everything"), { yes: true })}</div>` : ""}
      ${empty ? `<p>${T("{a} is empty.", { a: this.areaName(J.from) })}</p>${J.ask && J.ask.why ? `<p>${esc(J.ask.why)}</p>` : J.ask && J.ask.remove ? `<div class="omfraga"><p>${T("Remove {a} from Home Assistant? This cannot be undone.", { a: this.areaName(J.from) })}</p><div class="omrad">${this.button("removesure", this.T("Remove the room"), { yes: true })}${this.button("no", this.T("Cancel"), { key: "join" })}</div></div>` : house ? `<p>${T("It belongs to a room in your drawing, so it stays.")}</p>` : `<div class="omrad">${this.button("remove", this.T("Remove the empty room …"), { ic: "trash" })}</div>`}` : ""}
      ${last ? `<div class="omrad"><span class="omklar">${icon("tick")}<span>${esc(this.movedText(last))}</span></span>${this.button("joinundo", this.T("Undo"), { ic: "undo", about: last.a })}</div>` : ""}${J.error ? `<p>${esc(J.error)}</p>` : ""}`;
    if (focus) (goal.querySelector(focus) || goal.querySelector("select")).focus({ preventScroll: true }); else if (was) goal.querySelector(`[data-join="${was}"]`)?.focus({ preventScroll: true });
  }
  movedText(x) { return x ? this.T(x.moves.length === 1 ? "1 thing moved from {a} to {b}." : "{n} things moved from {a} to {b}.", { n: x.moves.length, a: x.a, b: x.b }) : ""; }
  async joining(a) {
    const J = this.join, h = this.h;
    if (a === "join" || a === "joinsure") {
      const moves = movesOut(h, J.from, J.to), q = a === "joinsure" ? null : await this.ask(moves);
      if (q) { J.ask = q; return this.joinDraw("[data-a=joinsure]"); }
      const done = [], names = [this.areaName(J.from), this.areaName(J.to)]; let error = "";
      for (const m of moves) try { await this.write(m); done.push(m); } catch (e) { error = this.failed(e); break; }
      if (done.length) this.joins.push({ moves: done, from: J.from, a: names[0], b: names[1] });
      J.error = error && `${error} ${this.T("{n} of {m} were moved.", { n: done.length, m: moves.length })}`; this.tell(J.error || this.movedText(this.joins[this.joins.length - 1])); J.ask = null; await this.settled(done); return this.joinDraw("[data-a]");
    }
    if (a === "joinundo") {
      const last = this.joins[this.joins.length - 1], left = [], all = last.moves; J.error = "";
      for (const m of last.moves) try { await this.write({ ...m, area: last.from }); } catch (e) { left.push(m); J.error = this.failed(e); }
      if (left.length) { last.moves = left; this.tell(J.error); } else { this.joins.pop(); this.tell(this.T("Everything is back in {a}.", { a: last.a })); }
      J.ask = null; await this.settled(all.filter((m) => !left.includes(m)).map((m) => ({ ...m, area: last.from }))); return this.joinDraw("select");
    }
    if (a === "remove") {   // only what can be known to be unused goes
      const r = await this.reading(), C = r && r.graph.coverage, by = r && !r.home.partial.length && r.home.dashboards && !C.unread.length && !C.failed.length ? namedBy(r.home, J.from) : null, names = by && by.runners.map((id) => ((h.states[id] || {}).attributes || {}).friendly_name || id);
      J.ask = !by ? { why: this.T("Not all automations could be read, so the room stays.") } : names.length ? { why: this.T("It stays, because it is named in: {a}. Change that first.", { a: listCard(h, names, 4) }) } : by.dashboards ? { why: this.T("It stays, because a dashboard shows it. Change that first.") } : { remove: true };
      return this.joinDraw(J.ask.remove ? "[data-a=removesure]" : "select");
    }
    if (a === "removesure") {
      if (movesOut(this.h, J.from, "").length) { J.ask = null; return this.joinDraw("select"); }   // something came there meanwhile
      const name = this.areaName(J.from);
      try { if (!this.k.isAdmin()) throw new Error("admin"); await h.callWS({ type: "config/area_registry/delete", area_id: J.from }); (this.gone ||= []).push(J.from); this.joins = this.joins.filter((x) => x.from !== J.from); this.join = { from: "", to: "" }; this.tell(this.T("{a} is removed.", { a: name })); } catch (e) { J.ask = null; J.error = this.failed(e); this.tell(J.error); }
      return this.joinDraw("select");
    }
  }
  /** Home Assistant tells of a move a moment after it is made: wait until it shows, two seconds at most. */
  async settled(moves) { const ok = () => moves.every((m) => (((m.kind === "device" ? this.h.devices : this.h.entities) || {})[m.id] || {}).area_id === m.area); for (let i = 0; i < 20 && !ok(); i++) await new Promise((r) => setTimeout(r, 100)); }
}
