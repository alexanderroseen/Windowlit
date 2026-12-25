// Which rows a room's list of lamps has. Three bulbs in one fitting are one lamp to those who live there when Home Assistant has a group for them,
// but homes differ, so it is a choice: groups together, every lamp on its own, or a list of one's own. One choice for the home, and one per room that goes before it.
// Only what the lists show is chosen. The room's switch, the counts and the light in the picture always go by every lamp, and a lamp that is not listed is still told.
// Saved for the whole home by an administrator: { home: "groups" | "each", rooms: { id: { show: "groups" | "each" | "own", list: [entity] } } }
//   groupsIn(h, lights)               the groups in Home Assistant that hold only lamps of the room: [{ entity, members }], the largest first
//   units(h, room, view)              { rows: [{ entity, members }], rest: [entity] }; members is null for a lamp, rest is what a list of one's own leaves out
//   lampViewOf(h)                     the saved choice, one per connection: rows(h, room), set(h, change), told
//   choiceHtml(h, room, V)            the choice itself, shown in the room sheet
//   change(v, h, room, what, value)   a new saved value after a tap in it
import { follow } from "./ha-storage.js";
import { canControl } from "./quick-model.js";
import { areaOf } from "./quick-badges.js";
import { esc } from "./text.js";
import { t } from "./lang.js";

export const VIEW_KEY = "sg_lamp_view", HOME = "groups";
const SHOW = new Set(["groups", "each", "own"]), attrs = (h, e) => (h.states[e] || {}).attributes || {};
const plain = (s) => String(s || "").trim().toLowerCase(), called = (h, e) => plain(attrs(h, e).friendly_name || e);
const stem = (h, e) => called(h, e).replace(/[\d\s.:_\-–·]+/g, "");   // "Ceiling lamp 1" and "Ceiling lamp 2" are bulbs of one fitting

function membersOf(h, e, depth = 0) {
  const l = attrs(h, e).entity_id; if (!Array.isArray(l) || depth > 4) return [e];
  return [...new Set(l.filter((x) => h.states[x]).flatMap((x) => membersOf(h, x, depth + 1)))];
}
let seen = null;   // the groups of the home: asked for once per room, so it is kept as long as the states are the same
function allGroups(h) {
  if (seen && seen.states === h.states && seen.reg === h.entities) return seen.list;
  const list = Object.keys(h.states).filter((e) => e.startsWith("light.") && Array.isArray(attrs(h, e).entity_id) && !((h.entities || {})[e] || {}).hidden).map((entity) => ({ entity, members: membersOf(h, entity) }));
  seen = { states: h.states, reg: h.entities, list }; return list;
}
export function groupsIn(h, lights) {
  const own = new Set(lights);
  return allGroups(h).filter((g) => g.members.length > 1 && g.members.every((e) => own.has(e)) && canControl(h, g.entity)).sort((a, b) => b.members.length - a.members.length || (a.entity < b.entity ? -1 : 1));
}
/** A group that is the room itself says no more than the room's own switch. */
function isRoom(h, g, room, lights) {
  const a = attrs(h, g.entity), n = called(h, g.entity); if (a.is_hue_group || /^(room|zone)$/i.test(a.hue_type || "")) return true;
  if (n === plain(room.nameLabel) || g.members.some((e) => { const x = (h.areas || {})[areaOf(h, e)]; return x && plain(x.name) === n; })) return true;
  return g.members.length === lights.length && new Set(g.members.map((e) => stem(h, e))).size > 1;
}
const one = (entity) => ({ entity, members: null });

/** What the room shows: its own choice, else the home's. */
export const showOf = (view, id) => { const r = ((view || {}).rooms || {})[id]; return r && SHOW.has(r.show) ? r.show : (view || {}).home === "each" ? "each" : HOME; };
export function units(h, room, view) {
  const lights = (room.lights || []).filter((e) => h.states[e]), show = showOf(view, room.id); if (show === "each") return { rows: lights.map(one), rest: [] };
  const all = groupsIn(h, lights), left = new Set(lights), rows = [], take = (g) => { rows.push(g); g.members.forEach((e) => left.delete(e)); };
  if (show === "own") {
    const list = view.rooms[room.id].list; for (const e of new Set(Array.isArray(list) ? list : [])) { const g = all.find((x) => x.entity === e); if (g) take(g); else if (lights.includes(e)) { rows.push(one(e)); left.delete(e); } }
    return { rows, rest: [...left] };
  }
  // the smallest first: a dimmer on the wall can hold a fitting and a lamp beside it, and then the fitting is the lamp
  for (const g of [...all].reverse()) if (g.members.every((e) => left.has(e)) && !isRoom(h, g, room, lights)) take(g);
  return { rows: [...rows, ...[...left].map(one)], rest: [] };
}

/** A new value to save. what: "room" (value: home, groups, each, own), "home" (groups, each) or "pick" (value: the entity to put in or take out). */
export function change(v, h, room, what, value) {
  const now = { ...(v && typeof v === "object" ? v : {}), rooms: { ...((v || {}).rooms || {}) } }, was = now.rooms[room.id];
  if (what === "home") now.home = value === "each" ? "each" : HOME;
  else if (what === "room" && value === "home") delete now.rooms[room.id];
  // a list of one's own begins with what is shown now, and is remembered while something else is tried
  else if (what === "room" && SHOW.has(value)) now.rooms[room.id] = { ...(was || {}), show: value, ...(value === "own" && !(was && Array.isArray(was.list)) ? { list: units(h, room, now).rows.map((r) => r.entity) } : {}) };
  else if (what === "pick" && was) { const l = Array.isArray(was.list) ? was.list : []; now.rooms[room.id] = { ...was, list: l.includes(value) ? l.filter((e) => e !== value) : [...l, value] }; }
  return now;
}

const stores = new WeakMap();
export class LampView {
  constructor() { this.v = null; this.told = new Set(); this.line = Promise.resolve(); }
  put(v) { this.v = v && typeof v === "object" ? v : null; for (const f of this.told) f(); }
  start(h) { if (!this.on && h.connection?.subscribeMessage) { this.on = true; follow(h, VIEW_KEY, (v) => this.put(v)); } return this; }
  rows(h, room) { return units(h, room, this.v); }
  /** One after the other, each on what is saved: quick taps, or two screens, do not take away each other's choice. */
  set(h, room, what, value) {
    const run = async () => {
      const L = await import(new URL("../datasource.js" + new URL(import.meta.url).search, import.meta.url).href);
      this.put(await L.readAndWrite(L.haSource(() => h), VIEW_KEY, (v) => ({ write: change(v, h, room, what, value) })));
    };
    const p = this.line.then(run); this.line = p.catch(() => {}); return p;
  }
}
export function lampViewOf(h) { const c = (h && h.connection) || LampView; if (!stores.has(c)) stores.set(c, new LampView()); return h ? stores.get(c).start(h) : stores.get(c); }

export const CSS = `
  .lv{margin:0 0 8px;padding:4px 12px 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r)}.lv fieldset{margin:0;padding:0;border:0;min-width:0}.lv legend{padding:10px 0 2px;font-weight:var(--sg-vikt-halv,600)}
  .lv label{display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer;overflow-wrap:anywhere}.lv label.in{margin-left:34px}.lv input{flex:none;width:22px;height:22px;margin:0;accent-color:var(--sg-tand-kant)}.lv label span{flex:1;min-width:0}.lv small{display:block;font-size:.875rem}
  .lv input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.ark .rs-h .lv-k{margin-left:auto}.rs-h:has(.lv-k){align-items:center}
  .lv-in{list-style:none;margin:0;padding:0 0 4px 34px}.lv-in>li{border-top:1px solid var(--sg-kant)}.ark .lv-u{flex:none;width:44px;min-width:44px;min-height:44px;padding:0;border:0;background:none;justify-content:center}
  .lv-u i{width:9px;height:9px;border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}.lv-u[aria-expanded=true] i{transform:translateY(2px) rotate(225deg)}
  .ark .lampor li.lb.lb-gr{grid-column:1/-1;grid-template-columns:minmax(0,1fr) auto;align-items:center}
`;
const WORDS = { groups: "Groups together", each: "Every light on its own", own: "Choose which" };
/** name(e): what the lamp is called in this room. */
export function choiceHtml(h, room, view, name) {
  const mine = ((view || {}).rooms || {})[room.id], now = mine && SHOW.has(mine.show) ? mine.show : "home", home = (view || {}).home === "each" ? "each" : HOME, lights = (room.lights || []).filter((e) => h.states[e]);
  const radio = (group, value, on, text, sub = "") => `<label><input type="radio" name="lv-${group}" data-sheet="lv" data-w="${group}" data-v="${value}"${on ? " checked" : ""}><span>${esc(text)}${sub ? `<small>${esc(sub)}</small>` : ""}</span></label>`;
  const list = now === "own" && Array.isArray(mine.list) ? mine.list : [], tick = (e, sub) => `<label class="in"><input type="checkbox" data-sheet="lv" data-w="pick" data-v="${esc(e)}"${list.includes(e) ? " checked" : ""}><span>${esc(name(e))}${sub ? `<small>${esc(sub)}</small>` : ""}</span></label>`;
  return `<div class="lv"><fieldset><legend>${esc(t(h, "Show in {r}", { r: room.nameLabel }))}</legend>${radio("room", "home", now === "home", t(h, "As in the rest of the home"), t(h, WORDS[home]))}${["groups", "each", "own"].map((k) => radio("room", k, now === k, t(h, WORDS[k]))).join("")}${now === "own"
    ? groupsIn(h, lights).map((g) => tick(g.entity, t(h, "{n} lights together", { n: g.members.length }))).join("") + lights.map((e) => tick(e)).join("") : ""}</fieldset>
    <fieldset><legend>${esc(t(h, "The rest of the home"))}</legend>${["groups", "each"].map((k) => radio("home", k, home === k, t(h, WORDS[k]))).join("")}</fieldset>
    <p>${esc(t(h, "Groups come from Home Assistant. The choice is saved for everyone."))}</p></div>`;
}
/** The browser keeps what was ticked by hand; after a redraw it follows what is saved. */
export const follows = (root) => root.querySelectorAll(".lv input").forEach((x) => { const on = x.hasAttribute("checked"); if (x.checked !== on) x.checked = on; });
