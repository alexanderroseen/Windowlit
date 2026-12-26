// The Lighting view: everything off, the home's light scenes, and one slider and one switch per lit room. Rooms that are off are folded away.
// The lamps outside are a group of their own, one row per area, and "Turn everything off" never touches them.
// The list, its order and Undo are the ones of the Rooms view (dashboard-rooms.js); what is new here is the slider, the scenes and what is outside.
// Which lamps there are, and which of them are outside, is worked out in dashboard-lamps.js.
//   lightScenes(h, chosen) / firstScenes(...)   the scenes to choose from, and the two that get a button of their own
import { RoomsView, RoomList, CSS as ROOMS_CSS, arrange, ANSWER_MS, SETTLE_MS } from "./dashboard-rooms.js";
import { tilesHtml } from "./dashboard-home.js";
import { temperatures, entries, clock } from "./dashboard-state.js";
import { menuWord } from "./dashboard-card.js";
import { Split, rows, levelOf, lampSum, lampWords, outdoorLamps } from "./dashboard-lamps.js";
import { SceneDim, sceneHtml } from "./dashboard-scene.js";
import { canControl } from "./quick-model.js";
import { words } from "./quick-lamp-sheet.js";
import { nameLabel } from "./home-status.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, hhmm, dateText, why, byNumber } from "./lang.js";
export { Split, rows, outdoorLamps };

export const PACE_MS = 250, QUIET_MS = 1500, NEAR = 3;          // four values a second at most; how long a lamp may still be answering older ones; steps a lamp may round to
const DAYS = 14, HISTORY_MS = 3000, FIRST = 2;

export const CSS = ROOMS_CSS + `
  .lights .scenes{flex:none;display:grid;grid-template-columns:minmax(0,1.2fr);grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:12px;max-height:none}.lights .scenes .btn{min-width:0;min-height:56px;padding:4px 10px;overflow-wrap:break-word;line-height:1.2}.lights .wd{display:inline-block;max-width:100%;overflow-wrap:break-word}.lights .scenes .btn.main{padding:4px 10px}
  .lights .scenes .soon{border-color:var(--d-line)}.lights .note{flex:none;margin:0;padding:0 4px;font-size:.9375rem;color:var(--d-dim)}.lights .note:empty{display:none}
  .lights .scene-now{flex:none;padding:4px 12px;border:1px solid var(--d-line);border-radius:16px;background:var(--d-card)}.lights .scene-now:empty{display:none}.lights .btn.on{border-color:var(--d-lit);box-shadow:inset 0 0 0 1px var(--d-lit)}.lights .btn.on>.sg-i{color:var(--d-lit);margin-right:6px}.lights .btn.on>*{vertical-align:middle}
  /* The house is as large as on Home and Rooms. There the tiles below it are 160 px (the row of the time is 52 and the gap 12); the scenes are lower. */
  .dash:not(.narrow):not(.low) .lights[data-tiles] .house{flex:none;max-height:none;height:max(200px,min(calc((var(--d-w,1024px) - 48px)*.4426),calc(100% - 76px - max(160px,10rem))))}
  /* A scene that is on takes one row, so that it does not take from the house. The note gives way to it (the button still reads it aloud): the line above the rooms says how many are lit outside. */
  .dash:not(.narrow):not(.low):not(.big) .lights .scene-now>div{display:flex;align-items:center;gap:16px}.dash:not(.narrow):not(.low):not(.big) .lights .scene-now>div>*{flex:1;min-width:0}
  .dash:not(.narrow):not(.low):not(.big) .lights .left:has(.scene-now:not(:empty)) .note{display:none}
  .lights .rooms-l li{display:block;min-height:0;padding:8px 0}.lights .rooms-l li.one{padding:4px 0}
  .lights .ln{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;min-height:44px}.lights .ln>.sg-i{color:var(--d-dim)}.lights .ln.on>.sg-i{color:var(--d-lit)}.lights .ln .n{flex:1;min-width:min-content;max-width:calc(100% - 34px)}.lights .ln b{display:block;font-weight:500;overflow-wrap:break-word}.lights .ln small{display:block;font-size:.9375rem;color:var(--d-dim)}
  .lights .ln .v{flex:none;margin-left:auto;font-size:.9375rem;color:var(--d-dim);font-variant-numeric:tabular-nums}
  .lights .dim{position:relative;display:flex;align-items:center;height:44px;border-radius:12px}.lights .dim i{position:relative;display:block;width:100%;height:28px;box-sizing:border-box;border-radius:10px;overflow:hidden;background:var(--d-inset);border:1px solid var(--d-edge)}
  .lights .dim i::before{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--v,0%);background:var(--d-lit)}.lights .dim i::after{content:"";position:absolute;left:clamp(4px,calc(var(--v,0%) - 10px),calc(100% - 10px));top:5px;width:4px;height:16px;border-radius:2px;background:var(--d-card)}
  .lights .dim.none i::after{display:none}
  .lights .dim input{position:absolute;inset:0;width:100%;height:44px;margin:0;opacity:0;cursor:pointer;touch-action:pan-y;-webkit-appearance:none;appearance:none}.lights .dim input::-webkit-slider-runnable-track{height:44px}.lights .dim input::-webkit-slider-thumb{-webkit-appearance:none;width:44px;height:44px}.lights .dim input::-moz-range-thumb{width:44px;height:44px;border:0}
  .lights .dim:focus-within:has(input:focus-visible){outline:3px solid var(--d-main);outline-offset:-1px}.lights .dim input:disabled{cursor:default}.lost .lights .dim{opacity:.5}
  .lights .fold{width:100%;min-height:52px;margin-top:8px;padding:0;display:flex;align-items:center;gap:12px;border:0;background:none;color:inherit;font:inherit;text-align:left}.lights .fold h2{flex:1;margin:0}.lights .fold span{font-size:.9375rem;color:var(--d-dim)}
  .lights dialog{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(640px,calc(100vh - 48px));padding:16px;border:0;border-radius:20px;background:var(--d-card);color:var(--d-text);font:inherit;overflow:auto;overscroll-behavior:contain}.lights dialog::backdrop{background:rgba(0,0,0,.6)}
  .lights dialog .top{display:flex;align-items:center;gap:12px;margin-bottom:12px}.lights dialog h2{flex:1;margin:0;font-size:1.375rem;color:inherit}.lights dialog .all{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,9.5rem),1fr));gap:10px}.lights dialog .all .btn{min-height:56px;padding:6px 10px;overflow-wrap:break-word;line-height:1.2}
  .big .lights .scenes .btn,.big .lights .scenes .btn.main{padding:4px}
  .low .home.lights .time{display:none}.low .home.lights .scenes{order:-1;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;gap:8px}.low .home.lights .scenes .btn{min-height:44px}.low .home.lights .house{flex:1 0 160px;height:auto;min-height:160px}
  .narrow .lights dialog{width:100%;max-width:100%;max-height:calc(100% - max(48px,var(--safe-area-inset-top,env(safe-area-inset-top,0px)) + 16px));margin:auto 0 0;border-radius:20px 20px 0 0;padding-bottom:calc(16px + var(--d-low))}
  .narrow .home.rooms.lights .right,.narrow .home.rooms.lights .lights-c{display:contents}.narrow .home.rooms.lights .rooms-h{order:1}.narrow .home.rooms.lights .left{display:contents;visibility:visible}.narrow .home.rooms.lights .left>.scenes{display:grid}.narrow .home.rooms.lights .left>.note:not(:empty){display:block}
  .narrow .home.rooms.lights .scenes{order:2;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-flow:row;gap:10px;flex-wrap:nowrap}.narrow .home.rooms.lights .scenes .btn{min-height:48px}.narrow .home.rooms.lights .note{order:3}.narrow .home.rooms.lights .left>.scene-now:not(:empty){display:block;order:3}.narrow .home.rooms.lights .rooms-l{order:4}
  .narrow .home.rooms.lights .house{position:absolute;left:0;top:0;width:100%;visibility:hidden;pointer-events:none}
`;

/** The scenes that light lamps and do nothing else. Hue's own do not say which lamps they have. chosen: the setting, in its order. */
export function lightScenes(h, chosen) {
  const own = entries(chosen).filter((x) => x.entity.startsWith("scene.") && h.states[x.entity]), at = new Set(own.map((x) => x.entity)), name = (x) => ({ entity: x.entity, name: x.name || nameLabel(h, x.entity) });
  const rest = Object.keys(h.states).filter((e) => { if (!e.startsWith("scene.") || at.has(e) || !canControl(h, e)) return false;
    const r = (h.entities || {})[e] || {}, a = h.states[e].attributes || {}, m = [].concat(a.entity_id || []); return !r.hidden && !r.entity_category && (m.length ? m.every((x) => /^(light|switch)\./.test(x)) && m.some((x) => x.startsWith("light.")) : r.platform === "hue" || a.group_type !== undefined); });
  return { own: own.map(name), rest: rest.map((entity) => name({ entity })).sort((a, b) => byNumber(a.name, b.name)) };
}
/** How often each scene has been run: a scene's state is the time it was last run. */
export async function sceneUse(h, ids, now = Date.now()) {
  const from = now - DAYS * 864e5, r = await h.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }), out = new Map();
  for (const e of ids) out.set(e, new Set(((r && r[e]) || []).map((x) => x.s).filter((s) => Date.parse(s) >= from)).size);
  return out;
}
/** What the setting names comes first, in its order. Without it: the most used, and of equally used the one that was run last. */
export function firstScenes(h, { own, rest }, use = new Map()) {
  const at = (x) => Date.parse((h.states[x.entity] || {}).state) || 0;
  return [...own, ...[...rest].sort((a, b) => (use.get(b.entity) || 0) - (use.get(a.entity) || 0) || at(b) - at(a))].slice(0, FIRST);
}

/** The list of the Rooms view, with sliders. on.rooms(): that view's own list when it has been opened, so that both offer the same Undo. */
export class LightList extends RoomList {
  constructor(on, now = Date.now) { super(on, now); this.dims = new Map(); this.sentAt = new Map(); this.split = new Split(); }
  get undo() { return this.store().undo; }
  set undo(u) { if (!this.own) { this.own = { undo: null }; return; } this.store().undo = u; }   // the first time is RoomList's own constructor
  store() { const r = this.on.rooms && this.on.rooms(); if (!r) return this.own; if (this.own.undo) { r.undo = this.own.undo; this.own.undo = null; } return r; }

  read(h, rooms, outside = new Set()) {
    this.list = rows(h, rooms, outside, this.split); this.sum = lampSum(h, this.list, outside, this.split.C.ids("light"));
    for (const l of this.list) if (this.pending.has(l.id) && this.pending.get(l.id).want === l.on > 0) this.settle(l.id);
    for (const id of [...this.dims.keys()]) this.look(h, id);
    this.order = arrange(this.list.filter((l) => !l.outside), this.now() - this.touched < SETTLE_MS ? this.order : null);
    const out = this.list.filter((l) => l.outside).map((l) => l.id), kept = (this.yard || []).filter((id) => out.includes(id));
    this.yard = this.now() - this.touched < SETTLE_MS ? [...kept, ...out.filter((id) => !kept.includes(id))] : out;
    return this;
  }
  /** What the slider shows: where the finger put it until the lamps have answered, so that it never jumps back. */
  level(l) { const d = this.dims.get(l.id); return d ? d.v : l.level; }
  drop(id) { const d = this.dims.get(id); if (d) { clearTimeout(d.timer); clearTimeout(d.rest); this.dims.delete(id); } }
  hold(id, held) { this.held = held ? id : null; const d = this.dims.get(id); if (d && !held) this.wait(id, d); }

  /** A new value from the slider. done: the finger has been lifted, so the value goes at once. */
  dim(id, v, done = false) {
    const h = this.on.hass(), l = this.list.find((x) => x.id === id); if (!l) return; this.touch(); this.leave(l.usable);
    if (this.on.lost()) { this.drop(id); this.tell(t(h, "No connection to Home Assistant")); return this.on.redraw(); }
    let d = this.dims.get(id); if (!d) { if (!l.dim.length) return; d = { ids: l.dim, sent: null }; this.dims.set(id, d); }
    d.v = Math.max(1, Math.min(100, Math.round(v)));
    const left = done ? 0 : (this.sentAt.has(id) ? this.sentAt.get(id) : -Infinity) + PACE_MS - this.now();
    if (left <= 0) this.push(id, d); else if (!d.timer) d.timer = setTimeout(() => this.push(id, d), left);
    this.wait(id, d);
  }
  push(id, d) {
    clearTimeout(d.timer); d.timer = 0; if (this.dims.get(id) !== d) return; if (this.on.lost()) return this.drop(id); this.wait(id, d); if (d.v === d.sent) return;
    const h = this.on.hass(); d.sent = d.v; d.before = d.ids.map((e) => h.states[e]); this.sentAt.set(id, this.now()); this.wait(id, d);
    this.send({ domain: "light", service: "turn_on", data: { brightness_pct: d.v }, target: { entity_id: d.ids } }).catch((err) => {
      if (this.dims.get(id) !== d) return; this.drop(id); this.tell(t(h, "Could not change {n}: {f}.", { n: (this.list.find((l) => l.id === id) || {}).name || id, f: why(err) })); this.on.redraw(); });
  }
  wait(id, d) {
    clearTimeout(d.rest); const since = this.now() - (this.sentAt.get(id) || 0);
    d.rest = setTimeout(() => { if (this.dims.get(id) !== d) return; if (this.held === id || d.timer) return; if (this.look(this.on.hass(), id)) this.on.redraw(); else this.wait(id, d); }, Math.max(50, (since < QUIET_MS ? QUIET_MS : ANSWER_MS) - since));
  }
  /** Lets go of a slider when its lamps have answered, or never will. A lamp still on its way through older values is not believed. */
  look(h, id) {
    const d = this.dims.get(id), since = this.now() - (this.sentAt.get(id) || 0); if (this.held === id || d.timer || d.sent === null || since < QUIET_MS) return false;
    const met = Math.abs(levelOf(h, d.ids) - d.v) <= NEAR; if (!met && since < ANSWER_MS) return false;
    this.drop(id);
    if (!met && !this.on.lost() && d.ids.every((e, i) => h.states[e] === d.before[i])) this.tell(t(h, "The lights in {a} did not answer", { a: (this.list.find((l) => l.id === id) || {}).name || id }));
    return true;
  }

  toggle(id) { this.drop(id); return super.toggle(id); }   // a value on its way would light the room again
  allOff() {
    if (!this.on.lost()) for (const l of this.list) if (!l.outside) this.drop(l.id);
    const all = this.list; this.list = all.filter((l) => !l.outside); try { return super.allOff(); } finally { this.list = all; }   // RoomList reads the list before it returns
  }
  restore(u) { if (!this.on.lost()) this.clear(); return super.restore(u); }
  clear() { for (const id of [...this.dims.keys()]) this.drop(id); for (const id of [...this.pending.keys()]) this.settle(id); }
  scene(x) {
    const h = this.on.hass(); this.touch(); if (this.on.lost()) return this.tell(t(h, "No connection to Home Assistant"));
    if (!canControl(h, x.entity)) return this.tell(t(h, "Entity unavailable. Check the device or your access in Home Assistant."));
    this.clear(); this.leave(); this.undo = null;   // Undo beside "started" would be read as undoing the scene
    return this.send({ domain: "scene", service: "turn_on", data: {}, target: { entity_id: x.entity } }).then(() => this.tell(t(h, "{n} started.", { n: x.name })), (err) => this.tell(t(h, "Could not run {n}: {f}.", { n: x.name, f: why(err) })));
  }
}

export function headHtml(h, S, lost = 0) {
  const text = lost ? t(h, "No connection since {k}", { k: clock(h, lost) }) : S.list.length ? lampWords(h, S.sum) : "";
  return `<div><h1>${esc(menuWord(h, "Lighting"))}</h1><p>${esc(text)}</p></div>`;
}
/** first: the scenes with a button of their own, or null while it is not known which they are. off: whether there is something to turn off. */
/** A scene to start. now: the one that is on has a tick, as in the list of all scenes. */
const sceneBtn = (h, x, now, lost) => `<button type="button" class="btn${x.entity === now ? " on" : ""}" data-scene="${esc(x.entity)}"${lost || !canControl(h, x.entity) ? ' aria-disabled="true"' : ""}>${x.entity === now ? icon("tick", { label: t(h, "The scene is on") }) : ""}${words(x.name)}</button>`;
export function scenesHtml(h, { first, more, off, lost, note, now }) {
  const no = ' aria-disabled="true"', b = (x) => sceneBtn(h, x, now, lost);
  return `<button type="button" class="btn main" data-all${note ? ' aria-describedby="lights-note"' : ""}${off && !lost ? "" : no}>${esc(t(h, "Turn everything off"))}</button>${first ? first.map(b).join("") : `<span class="btn soon" aria-hidden="true"></span>`.repeat(FIRST)}${more ? `<button type="button" class="btn" data-more-scenes aria-haspopup="dialog"${lost ? no : ""}>${esc(t(h, "More scenes"))}</button>` : ""}`;
}
export function rowHtml(h, S, l, lost = 0) {
  const id = esc(l.id), on = S.shown(l), v = on ? S.level(l) : 0, slide = l.dim.length > 0 || S.dims.has(l.id), empty = !slide && l.dims && !l.outside && S.order.lit.includes(l.id);   // a room just turned off keeps its height
  const quiet = l.quiet ? t(h, l.quiet === 1 ? "{n} light is not responding" : "{n} lights are not responding", { n: l.quiet }) : "";
  return `<li${slide || empty ? ` style="--v:${v}%"` : ' class="one"'}><div class="ln${on ? " on" : ""}">${icon("lightBulb")}<span class="n"><b>${esc(l.name)}</b>${quiet ? `<small>${esc(quiet)}</small>` : ""}</span>${l.usable.length ? `<span class="v">${on ? (slide ? `${v} %` : esc(t(h, "On (light)"))) : esc(t(h, "Off (light)"))}</span><button type="button" class="sw" role="switch" data-sw="${id}" aria-checked="${on}" aria-label="${esc(t(h, "Lights in {a}", { a: l.name }))}"${S.pending.has(l.id) ? ' aria-busy="true"' : ""}${lost ? ' aria-disabled="true"' : ""}><i></i></button>` : ""}</div>${slide || empty
    ? `<div class="dim${v ? "" : " none"}"><i></i><input type="range" min="1" max="100" step="1" value="${v || 1}" data-dim="${id}" aria-label="${esc(t(h, "Brightness, {n}", { n: l.name }))}" aria-valuetext="${v ? `${v} %` : esc(t(h, "Off (light)"))}"${lost || !slide || !on ? " disabled" : ""}></div>` : ""}</li>`;
}
export function listHtml(h, S, { open = false, lost = 0 } = {}) {
  const by = new Map(S.list.map((l) => [l.id, l])), ul = (ids) => `<ul>${ids.map((id) => rowHtml(h, S, by.get(id), lost)).join("")}</ul>`, { lit, off, other } = S.order;
  return (lit.length ? ul(lit) : "") + (off.length ? `<button type="button" class="fold" data-fold aria-expanded="${open}"><h2>${esc(t(h, "Off (light)"))}</h2><span>${esc(t(h, off.length === 1 ? "{n} room" : "{n} rooms", { n: off.length }))}</span>${icon(open ? "pil-upp" : "pil-ned")}</button>${open ? ul(off) : ""}` : "")
    + (other.length ? `<h2>${esc(t(h, "Not responding"))}</h2>${ul(other)}` : "") + (S.yard.length ? `<h2>${esc(t(h, "Outdoor lighting"))}</h2>${ul(S.yard)}` : "");
}

export class LightingView extends RoomsView {
  constructor(card) {
    super(card); this.S.closed(); this.el.className = "home rooms lights"; this.$(".rooms-c").classList.add("lights-c");
    this.S = new LightList({ hass: () => card.hass, hides: () => card.hides, lost: () => !!card.lost, say: (text, undo) => card.say(text, undo), redraw: () => { if (this.seen) card.redraw(); }, rooms: () => { const v = card._views && card._views.rooms; return v && v.S; } });
    const row = this.$(".tiles"), note = document.createElement("p"); row.className = "scenes"; note.className = "note"; note.id = "lights-note"; row.after(note);
    const say = (text) => this.S.tell(text), one = this.one = document.createElement("div"); one.className = "scene-now"; note.after(one);
    this.now = new SceneDim({ hass: () => card.hass, hides: () => card.hides, lost: () => !!card.lost, say, redraw: () => { if (this.seen) card.redraw(); }, before: (ids) => { this.S.clear(); this.S.leave(ids); } });
    one.addEventListener("pointerdown", (ev) => { if (ev.target.dataset.scenedim === undefined) return; const W = ["pointerup", "pointercancel"]; this.now.hold(true); const up = () => { W.forEach((n) => window.removeEventListener(n, up, true)); this.now.hold(false); this.up = true; setTimeout(() => { this.up = false; }, 50); }; W.forEach((n) => window.addEventListener(n, up, true)); });
    const move = (ev, done) => { const x = ev.target; if (x.dataset.scenedim === undefined) return; this.now.dim(Number(x.value), done); const v = `${this.now.level()} %`; x.closest("[style]").style.setProperty("--v", `${this.now.level()}%`); one.querySelector(".v").textContent = v; x.setAttribute("aria-valuetext", v); this.html[".scene-now"] = ""; };
    one.addEventListener("input", (ev) => move(ev, false)); one.addEventListener("change", (ev) => { const done = this.now.held || !!this.up; this.now.held = false; move(ev, done); });
    const d = this.dialog = document.createElement("dialog"); d.setAttribute("aria-labelledby", "lights-scenes"); this.el.append(d); d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); });
    const list = this.$(".rooms-l"), of = (ev) => (ev.target.dataset && ev.target.dataset.dim !== undefined ? ev.target : null);
    // The finger may be lifted anywhere on the screen, so the window is asked. "change" comes just after it.
    list.addEventListener("pointerdown", (ev) => {
      const x = of(ev); if (!x) return; const id = x.dataset.dim, W = ["pointerup", "pointercancel"]; this.S.hold(id, true);
      const up = () => { W.forEach((n) => window.removeEventListener(n, up, true)); if (this.S.held === id) this.S.hold(id, false); this.lifted = id; setTimeout(() => { this.lifted = null; }, 50); }; W.forEach((n) => window.addEventListener(n, up, true));
    });
    list.addEventListener("input", (ev) => { const x = of(ev); if (x) { this.S.dim(x.dataset.dim, Number(x.value)); this.follow(x); } });
    // "change" comes when a finger is lifted, but also for every step of an arrow key held down: only the first goes at once.
    list.addEventListener("change", (ev) => { const x = of(ev); if (!x) return; const id = x.dataset.dim, up = this.S.held === id || this.lifted === id; if (this.S.held === id) this.S.hold(id, false); this.S.dim(id, Number(x.value), up); this.follow(x); });
  }
  // The row follows the finger without waiting for the next drawing.
  follow(x) { const li = x.closest("li"), d = this.S.dims.get(x.dataset.dim); if (!li || !d) return; li.style.setProperty("--v", d.v + "%"); li.querySelector(".v").textContent = `${d.v} %`; x.setAttribute("aria-valuetext", `${d.v} %`); this.html[".rooms-l"] = ""; }
  show() { if (this.seen) return; super.show(); this.open = false; if (!this.first || Date.now() - this.pickedAt > 864e5) { this.first = null; this.pickScenes(); } }
  hide() { super.hide(); if (this.dialog.open) this.dialog.close(); this.S.hold(this.S.held, false); this.now.hold(false); this.S.store(); }
  // The buttons are chosen when the tab is opened, once a day at most, and then stay: a button never changes under a finger.
  async pickScenes() {
    const h = this.card.hass; if (!h || this.picking) return; this.picking = true; const all = lightScenes(h, this.card.config.scenes); let use;
    if (all.own.length < FIRST && all.rest.length > FIRST - all.own.length && h.callWS) use = await Promise.race([sceneUse(h, all.rest.map((x) => x.entity)).catch(() => undefined), new Promise((r) => setTimeout(r, HISTORY_MS))]);
    this.first = firstScenes(h, all, use); this.pickedAt = Date.now(); this.picking = false; this.card.redraw();
  }

  draw(h, lost, force = true) {
    const c = this.card.config, now = Date.now(), k = this.house, f = this.few.take(h, now), minute = Math.floor(now / 6e4), due = !this.S.list.length || (k && k.sheetOpen);
    if (!this.first && !this.picking) this.pickScenes();
    if (lost) this.cut = true; else if (this.cut) { this.cut = false; if (this.failed) this.load(); }
    const ran = (this.first || []).map((x) => (h.states[x.entity] || {}).state).join(), news = ran !== this.ran; this.ran = ran;   // a scene that changes no lamp has still been started
    if (!force && !due && !f.own && !f.house && !news && minute === this.minute) return; this.minute = minute;
    if (k && !lost && k.hass !== h) k.hass = h; this.nothing(h); this.$(".house").inert = !!lost;
    this.el.toggleAttribute("data-tiles", !!tilesHtml(h, c, now, lost));
    const temps = temperatures(h, c).map((x) => `<span class="v">${icon(x.icon)}<span><b>${esc(x.value)}</b> <i>${esc(x.label)}</i></span></span>`).join("");
    this.put(".time", `<b class="k">${esc(hhmm(h, now))}</b><span class="d">${esc(dateText(h, now, { weekday: "long", day: "numeric", month: "long" }))}</span><span class="temps">${temps}</span>`);
    const rooms = k && k.rooms, ready = !!(rooms && rooms.length);
    if (ready) this.S.read(h, rooms, this.outside(h, rooms)); else { this.S.list = []; this.S.order = null; }
    const all = lightScenes(h, c.scenes), n = all.own.length + all.rest.length, note = this.S.list.some((l) => l.outside) ? t(h, "“Turn everything off” is for indoors. The lamps outside stay as they are.") : "";
    this.now.read(h, [...all.own, ...all.rest], (this.first || []).map((x) => x.entity)); this.put(".scene-now", sceneHtml(h, this.now, lost)); const lever = this.one.querySelector("input"); if (lever && !this.now.held && lever.value !== lever.getAttribute("value")) lever.value = lever.getAttribute("value");
    this.put(".scenes", scenesHtml(h, { now: (this.now.x || {}).entity, first: this.first, more: n > FIRST, off: this.outsideKnown && this.S.list.some((l) => !l.outside && l.on && l.usable.length), lost, note })); this.put(".note", esc(note));
    this.put(".rooms-h", headHtml(h, this.S, lost)); if (this.dialog.open) this.fill(h, all, lost);
    if (ready) return this.list(listHtml(h, this.S, { open: this.open, lost }));
    if (this.failed) return this.put(".rooms-l", this.againHtml("The rooms could not be loaded")); const s = this.bare || now - (this.since ||= now) > 8e3 ? "There are no rooms to show. They come from the picture of the house." : "Loading the rooms …"; this.put(".rooms-l", `${this.bare ? this.noneHtml(h) : ""}<p class="wait">${esc(t(h, s))}</p>`);
  }
  // As in Rooms the keyboard's place follows the room and not the row. A slider someone has moved keeps a value of its own: it is told the new one.
  list(html) {
    if (this.html[".rooms-l"] === html) return; const box = this.$(".rooms-l"), at = this.el.getRootNode().activeElement, d = at && box.contains(at) ? at.dataset : {}, key = ["dim", "sw"].find((x) => d[x] !== undefined), id = key && d[key];
    this.html[".rooms-l"] = html; morph(box, html);
    for (const x of box.querySelectorAll("input[data-dim]")) if (x.dataset.dim !== this.S.held && x.value !== x.getAttribute("value")) x.value = x.getAttribute("value");
    if (key && at.dataset[key] !== id) { const to = [...box.querySelectorAll(`[data-${key}]`)].find((b) => b.dataset[key] === id); if (to) to.focus(); }
  }
  fill(h, all, lost) {
    const html = `<div class="top"><h2 id="lights-scenes">${esc(t(h, "Light scenes"))}</h2><button type="button" class="round fill" data-close aria-label="${esc(t(h, "Close"))}">${icon("x")}</button></div><div class="all">${[...all.own, ...all.rest].map((x) => sceneBtn(h, x, (this.now.x || {}).entity, lost)).join("")}</div>`;
    if (this.sheet !== html) { this.sheet = html; morph(this.dialog, html); }
  }
  click(ev) {
    const b = ev.target.closest("button"); if (!b || (b.dataset.make === undefined && this.$(".house").contains(b))) return; const h = this.card.hass, d = b.dataset;
    if (d.again !== undefined) return this.again(); if (d.make !== undefined) return this.make(); if (d.close !== undefined) return this.dialog.close();
    if (d.fold !== undefined) { this.open = !this.open; this.S.touch(); return this.card.redraw(); }
    if (this.card.lost) return this.S.tell(t(h, "No connection to Home Assistant"));
    if (b.getAttribute("aria-disabled") === "true") return;
    if (d.all !== undefined) { this.now.clear(); return this.S.allOff(); }
    if (d.moreScenes !== undefined) { this.fill(h, lightScenes(h, this.card.config.scenes), 0); return this.dialog.showModal(); }
    if (d.scene !== undefined) { const s = lightScenes(h, this.card.config.scenes), x = [...s.own, ...s.rest].find((y) => y.entity === d.scene); if (this.dialog.open) this.dialog.close(); if (x) this.now.clear(); return x && this.S.scene(x); }
    if (d.sw !== undefined) return this.S.toggle(d.sw);
  }
}
export const open = (card) => new LightingView(card);
