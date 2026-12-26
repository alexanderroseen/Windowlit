// A Home of one's own on the phone: what lies on it and in which order, chosen by each account for itself. Fetched only by those who have chosen, and by those who are about to.
// The choice is a list of what is on Home, from the top: [{ id, name }]. Where it is kept, and who is asked for it, stands in dashboard-home.js (whose, askOwn).
//   "state"                    the headline and what needs someone. It is always there, and goes first by itself when something has to be done
//   "house" "agenda" "people" "camera"            the parts Home already has, moved and not copied
//   "locks" "doors" "lights" "day" "bins" "parcels" "tasks"   the rows of the state card
//   "music" "bus" "power"      the tiles
//   "room:<id>", a lamp or a scene by its entity   a row with a switch, or a button that starts the scene
// name is what it was called when it was chosen, for the day it is no longer in Home Assistant: then the row stays and says so, until someone takes it away.
// The order is changed with buttons. Every change is saved at once; what could not be saved stays on this screen, says so, and is tried again.
import { stateHtml, row, rowsOf, lampRow, tilesHtml, choiceOf, keep, OWN_KEY } from "./dashboard-home.js";
import { watched, people, entries, entry, dead, starting } from "./dashboard-state.js";
import { LightList, lightScenes } from "./dashboard-lighting.js";
import { lineText } from "./dashboard-rooms.js";
import { canDim, isOn, pctOf } from "./quick-lamp-sheet.js";
import { canControl } from "./quick-model.js";
import { partLight } from "./light-parts.js";
import { areaOfEntity } from "./room-facts.js";
import { nameLabel } from "./home-status.js";
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, loc, byName } from "./lang.js";

const SAVE_MS = 10e3, UNDO_MS = 8e3, MANY = 12;
/** Everything that is not a room, a lamp or a scene, in the order Home has for everyone. in: "" stands alone, "row" in a card with others, "tile" beside others. */
export const PARTS = {
  house: { icon: "home", name: "The house" }, state: { icon: "info", name: "The state of the home" }, locks: { in: "row", icon: "read", name: "Locks" }, doors: { in: "row", icon: "door", name: "Doors and windows" }, lights: { in: "row", icon: "lampItem", name: "Lights" },
  day: { in: "row", icon: "moon", name: "Good night and Before you go" }, bins: { in: "row", icon: "bin", name: "Bin collection" }, parcels: { in: "row", icon: "parcel", name: "Parcels" }, tasks: { in: "row", icon: "tasks", name: "To do" },
  agenda: { icon: "calendar", name: "Calendar" }, people: { icon: "person", name: "People" }, camera: { icon: "camera", name: "Camera" }, music: { in: "tile", icon: "sound", name: "Music" }, bus: { in: "tile", icon: "bus", name: "Bus" }, power: { in: "tile", icon: "lightning", name: "Power now" },
};
const kindOf = (id) => (PARTS[id] ? PARTS[id].in || id : id.startsWith("room:") ? "row" : /^(light|scene)\.[a-z0-9_]+$/.test(id) ? "row" : "");
/** The items as they stand under each other: rows that follow each other share a card, and those just after the headline lie in its card. */
export function blocks(items) {
  const l = items.some((x) => x.id === "state") ? items : [{ id: "state" }, ...items], out = [];
  for (const x of l) { const k = kindOf(x.id), last = out.at(-1); if (!k) continue; if (k === "row" && last && last.rows) last.rows.push(x); else if (k === "tile" && last && last.tiles) last.tiles.push(x.id); else out.push(x.id === "state" ? { k: "state", rows: [] } : k === "row" ? { k: "rows", rows: [x] } : k === "tile" ? { k: "tiles", tiles: [x.id] } : { k }); }
  return out;
}
/** What Home has for everyone in this home. */
export function common(h, c) {
  const w = watched(h, c), has = { locks: w.locks.length, doors: w.openings.length, day: c.evening !== false, bins: entries(c.bins).length, parcels: entry(c.parcels), agenda: entries(c.calendars).length, people: people(h, c).length, camera: entry(c.camera), bus: c.bus, power: entry((c.energy || {}).power) };
  return Object.keys(PARTS).filter((id) => !(id in has) || has[id]).map((id) => ({ id }));
}
/** The lamps to choose from. A group is a lamp here: it was made to be switched as one. */
export const lamps = (h) => Object.keys(h.states).filter((e) => e.startsWith("light.") && !partLight(h, e) && canControl(h, e));

export const CSS = `
  .home.mine-on{position:relative}.home .mine{order:3;flex:none;display:flex;flex-direction:column;gap:12px;min-width:0}.home .mine>*{order:0!important}.home .grp:empty{display:none}.home.mine-on .hides{order:2}
  .home.mine-on .left>:is(.agenda,.tiles),.home.mine-on .right>:is(.people,.cam){display:none!important}
  .home.mine-on .left>.house{position:absolute;left:0;top:0;width:100%;height:300px;min-height:0;overflow:hidden;visibility:hidden;pointer-events:none}   /* not chosen: it still knows the rooms, and opens their sheets */
  .low .home.mine-on{display:flex;flex-direction:column;height:auto;min-height:100%}.low .home.mine-on :is(.left,.right){display:contents}.low .home.mine-on .time{order:1}.low .home .mine{display:block;columns:2;column-gap:12px}.low .home .mine>*{break-inside:avoid;margin-bottom:12px}.low .home .mine .house{height:calc(var(--d-h,390px) - 110px);min-height:200px}.low .home .mine .cam{display:block;width:100%;height:180px}.low .home .mine .cam[hidden]{display:none}.low .home.mine-on .pick{order:9}
  .home .row.my{padding:0;gap:4px}.home .row.my .to{flex:1;min-width:0;min-height:49px;display:flex;align-items:center;gap:0 12px;padding:6px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}.home .row.my .to .n{flex:1;min-width:0;overflow-wrap:anywhere}.home .row.my .to small{display:block;font-weight:400;font-size:.9375rem;color:var(--d-dim)}.home .row.my .sg-i{color:var(--d-dim)}.home .row.my .sg-i.lit{color:var(--d-lit)}.home .row.my .btn{margin:3px 0}
  .home .row.my .sw{flex:none;width:60px;height:48px;padding:0 0 0 8px;border:0;background:none;display:flex;align-items:center}.home .my .sw i{position:relative;display:block;width:52px;height:30px;box-sizing:border-box;border-radius:15px;border:2px solid var(--d-edge)}.home .my .sw i::after{content:"";position:absolute;left:4px;top:4px;width:18px;height:18px;border-radius:50%;background:var(--d-edge)}
  .home .my .sw[aria-checked=true] i{background:var(--d-lit);border-color:var(--d-lit)}.home .my .sw[aria-checked=true] i::after{left:26px;background:var(--d-card)}.lost .home .my .sw{opacity:.5}@media (prefers-reduced-motion:no-preference){.home .my .sw i::after{transition:left .15s ease-out}}
  .home .eve.own .in>p{padding-bottom:10px}.home .eve.own ul{margin:0;padding:0;list-style:none}.home .eve.own li{display:flex;align-items:center;gap:4px;min-height:56px;padding:6px 0;box-sizing:border-box;border-top:1px solid var(--d-line)}.home .eve.own li>.sg-i,.home .eve.own .add>.sg-i{color:var(--d-dim);margin-right:8px}
  .home .eve.own .w{flex:1;min-width:0;overflow-wrap:anywhere}.home .eve.own .w b{display:block;font-weight:500}.home .eve.own .w small{display:block;font-size:.9375rem;color:var(--d-dim)}.home .eve.own .round[aria-disabled=true]{opacity:.35}
  .home .eve.own h3{margin:20px 0 4px;font-size:1.0625rem;font-weight:600}.home .eve.own .reset{margin:12px 0 0}.home .eve.own details{border-top:1px solid var(--d-line)}.home .eve.own details[hidden]{display:none}
  .home .eve.own summary{min-height:52px;display:flex;align-items:center;gap:10px;cursor:pointer;font-weight:500;list-style:none}.home .eve.own summary::-webkit-details-marker{display:none}.home .eve.own summary .sg-i{width:18px;height:18px;color:var(--d-dim)}.home .eve.own details[open]>summary .sg-i{transform:rotate(90deg)}.home .eve.own summary:focus-visible,.home .eve.own input:focus-visible{outline:3px solid var(--d-main);outline-offset:2px;border-radius:10px}
  .home .eve.own .add{width:100%;min-height:52px;display:flex;align-items:center;gap:4px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}.home .eve.own label{display:block;padding:4px 0 10px;font-size:.9375rem;color:var(--d-dim)}.home .eve.own input{display:block;box-sizing:border-box;width:100%;min-height:46px;margin-top:4px;padding:0 12px;border:1px solid var(--d-edge);border-radius:12px;background:var(--d-inset);color:var(--d-text);font:inherit;font-size:1rem}
  .big .home .eve.own li{flex-wrap:wrap;padding:6px 0}.big .home .eve.own li .w{flex:1 1 calc(100% - 40px)}
`;

export class Own {
  constructor(view) {
    this.view = view; this.card = view.card; this.box = document.createElement("div"); this.box.className = "mine"; this.groups = new Map(); this.html = {}; const card = this.card;
    this.S = new LightList({ hass: () => card.hass, hides: () => card.hides, lost: () => !!card.lost, say: (text, undo) => view.say(text, undo), redraw: () => card.redraw(), rooms: () => { const v = card._views && card._views.rooms; return v && v.S; } });
  }
  get open() { return !!(this.dialog && this.dialog.open); }
  /** Nothing is asked for while someone is choosing, or while a choice has not been saved. */
  get busy() { return this.open || !!this.saving || !!this.unsaved; }
  /** A part of Home that is not on this one. */
  without(el) { return !!this.on && !this.box.contains(el); }

  // ---------- Home ----------
  draw(x) {
    const v = this.view, items = v.choice, plan = blocks(items), first = /^(todo|silent)$/.test(x.s.tone) || !!x.lost; this.x = x; if (first) plan.unshift(...plan.splice(plan.findIndex((b) => b.k === "state"), 1));
    this.feed(items, x); const by = rowsOf(x.s, lampRow(x.h, x.sum), x.day ? [x.day] : []), used = new Set(), want = plan.map((b) => {
      const rows = b.rows ? b.rows.map((i) => (by[i.id] ? by[i.id].map((r) => row(x.lost ? { ...r, ok: false } : r, x.h, !!x.lost)).join("") : PARTS[i.id] ? "" : this.rowHtml(i, x))).join("") : "";
      if (b.k === "state") { const el = v.$(".state"); v.stay(el, () => v.put(".state", stateHtml(x.h, x.s, x.sum, x.said, null, rows))); return el; }
      if (b.k !== "rows" && b.k !== "tiles") return v.$(b.k === "camera" ? ".cam" : "." + b.k);
      const id = b.k + ":" + (b.rows ? b.rows[0].id : b.tiles[0]), html = b.rows ? rows && `<div class="card rest">${rows}</div>` : tilesHtml(x.h, this.card.config, x.now, x.lost, b.tiles); used.add(id);
      let el = this.groups.get(id); if (!el) { el = document.createElement("div"); el.className = b.rows ? "grp" : "tiles"; this.groups.set(id, el); } if (this.html[id] !== html) { this.html[id] = html; v.stay(el, () => morph(el, html)); } return el;
    });
    for (const [id, el] of this.groups) if (!used.has(id)) { el.remove(); this.groups.delete(id); delete this.html[id]; }
    this.place(want.filter(Boolean)); if (this.open) this.list();
  }
  /** Puts the parts in order. The headline alone is moved when only that has changed: the picture of the house begins anew when it is moved. */
  place(want) {
    const v = this.view, box = this.box; if (!this.on) { this.on = true; v.el.classList.add("mine-on"); } if (box.parentNode !== v.el) v.$(".right").after(box);
    const now = [...box.childNodes]; if (now.length === want.length && now.every((n, i) => n === want[i])) return; const root = v.el.getRootNode(), at = root && root.activeElement, st = v.$(".state"), rest = (l) => l.filter((n) => n !== st);
    const a = rest(now), b = rest(want); if (now.includes(st) && a.length === b.length && a.every((n, i) => n === b[i])) box.insertBefore(st, want[want.indexOf(st) + 1] || null);
    else { for (const n of now) if (!want.includes(n)) this.home(n); want.forEach((n, i) => { if (box.childNodes[i] !== n) box.insertBefore(n, box.childNodes[i] || null); }); }
    if (at && at !== root.activeElement && box.contains(at)) at.focus({ preventScroll: true });
  }
  /** Back to where it stands on everyone's Home. */
  home(n) { const v = this.view, L = v.$(".left"), R = v.$(".right"), l = [["house", L], ["agenda", L], ["state", R], ["people", R], ["cam", R]].find(([c]) => n.classList.contains(c)); if (l) l[1].append(n); else n.remove(); }
  /** Home as it is for everyone. */
  off() {
    if (!this.on) return; this.on = false; const v = this.view, L = v.$(".left"), R = v.$(".right"), all = ["time", "house", "agenda", "tiles"].map((c) => (c === "tiles" ? [...L.childNodes].find((n) => n.classList.contains("tiles")) : v.$("." + c))), right = ["back", "state", "visit", "people", "hides", "cam"].map((c) => v.$("." + c));
    v.el.classList.remove("mine-on"); L.append(...all.filter(Boolean)); R.append(...right.filter(Boolean)); this.groups.clear(); this.html = {}; this.box.replaceChildren(); this.box.remove(); v.fitted = "";
  }

  // ---------- rooms, lamps and scenes ----------
  /** The rooms and lamps with a switch, as the list of the Lighting view knows them: the same waiting, the same words when a lamp does not answer. */
  feed(items, { full: h }) {
    const S = this.S, l = []; for (const { id } of items) { const r = id.startsWith("room:") && (this.view.list || []).find((x) => x.id === id.slice(5)); if (r) l.push(r); else if (id.startsWith("light.") && h.states[id]) l.push({ id, name: nameLabel(h, id), lights: [id], usable: canControl(h, id) && !dead(h, id) ? [id] : [], on: isOn(h.states[id]) ? 1 : 0, off: 0, quiet: 0, total: 1, dim: [], outside: false }); }
    S.list = l; for (const x of l) if (S.pending.has(x.id) && S.pending.get(x.id).want === x.on > 0) S.settle(x.id);
  }
  /** What it is called, and whether it can still be found. known: false until there is an answer. */
  about({ id, name }, h) {
    if (PARTS[id]) return { icon: PARTS[id].icon, name: t(h, PARTS[id].name), kind: "", there: true, known: true }; const v = this.view;
    if (id.startsWith("room:")) { const R = v.house && v.house.rooms, r = (R || []).find((x) => x.id === id.slice(5)), l = (v.list || []).find((x) => x.id === id.slice(5)); return { icon: "rooms", kind: "Room", name: (l && l.name) || (r && r.nameLabel) || name || t(h, "Room"), there: !!(r || l), known: !!R || !!v.bare, l }; }
    const s = h.states[id], lamp = id.startsWith("light."); return { icon: lamp ? "lampItem" : "sun", kind: lamp ? "Lamp" : "Light scene", name: s ? nameLabel(h, id) : name || nameLabel(h, id.includes(".") ? id : "x." + id), there: !!s, known: !starting(h), s };
  }
  rowHtml(i, { full: h, lost }) {
    const a = this.about(i, h), id = esc(i.id), no = lost ? ' aria-disabled="true"' : "", plain = (value) => `<div class="row">${icon(a.icon)}<span class="n">${esc(a.name)}</span><span class="v">${esc(value)}</span></div>`;
    if (!a.there) return plain(a.known ? t(h, a.kind === "Room" ? "Not in the home any more" : "Not in Home Assistant") : "–");
    if (a.kind === "Light scene") return `<div class="row my"><div class="to">${icon(a.icon)}<span class="n">${esc(a.name)}</span></div><button type="button" class="btn" data-own="scene" data-id="${id}" aria-label="${esc(t(h, "Start"))}: ${esc(a.name)}"${lost || !canControl(h, i.id) ? ' aria-disabled="true"' : ""}>${esc(t(h, "Start"))}</button></div>`;
    const l = this.S.list.find((x) => x.id === (a.kind === "Room" ? i.id.slice(5) : i.id)), on = !!l && this.S.shown(l), silent = a.s && dead(h, i.id), value = a.kind === "Room" ? (l ? lineText(h, l) : "") : silent ? t(h, "Not responding") : isOn(a.s) ? (canDim(a.s) ? new Intl.NumberFormat(loc(h), { style: "percent" }).format(pctOf(a.s) / 100) : t(h, "lit")) : t(h, "off (light)");
    return `<div class="row my"><button type="button" class="to" data-own="${a.kind === "Room" ? "room" : "light"}" data-id="${id}" aria-haspopup="dialog"${no}>${icon(a.icon, { cls: l && l.on ? "lit" : "" })}<span class="n">${esc(a.name)}${value ? `<small>${esc(value)}</small>` : ""}</span></button>${l && l.usable.length ? `<button type="button" class="sw" role="switch" data-own="sw" data-id="${esc(l.id)}" aria-checked="${on}" aria-label="${esc(a.kind === "Room" ? t(h, "Lights in {a}", { a: a.name }) : a.name)}"${this.S.pending.has(l.id) ? ' aria-busy="true"' : ""}${no}><i></i></button>` : ""}</div>`;
  }

  // ---------- choosing ----------
  get items() { return this.view.choice || common(this.card.hass, this.card.config); }
  build() {
    const h = this.card.hass, d = (this.dialog = document.createElement("dialog")), T = (s) => esc(t(h, s)); d.className = "eve own"; d.setAttribute("aria-labelledby", "own-h");
    d.innerHTML = `<div class="top">${icon("pencil")}<h2 id="own-h">${T("My Home")}</h2><button type="button" class="round fill" data-close aria-label="${T("Close")}">${icon("x")}</button></div><div class="in"><p>${T("Only you see this, on every phone you sign in to. The tablet on the wall and the others in the home keep theirs.")}</p><ul class="now" aria-label="${T("On my Home, from the top")}"></ul><button type="button" class="btn reset" data-own="reset">${T("Back to the standard Home")}</button><h3>${T("More to put on Home")}</h3>${[["parts", "Parts and rows"], ["rooms", "Rooms"], ["lamps", "Lamps"], ["scenes", "Light scenes"]].map(([k, name]) => `<details class="${k}"><summary>${icon("pil-h")}${T(name)}</summary>${k === "lamps" ? `<label>${T("Find a lamp")}<input type="search" autocomplete="off"></label>` : ""}<ul></ul></details>`).join("")}</div><div class="told" role="status"></div><div class="sr said" role="status"></div>`;
    d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); }); d.addEventListener("close", () => this.closed()); d.querySelector("input").addEventListener("input", () => { this.sig = {}; this.list(); }); this.view.el.append(d); this.code = loc(h);
  }
  show() {
    if (this.open || this.card.lost) return; if (this.dialog && this.code !== loc(this.card.hass)) { this.dialog.remove(); this.dialog = null; } if (!this.dialog) this.build(); this.sig = {}; this.view.dialog = this.dialog; this.dialog.querySelector("input").value = ""; this.dialog.querySelector(".said").textContent = ""; this.told(); this.list();
    this.dialog.showModal(); this.dialog.querySelector(".in").scrollTop = 0; this.dialog.dispatchEvent(new CustomEvent("windowlit-sheet", { bubbles: true, composed: true }));   // Back closes it
  }
  list() {
    const h = this.card.hass, v = this.view, c = this.card.config, d = this.dialog, items = this.items, n = items.length, T = (s, x) => esc(t(h, s, x)), has = new Set(items.map((x) => x.id));
    const b = (own, ik, label, i, name, off) => `<button type="button" class="round" data-own="${own}" data-id="${esc(i.id)}" aria-label="${T(label)}: ${esc(name)}"${off ? ' aria-disabled="true"' : ""}>${icon(ik)}</button>`;
    const now = items.map((i, k) => { const a = this.about(i, h), sub = i.id === "state" ? t(h, "Always there. It goes first when something needs doing.") : !a.there && a.known ? t(h, a.kind === "Room" ? "Not in the home any more" : "Not in Home Assistant") : a.kind ? t(h, a.kind) : "";
      return `<li>${icon(a.icon)}<span class="w"><b>${esc(a.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ""}</span>${b("up", "pil-upp", "Move up", i, a.name, !k)}${b("down", "pil-ned", "Move down", i, a.name, k === n - 1)}${i.id === "state" ? "" : b("away", "x", "Remove", i, a.name)}</li>`; }).join("");
    const by = (x, y) => byName(x.name, y.name), all = lamps(h), q = d.querySelector("input").value.trim().toLocaleLowerCase(loc(h)), area = (e) => ((h.areas || {})[areaOfEntity(h, e)] || {}).name || "", S = lightScenes(h, c.scenes);
    const more = { parts: common(h, c).map((x) => ({ id: x.id, name: t(h, PARTS[x.id].name) })), rooms: ((v.house && v.house.rooms) || []).map((r) => ({ id: "room:" + r.id, name: ((v.list || []).find((l) => l.id === r.id) || {}).name || r.nameLabel || r.id })), lamps: all.map((e) => ({ id: e, name: nameLabel(h, e), sub: area(e) })).filter((x) => !q || (x.name + " " + x.sub).toLocaleLowerCase(loc(h)).includes(q)).sort(by), scenes: [...S.own, ...S.rest].map((x) => ({ id: x.entity, name: x.name })) };
    this.put(".now", now); for (const k in more) { const l = more[k].filter((x) => !has.has(x.id)), box = d.querySelector("." + k); box.hidden = !l.length && !(k === "lamps" && q); this.put(`.${k} ul`, l.map((x) => `<li><button type="button" class="add" data-own="add" data-id="${esc(x.id)}" aria-label="${T("Put on Home")}: ${esc(x.name)}"><span class="w"><b>${esc(x.name)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>${icon("plus")}</button></li>`).join("") || `<li>${T("No lamp is called that.")}</li>`); }
    d.querySelector("label").hidden = all.length <= MANY; const r = d.querySelector(".reset"); if (v.choice) r.removeAttribute("aria-disabled"); else r.setAttribute("aria-disabled", "true"); this.bad();
  }
  put(sel, html) { if (this.sig[sel] === html) return; this.sig[sel] = html; morph(this.dialog.querySelector(sel), html); }
  /** The keyboard's place follows what was moved. */
  focus(own, id) { const l = [...this.dialog.querySelectorAll("button")], b = l.find((x) => x.dataset.own === own && x.dataset.id === id); if (b) b.focus(); else this.dialog.querySelector("button").focus(); }

  act({ own, id }, el) {
    const h = this.card.hass; if (own === "sw") return this.S.toggle(id); if (own === "light") return this.card.more(id); if (own === "room") return this.view.house && this.view.house.openRoom(id.slice(5), el);
    if (own === "scene") return this.S.scene({ entity: id, name: nameLabel(h, id) }); if (own === "again") return this.save();
    const l = this.items.map((x) => ({ ...x })), i = l.findIndex((x) => x.id === id), was = this.view.choice, a = this.about(i < 0 ? { id: id || "state" } : l[i], h), say = (s) => { this.dialog.querySelector(".said").textContent = s; };
    if (own === "reset") { this.change(null); this.tell(t(h, "Home is the standard one again."), { label: t(h, "Undo"), ms: UNDO_MS, run: () => this.change(was) }); return; }
    if (own === "up" || own === "down") { const to = i + (own === "up" ? -1 : 1); if (i < 0 || to < 0 || to >= l.length) return; [l[i], l[to]] = [l[to], l[i]]; this.change(l); this.focus(own, id); return say(t(h, "{a}: place {n} of {m}", { a: a.name, n: to + 1, m: l.length })); }
    if (own === "away" && i >= 0 && id !== "state") { l.splice(i, 1); const next = l[Math.min(i, l.length - 1)]; this.change(l); this.focus(next.id === "state" ? "up" : "away", next.id); return this.tell(t(h, "{a} is removed.", { a: a.name }), { label: t(h, "Undo"), ms: UNDO_MS, run: () => this.change(was) }); }
    if (own === "add" && i < 0) { const box = el && el.closest("ul"), k = box ? [...box.querySelectorAll("button")].indexOf(el) : -1; l.push(PARTS[id] ? { id } : { id, name: a.name }); this.change(l); const left = box ? [...box.querySelectorAll("button")] : []; if (left.length) left[Math.min(Math.max(k, 0), left.length - 1)].focus(); else this.focus("up", id); say(t(h, "{a}: place {n} of {m}", { a: a.name, n: l.length, m: l.length })); }
  }

  // ---------- saving ----------
  change(l) { this.told(); this.view.choice = l ? choiceOf({ items: l }) : null; this.unsaved = true; this.failed = false; this.card.redraw(); if (this.open) this.list(); return this.save(); }
  /** One at a time, and always the latest. The answer to an account that is no longer looking is not listened to, and nothing is ever saved for somebody else. */
  async save() {
    if (this.saving) { this.once = true; return; } const v = this.view, id = v.uid, h = this.card.hass, l = v.choice; if (!id || (h.user || {}).id !== id) return;
    const mine = (this.saving = {}); this.once = false; let ok = false, timer;
    try { if (this.card.lost) throw new Error("no contact"); await Promise.race([h.callWS({ type: "frontend/set_user_data", key: OWN_KEY, value: l && { v: 1, items: l } }), new Promise((r, no) => { timer = setTimeout(() => no(new Error("no answer")), SAVE_MS); })]); ok = true; } catch (e) { console.warn("windowlit dashboard: Home was not saved:", (e && e.message) || e); } finally { clearTimeout(timer); }
    if (this.saving !== mine) return; this.saving = null; if (ok) keep(id, l); if (this.once) return this.save(); const had = this.failed; this.failed = !ok; this.unsaved = !ok; if (this.open) this.bad(had && ok); else if (!ok) this.sayBad();
  }
  words() { return t(this.card.hass, "Could not be saved. It is only on this screen until it has been saved."); }
  sayBad() { this.card.say(this.words(), { label: t(this.card.hass, "Try again"), ms: 12e3, run: () => this.save() }); }
  /** In the sheet it stands until it has been saved. saved: it has, after having failed. */
  bad(saved = false) {
    const h = this.card.hass, box = this.dialog.querySelector(".told"), on = box.querySelector("[data-own=again]"); if (!this.failed) { if (on) box.replaceChildren(); if (saved) this.tell(t(h, "Saved")); return; } if (on) return; clearTimeout(this.toldT);
    box.innerHTML = `<span>${esc(this.words())}</span><button type="button" class="btn" data-own="again">${esc(t(h, "Try again"))}</button>`;
  }
  told() { clearTimeout(this.toldT); if (this.dialog) this.dialog.querySelector(".told").replaceChildren(); }
  tell(text, undo) {
    if (!this.open) return this.card.say(text, undo); if (this.failed) return; const box = this.dialog.querySelector(".told"); this.told(); if (!text) return; const p = document.createElement("span"); p.textContent = text; box.append(p);
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.className = "btn"; b.textContent = undo.label; b.onclick = () => { this.told(); this.dialog.querySelector("[data-close]").focus(); undo.run(); }; box.append(b); } this.toldT = setTimeout(() => this.told(), (undo && undo.ms) || 6000);
  }
  closed() { this.told(); if (this.failed) this.sayBad(); }
  /** Another tab, or an alarm. */
  close() { if (this.open) this.dialog.close(); this.S.closed(); }
  /** Somebody else is looking now. */
  leave() { this.saving = null; this.once = this.unsaved = this.failed = false; this.close(); this.S.list = []; for (const id of [...this.S.pending.keys()]) this.S.settle(id); this.off(); }
}
export const open = (view) => new Own(view);
