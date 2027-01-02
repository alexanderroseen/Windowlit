// The settings of the whole dashboard, in Home Assistant's own card editor. Nothing has to be filled in: every part says what the card shows by itself,
// and what is chosen here takes its place. Only what somebody has changed is written, and what this page does not know (YAML) is left as it is.
//   LISTS                       the parts that are a list of entities, in the order the chosen ones are shown
//   pick(old, ids)              the list after a choice: an entity that stays keeps its name and everything else that stands beside it
//   rename(list, id, name)      a name of its own, or none
//   pages                       the home's own pages with any cards (dashboard-pages.js): a card is chosen in a list, and its settings are written in Home Assistant's own YAML field
//   ownGroups(h, c)             the rows of More as they are now, written so that they can be changed
// A picker comes from Home Assistant (ha-form). The rest is drawn here, and a field is never replaced while someone is writing in it.
import { anyPhases, breakerHere, fuseOf, fusesHere } from "./system/phases.js";
import { FOLD_ARROW } from "./fold-arrow.js";
import { watched, people, temperatures, entries, entry, nameOf, bellCamera } from "./dashboard-state.js";
import { lightScenes } from "./dashboard-lighting.js";
import { KINDS, groupsOf } from "./dashboard-more.js";
import { houseConfig } from "./dashboard-home.js";
import { cardTitle, check, choices } from "./dashboard-pages.js";
import { OPENING } from "./home-status.js";
import { guestNote } from "./home-state.js";
import { icon } from "./icons.js";
import { TIMES, ONLY_NAMES, onlyWas, onlyState, onlyOn, onlyOff, onlyKept } from "./quick-model.js";
import { LAYOUTS, homeLayout } from "./home-layout.js";
import { t, lang, loadLanguage } from "./lang.js";
import { keepNames } from "./text.js";
import { needText } from "./feature-needs.js";
import { LOOKS } from "./themes.js";

const GATES = ["garage", "door", "gate", "window"], UNDO_MS = 12e3, CHECK_MS = 500, OWN = "Your own cards";
const names = (h, l) => l.map((x) => nameOf(h, x));
export const LISTS = {
  locks: { title: "Locks", none: "Empty = every lock of the house. The lock of a car is left out.", filter: [{ domain: "lock" }, { domain: "binary_sensor", device_class: "lock" }], now: (h) => names(h, watched(h, {}).locks) },
  openings: { title: "Doors, windows and gates", none: "Empty = every door, window and gate in the home. The inside doors chosen in the 3D view, and the doors of a car, a fridge and the like, are left out.", filter: [{ domain: "binary_sensor", device_class: [...OPENING] }, { domain: "cover", device_class: GATES }], now: (h) => names(h, watched(h, {}).openings) },
  persons: { title: "People", none: "Empty = every person in the home.", filter: [{ domain: "person" }], now: (h) => people(h, {}).map((p) => p.name) },
  temperatures: { title: "Temperatures", none: "Empty = the weather outdoors.", most: 3, filter: [{ domain: "weather" }, { domain: "climate" }, { domain: "sensor", device_class: "temperature" }], now: (h) => temperatures(h, {}).map((x) => `${x.label} ${x.value}`) },
  media: { title: "Speakers", none: "Empty = the speaker that is playing, and nothing when it is quiet.", filter: [{ domain: "media_player" }] },
  calendars: { title: "Calendars", none: "Empty = no calendar is shown, because guests can see a screen on the wall.", filter: [{ domain: "calendar" }] },
  bins: { title: "Bin collection", none: "Empty = the collection of waste is not shown. Home shows it from a week before.", needs: "binCalendar", filter: [{ domain: "calendar" }] },
  scenes: { title: "Light scenes", none: "Empty = the two that are used the most, and the rest under More scenes. The first two chosen here get a button of their own.", filter: [{ domain: "scene" }], now: (h) => lightScenes(h, []).rest.map((x) => x.name) },
};
const PARTS = [["The home", ["locks", "openings", "persons", "fuse"]], ["Temperatures", ["temperatures"]], ["Camera and doorbell", ["camera", "doorbell"]], ["Music", ["media"]], ["Calendars", ["calendars"]], ["Bins and parcels", ["bins", "parcels"]], ["Light scenes", ["scenes"]], ["More", ["groups"]], [OWN, ["pages"]], ["Guests", ["guest", "childGuard_entity"]], ["Appearance", ["only", "layout", "theme", "look", "time", "dots", "signs", "far", "view3d"]]];
const ONES = {
  camera: { title: "Camera on Home", none: "Empty = no camera is shown, because guests can see a screen on the wall.", filter: [{ domain: "camera" }] },
  parcels: { title: "Parcels", none: "Empty = parcels are not shown.", needs: "parcels", filter: [{ domain: "sensor" }] },
  guest: { title: "Guest mode", none: "While it is on, locks, cameras, calendars, people and history are not shown. Alarms always are. It hides, it does not protect. Empty = the home's own switch for guests.", filter: [{ domain: ["input_boolean", "binary_sensor"] }] },
  childGuard_entity: { title: "Babysitter mode", none: "The same, but whether the doors are locked is seen. Empty = the switch the 3D view follows.", filter: [{ domain: ["input_boolean", "binary_sensor"] }] },
  doorbell: { title: "Doorbell", none: "When someone rings the camera is shown for a minute. Empty = nothing happens.", filter: [{ domain: "event" }, { domain: "binary_sensor" }, { domain: ["button", "input_button"] }] },
};

const idOf = (x) => (entry(x) || {}).entity || "", list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
export function pick(old, ids) { const had = new Map(list(old).map((x) => [idOf(x), x])); return [...new Set(ids)].filter(Boolean).map((e) => had.get(e) || e); }
/** Without a name of its own, and with nothing else beside it, an entity is only its id. */
export function named(x, name) {
  const { name: _, ...rest } = typeof x === "string" ? { entity: x } : x, own = String(name || "").trim(); if (own) { const { entity, ...more } = rest; return { entity, name: own, ...more }; }
  return Object.keys(rest).length > 1 ? rest : rest.entity;
}
export const rename = (l, id, name) => list(l).map((x) => (idOf(x) === id ? named(x, name) : x));
/** A copy of the settings with one of them changed; nothing chosen = the setting is taken away. */
export function put(c, key, v) { const out = { ...c }; if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) delete out[key]; else out[key] = v; return out; }
export const ownGroups = (h, c) => groupsOf(h, { ...c, groups: undefined }).map((g) => ({ title: g.title, rows: g.rows.map((r) => (r.kind ? { state: r.kind } : { name: r.name, icon: r.icon, path: r.path })) }));

// "Only function" (quick-model.js) on the dashboard: its theme, and three settings of the house in it. The house has no weather and no effects from the start.
const PLAIN = { theme: "auto", time_of_day: "auto", weather: false, effects: "off" }, obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const four = (c) => { const i = obj(obj(c.house).image); return { theme: c.theme || undefined, time_of_day: i.time_of_day, weather: i.weather, effects: i.effects }; };
/** Settings of the picture of the house. What nobody has chosen is not written, and nothing empty is left behind. */
export function putPicture(c, v) { let i = obj(obj(c.house).image); for (const k of Object.keys(v)) i = put(i, k, v[k]); return put(c, "house", some(put(obj(c.house), "image", some(i)))); }
const some = (o) => (Object.keys(o).length ? o : undefined);
export const dashOnly = (c) => onlyState(four(c), onlyWas(c.only_function_before), PLAIN);
export function setDashOnly(c, on) {
  const was = onlyWas(c.only_function_before), r = on ? onlyOn(four(c), was, PLAIN, "dark") : { now: onlyOff(was) }, { theme, ...picture } = r.now;
  return put(putPicture(put(c, "theme", theme), picture), "only_function_before", r.was);
}
/** After a change by hand. The settings themselves when there is nothing to remember or forget. */
export function keepDashOnly(before, c) { const was = onlyWas(c.only_function_before), w = onlyKept(four(before), onlyWas(before.only_function_before), four(c), was, PLAIN); return !w === !was ? c : put(c, "only_function_before", w); }

const CSS = `${FOLD_ARROW}
  :host{display:block;direction:ltr;color:var(--primary-text-color);font-size:1rem;line-height:1.4}*{box-sizing:border-box}
  p{margin:4px 0 10px;overflow-wrap:anywhere}.help{color:var(--secondary-text-color);font-size:.875rem}
  details{border:1px solid var(--divider-color);border-radius:12px;margin:8px 0;padding:0 12px}details[open]{padding-bottom:12px}
  summary{min-height:48px;display:flex;align-items:center;gap:8px;cursor:pointer;font-weight:500;overflow-wrap:anywhere}summary::-webkit-details-marker{display:none}summary small{margin-left:auto;font-weight:400;color:var(--secondary-text-color);text-align:right}
  h4{margin:14px 0 2px;font-size:1rem;font-weight:500}ha-form{display:block;margin:6px 0;direction:var(--direction,ltr)}
  label.f{display:flex;flex-wrap:wrap;align-items:center;gap:2px 12px;margin:6px 0}label.f>span{flex:1 1 9rem;min-width:0;overflow-wrap:anywhere}
  input,select{flex:2 1 11rem;min-width:0;width:100%;min-height:44px;padding:0 10px;border:1px solid var(--secondary-text-color);border-radius:8px;background:var(--card-background-color);color:inherit;font:inherit}
  button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:44px;padding:0 12px;border:1px solid var(--secondary-text-color);border-radius:10px;background:transparent;color:inherit;font:inherit;cursor:pointer}button[aria-disabled=true]{opacity:.5;cursor:default}
  label.c{display:flex;align-items:center;gap:10px;min-height:44px;margin:6px 0 0;cursor:pointer}label.c input{flex:none;width:24px;height:24px;min-height:0;padding:0;accent-color:var(--primary-color)}
  .line{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.row{border-radius:10px;background:var(--secondary-background-color);border-color:transparent}
  :is(button,summary,input,select):focus-visible{outline:3px solid var(--primary-color);outline-offset:2px}
  .undo{position:sticky;bottom:0;z-index:1;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0;padding:6px 12px;border-radius:10px;background:var(--primary-text-color);color:var(--card-background-color)}.undo:empty{display:none}.undo span{flex:1}.undo button{border-color:currentColor}
  .sg-i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}`;
const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v !== undefined && v !== false) e.setAttribute(k, v === true ? "" : v); e.append(...kids.filter((x) => x !== null && x !== undefined)); return e; };

export class DashboardEditor extends HTMLElement {
  setConfig(c) { this.c = c || {}; if (this.shadowRoot && this.h) this.draw(); }
  set hass(h) {
    const first = !this.h; this.h = h; keepNames(h, this.shadowRoot); if (first) { const was = lang(h); loadLanguage(h).then((changed) => { if (changed || lang(this.h) !== was) this.fresh(); }); }   // the card beside it may have asked for the language first
    if (first && this.shadowRoot && this.c) this.draw(); else if (this.forms) for (const f of this.forms.values()) f.hass = h;
    this.tellGuest?.();
  }
  connectedCallback() { if (!this.shadowRoot) this.attachShadow({ mode: "open" }); keepNames(this.h, this.shadowRoot); if (this.h && this.c) this.draw(); }
  disconnectedCallback() { clearTimeout(this.undoT); }
  T(s, v) { return t(this.h, s, v); }
  fresh() { this.sig = ""; if (this.c && this.shadowRoot) this.draw(); }
  /** Says it to Home Assistant. undo: what to call the change in the line with Undo; a choice in a field needs none. */
  save(c, undo = "") {
    const was = this.c; this.c = c = keepDashOnly(was, c); clearTimeout(this.undoT); this.undo = undo ? { text: undo, was } : null; if (undo) this.undoT = setTimeout(() => { this.undo = null; this.undoLine(); }, UNDO_MS);
    this.draw(); this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: c }, bubbles: true, composed: true }));
  }
  undoLine() {
    const box = this.shadowRoot.querySelector(".undo"), u = this.undo; if (!box) return;
    box.replaceChildren(...(u ? [el("span", {}, u.text), el("button", { type: "button", onclick: () => { const own = u.was.pages !== this.c.pages; if (own) this.focusOn = "p:" + OWN; this.save(u.was); if (!own) this.shadowRoot.querySelector("[data-more] summary")?.focus(); } }, this.T("Undo"))] : []));
  }

  // ---------- drawing ----------
  // The page is only built anew when it has other parts than before (an entity more, a row less). A new value is put into the field that is there.
  draw() {
    const h = this.h, sr = this.shadowRoot, c = this.c, at = sr.activeElement, focus = this.focusOn || (at && at.dataset && at.dataset.k); this.focusOn = "";
    const sig = JSON.stringify([lang(h), Object.keys(LISTS).map((k) => entries(c[k]).map((x) => x.entity)), anyPhases(h) || !!fuseOf(c, h), !!entry(c.camera), !!entry(c.doorbell), !!entry(c.guest), !Array.isArray(c.groups) ? 0 : c.groups.map((g) => list(g && g.rows).length), ...(Array.isArray(c.pages) ? [c.pages.map((p) => list(p && p.cards).length), (window.customCards || []).length] : [])]);
    if (sig !== this.sig) {
      this.sig = sig; this.opened ||= new Set(); const keep = this.forms || new Map(); this.forms = new Map(); this.kept = keep; this.values = [];
      sr.replaceChildren(el("style", {}, CSS), el("p", {}, this.T("Nothing has to be filled in: the card shows what the home has. Choose here when it should show something else.")), el("p", { class: "help" }, this.T("The card fills the screen. Give it a page of its own: a view of the type Panel (single card).")),
        ...PARTS.map(([title, keys]) => this.part("p:" + title, title, () => keys.flatMap((k) => this.field(k)), { more: title === "More" })), el("div", { class: "undo", role: "status" }));
      this.kept = null;
    }
    this.values.forEach((f) => f()); this.undoLine();
    if (focus) { const f = [...sr.querySelectorAll("[data-k]")].find((x) => x.dataset.k === focus); if (f && f !== sr.activeElement) f.focus(); }
  }
  part(id, title, inside, { more = false, row = false } = {}) {
    const name = el("span", {}, typeof title === "string" ? this.T(title) : ""), d = el("details", { open: this.opened.has(id), class: row ? "row" : undefined, "data-more": more || undefined, ontoggle: () => { this.opened[d.open ? "add" : "delete"](id); } }, el("summary", { "data-k": id }, name), ...inside());
    this.values.push(() => { if (typeof title === "function") name.textContent = title(); if (d.open !== this.opened.has(id)) d.open = !d.open; }); return d;
  }
  field(k) { return k === "groups" ? this.groups() : k === "pages" ? this.pages() : k === "theme" ? this.theme() : k === "layout" ? this.layout() : k === "fuse" ? this.fuse() : k === "look" ? this.look() : k === "only" ? this.only() : k === "time" ? this.time() : k === "dots" ? this.onHouse(k, "lamp_dots", "Lamps as dots", "A filled dot is a lamp that is on, a ring one that is off or not responding.") : k === "signs" ? this.onHouse(k, "room_signs", "Signs on the rooms", "The name and the temperature of each room, on the picture of the house.") : k === "far" ? this.far() : k === "view3d" ? this.text3d() : ONES[k] ? this.one(k) : this.many(k); }
  /** Home Assistant's own picker. It is kept as long as it is asked for, so that it does not close in the middle of a choice. */
  form(key, label, selector, value, change) {
    const f = this.kept?.get(key) || el("ha-form"), schema = [{ name: "v", selector }]; this.forms.set(key, f);
    f.hass = this.h; f.computeLabel = () => label; if (JSON.stringify(f.schema) !== JSON.stringify(schema)) f.schema = schema;
    if (f._heard) f.removeEventListener("value-changed", f._heard); f._heard = (e) => { e.stopPropagation(); change((e.detail.value || {}).v); }; f.addEventListener("value-changed", f._heard);
    this.values.push(() => { const v = value(), s = JSON.stringify(v ?? null); if (f._v !== s) { f._v = s; f.data = v === undefined ? {} : { v }; } }); return f;
  }
  input(key, label, value, change, holder = "") {
    const i = el("input", { type: "text", "data-k": key, onchange: () => change(i.value.trim()) });
    this.values.push(() => { if (this.shadowRoot.activeElement !== i || !i.value) i.value = value() ?? ""; i.placeholder = typeof holder === "function" ? holder() : holder; }); return el("label", { class: "f" }, el("span", {}, label), i);
  }
  select(key, label, options, value, change) {
    const s = el("select", { "data-k": key, onchange: () => change(s.value) }, ...options.map(([v, name]) => el("option", { value: v }, name))); this.values.push(() => { s.value = value(); }); return el("label", { class: "f" }, el("span", {}, label), s);
  }
  nowLine(l) { return l && l.length ? el("p", { class: "help" }, this.T("Shown now: {a}", { a: l.slice(0, 6).join(", ") + (l.length > 6 ? ` … (${l.length})` : "") })) : null; }

  /** What has to be in Home Assistant for it, as in the settings of the 3D view. */
  needs(X) { return X.needs ? el("p", { class: "help" }, needText(this.h, X.needs)) : null; }
  many(k) {
    const L = LISTS[k], l = entries(this.c[k]), set = (v) => this.save(put(this.c, k, v));
    return [el("h4", {}, this.T(L.title)), el("p", { class: "help" }, this.T(L.none)), this.needs(L), l.length || !L.now ? null : this.nowLine(L.now(this.h)),
      this.form(k, this.T("Chosen here"), { entity: { multiple: true, reorder: true, filter: L.filter } }, () => entries(this.c[k]).map((x) => x.entity), (v) => set(pick(this.c[k], v || []))),
      L.most && l.length > L.most ? el("p", { role: "status" }, this.T("Only the first {n} are shown.", { n: L.most })) : null, ...this.names(k, l, (id, name) => set(rename(this.c[k], id, name)), () => this.c[k])];
  }
  /** What each chosen one is called on the card. Without a name of its own it is called what it is called in Home Assistant. */
  names(key, l, change, now) {
    return l.map((x) => this.input(`${key}|${x.entity}`, this.T("Name of {a}", { a: nameOf(this.h, { entity: x.entity }) }), () => (entries(now()).find((y) => y.entity === x.entity) || {}).name, (v) => change(x.entity, v), nameOf(this.h, { entity: x.entity })));
  }
  one(k) {
    const O = ONES[k], x = entry(this.c[k]), keep = (e) => (k === "childGuard_entity" || k === "guest" ? e : k === "doorbell" ? { ...entry(this.c[k]), entity: e } : pick(this.c[k], [e])[0]);
    return [el("h4", {}, this.T(O.title)), el("p", { class: "help" }, this.T(O.none)), this.needs(O), this.form(k, this.T("Chosen here"), { entity: { filter: O.filter } }, () => idOf(this.c[k]) || undefined, (e) => this.save(put(this.c, k, e ? keep(e) : undefined))),
      ...(k === "guest" ? [this.guestLine()] : []),
      ...(k === "camera" && x ? this.names(k, [x], (id, name) => this.save(put(this.c, k, named(this.c[k], name))), () => this.c[k]) : []),
      ...(k === "doorbell" && x ? [this.form("doorbell camera", this.T("Camera at the door"), { entity: { filter: ONES.camera.filter } }, () => idOf(entry(this.c.doorbell)?.camera) || undefined, (e) => this.save(put(this.c, k, put(entry(this.c.doorbell), "camera", e)))), el("p", { class: "help" }, this.T("Empty = the doorbell's own camera, or the camera on Home if it has none.")), this.bellLine()] : [])];
  }
  /** Which camera is shown when none is chosen. */
  bellLine() {
    const p = el("p", { role: "status" }); this.values.push(() => { const b = entry(this.c.doorbell), c = b && !entry(b.camera) && (bellCamera(this.h, b.entity) || entry(this.c.camera)), s = c ? this.T("Shown now: {a}", { a: nameOf(this.h, c) }) : ""; if (p.textContent !== s) p.textContent = s; p.hidden = !s; }); return p;
  }
  /** Which switch is listened to, or that there is none. It follows Home Assistant, for one that is made or renamed while the settings are open. */
  guestLine() {
    const p = el("p", { role: "status" }), tell = this.tellGuest = () => { const s = guestNote(this.h, this.c); if (p.textContent !== s) p.textContent = s; p.hidden = !s; }; this.values.push(tell); return p;
  }
  /** Only in a home where a meter tells the phases apart. */
  fuse() { if (!anyPhases(this.h) && !fuseOf(this.c, this.h)) return []; const now = () => String(fuseOf(this.c, this.h) || ""), all = [...new Set([...fusesHere(this.h), fuseOf(this.c, this.h)])].filter(Boolean).sort((a, b) => a - b); return [this.select("fuse", this.T(breakerHere(this.h) ? "Main breaker" : "Main fuse"), [["", this.T("Not chosen")], ...all.map((n) => [String(n), `${n} A`])], now, (v) => this.save(put(this.c, "main_fuse", Number(v) || undefined))), el("p", { class: "help" }, this.T(breakerHere(this.h) ? "Electricity then shows how near each leg is to the breaker. The size is on the handle of the breaker at the top or bottom of the panel." : "Electricity then shows how near each phase is to the fuse. The size is on the fuse or in the contract with the grid company."))]; }
  layout() { return [this.select("layout", this.T("Layout of Home"), LAYOUTS.map(([v, s]) => [v, this.T(s)]), () => homeLayout(this.c), (v) => this.save(put(this.c, "home_layout", v === "overview" ? undefined : v))), el("p", { class: "help" }, this.T("Full picture shows the house over the whole page, with the cards on top of it. A screen can choose for itself under More, Settings."))]; }
  theme() { return [this.select("theme", this.T("Colour theme"), [["", this.T("Follow Home Assistant")], ["light", this.T("Light")], ["dark", this.T("Dark")]], () => (/^(light|dark)$/.test(this.c.theme) ? this.c.theme : ""), (v) => this.save(put(this.c, "theme", v)))]; }
  look() { return [this.select("look", this.T("Colours of this card"), LOOKS.map(([v, s]) => [v, this.T(s)]), () => (LOOKS.some(([v]) => v === this.c.look) ? this.c.look : ""), (v) => this.save(put(this.c, "look", v || undefined)))]; }
  only() {
    const i = el("input", { type: "checkbox", "data-k": "only", "aria-describedby": "only-help only-now", onchange: () => this.save(setDashOnly(this.c, i.checked)) }), now = el("p", { id: "only-now", role: "status" });
    this.values.push(() => { const s = dashOnly(this.c); i.checked = s.state === "on"; now.hidden = !(i.indeterminate = s.state === "partly"); now.textContent = now.hidden ? "" : this.T("Partly on. Set in another way: {a}.", { a: s.rest.map((k) => this.T(ONLY_NAMES[k])).join(", ") }); });
    return [el("label", { class: "c" }, i, el("span", {}, this.T("Only function"))), el("p", { class: "help", id: "only-help" }, this.T("Dark colours, the house always as at night, and no weather or effects in the picture. Lamps, doors, alarms, the clock and the weather in words are as before. Turned off, everything is as you had it.")), now];
  }
  time() {
    return [this.select("time", this.T("Time of day"), TIMES.map(([v, s]) => [v, this.T(s)]), () => { const v = four(this.c).time_of_day; return TIMES.some(([x]) => x === v) ? v : "auto"; }, (v) => this.save(putPicture(this.c, { time_of_day: v === "auto" ? undefined : v }))), el("p", { class: "help" }, this.T("The picture of the house. The clock and the weather in words always say what it is now."))];
  }
  /** Something on the picture of the house that is shown until it is turned off here, or listed under house.image.hide. */
  onHouse(k, key, name, help) {
    const i = el("input", { type: "checkbox", "data-k": k, "aria-describedby": `${k}-help`, onchange: () => { const im = obj(obj(this.c.house).image), l = [].concat(im.hide || []); this.save(putPicture(this.c, { [key]: i.checked ? (l.includes(key) || im.hide === "all" ? true : undefined) : false })); } });
    this.values.push(() => { const shown = houseConfig({ house: this.c.house }).image.hide; i.checked = shown !== "all" && !shown.includes(key); });
    return [el("label", { class: "c" }, i, el("span", {}, this.T(name))), el("p", { class: "help", id: `${k}-help` }, this.T(help))];
  }
  far() { return [this.select("far", this.T("When nobody is near"), [["", this.T("Large text after a minute, on a touch screen")], ["yes", this.T("Large text after a minute, on every screen")], ["no", this.T("Nothing changes")]], () => (this.c.far === true ? "yes" : this.c.far === false ? "no" : ""), (v) => this.save(put(this.c, "far", v === "yes" ? true : v === "no" ? false : undefined))), el("p", { class: "help" }, this.T("The state of the home, to be read from three metres. A press shows everything again. Never on a phone."))]; }
  text3d() { return [this.input("view3d", this.T("Page for the 3D view"), () => this.c.view3d, (v) => this.save(put(this.c, "view3d", v)), "/windowlit"), el("p", { class: "help" }, this.T("Where Open in 3D leads. Empty = Windowlit in the sidebar."))]; }

  // ---------- More ----------
  groups() {
    if (!Array.isArray(this.c.groups) || !this.c.groups.length) return [el("p", { class: "help" }, this.T("The rows follow what the home has. Choose them yourself to change the names and the order, or to add pages of your own.")), this.nowLine(groupsOf(this.h, this.c).flatMap((g) => g.rows.map((r) => r.name))),
      el("button", { type: "button", "data-k": "own", onclick: () => { this.focusOn = "auto"; const g = ownGroups(this.h, this.c); this.save({ ...this.c, groups: g.length ? g : [{ title: "", rows: [{}] }] }); } }, this.T("Choose the rows myself"))];
    const G = this.c.groups, n = G.length; return [el("p", { class: "help" }, this.T("A row with nothing behind it is not shown.")),
      ...G.map((g, i) => this.part("g" + i, () => (this.c.groups[i] && this.c.groups[i].title) || this.T("Group {n}", { n: i + 1 }), () => [
        this.input(`g${i}|title`, this.T("Heading"), () => (this.c.groups[i] || {}).title, (v) => this.group(i, (x) => ({ ...x, title: v }))),
        ...list(g && g.rows).map((r, j) => this.row(i, j, list(g.rows).length)),
        el("div", { class: "line" }, el("button", { type: "button", "data-k": `g${i}|add`, onclick: () => { const j = list(this.c.groups[i].rows).length; this.opened.add(`g${i}r${j}`); this.focusOn = `g${i}r${j}`; this.group(i, (x) => ({ ...x, rows: [...list(x.rows), {}] })); } }, icon2("plus"), this.T("Add a row")), ...this.moves(`g${i}`, i, n, () => this.c.groups[i].title || this.T("Group {n}", { n: i + 1 }), (l) => this.save({ ...this.c, groups: l }, this.gone), () => this.c.groups)),
      ])), el("div", { class: "line" }, el("button", { type: "button", "data-k": "addgroup", onclick: () => { this.opened.add("g" + n); this.focusOn = "g" + n; this.save({ ...this.c, groups: [...this.c.groups, { title: "", rows: [{}] }] }); } }, icon2("plus"), this.T("Add a group")),
        el("button", { type: "button", "data-k": "auto", onclick: () => { this.focusOn = "own"; this.save(put(this.c, "groups"), this.T("The rows follow the home again.")); } }, this.T("Follow what the home has")))];
  }
  group(i, f, undo = "") { this.save({ ...this.c, groups: this.c.groups.map((x, k) => (k === i ? f(x || {}) : x)) }, undo); }
  /** Up, down and away. What was open and where the keyboard is follow the one that is moved. */
  moves(id, i, n, name, change, all) {
    const base = id.replace(/\d+$/, ""), to = (d) => { const j = i + d; if (j < 0 || j >= n) return; const l = [...all()]; [l[i], l[j]] = [l[j], l[i]]; this.swap(base + i, base + j); this.gone = ""; this.focusOn = `${base}${j}|${d < 0 ? "up" : "down"}`; change(l); };
    const b = (k, ik, label, run, off) => { const e = el("button", { type: "button", "data-k": `${id}|${k}`, "aria-disabled": off ? "true" : undefined, onclick: run }, icon2(ik)); this.values.push(() => e.setAttribute("aria-label", `${this.T(label)}: ${name()}`)); return e; };
    return [b("up", "pil-upp", "Move up", () => to(-1), i === 0), b("down", "pil-ned", "Move down", () => to(1), i === n - 1), b("away", "x", "Remove", () => { this.gone = this.T("{a} is removed.", { a: name() }); this.shut(base, i, n); this.focusOn = n > 1 ? base + Math.min(i, n - 2) : /r$/.test(base) ? base.replace(/r$/, "|add") : base === "q" ? "addpage" : "addgroup"; change(all().filter((x, k) => k !== i)); }, false)];
  }
  swap(a, b) { const of = (id) => [...this.opened].filter((x) => x === id || (x.startsWith(id) && /^r\d+$/.test(x.slice(id.length)))), A = of(a), B = of(b); for (const x of [...A, ...B]) this.opened.delete(x); A.forEach((x) => this.opened.add(b + x.slice(a.length))); B.forEach((x) => this.opened.add(a + x.slice(b.length))); }
  shut(base, i, n) { for (let k = i; k < n - 1; k++) this.swap(base + k, base + (k + 1)); const last = base + (n - 1); for (const x of [...this.opened]) if (x === last || x.startsWith(last + "r")) this.opened.delete(x); }
  row(i, j, n) {
    const id = `g${i}r${j}`, r = () => list((this.c.groups[i] || {}).rows)[j] || {}, set = (f) => this.group(i, (g) => ({ ...g, rows: list(g.rows).map((x, k) => (k === j ? f(x || {}) : x)) }));
    const first = () => entries(r().entity)[0], given = () => (KINDS[r().state] && KINDS[r().state].name ? this.T(KINDS[r().state].name) : first() ? nameOf(this.h, first()) : ""), name = () => r().name || given() || this.T("New row");
    return this.part(id, name, () => [
      this.select(`${id}|state`, this.T("What it shows"), [["", this.T("What is chosen below")], ...Object.entries(KINDS).filter(([, K]) => K.name).map(([k, K]) => [k, this.T(K.name)])], () => (KINDS[r().state] && KINDS[r().state].name ? r().state : ""), (v) => set((x) => put(x, "state", v))),
      this.input(`${id}|name`, this.T("Name"), () => r().name, (v) => set((x) => put(x, "name", v)), given),
      el("p", { class: "help" }, this.T("Entities: empty = the home's own.")), this.form(`${id}|entity`, this.T("Entities"), { entity: { multiple: true, reorder: true } }, () => entries(r().entity).map((x) => x.entity), (v) => set((x) => put(x, "entity", pick(x.entity, v || [])))),
      this.input(`${id}|path`, this.T("Leads to"), () => r().path, (v) => set((x) => put(x, "path", v)), "/my-dashboard/page"), el("p", { class: "help" }, this.T("A page in Home Assistant, or #lighting for a tab here. Empty = a press shows the entities.")),
      el("div", { class: "line" }, ...this.moves(id, j, n, name, (l) => this.group(i, (g) => ({ ...g, rows: l }), this.gone), () => list(this.c.groups[i].rows))),
    ], { row: true });
  }

  // ---------- pages of the home's own ----------
  // Home Assistant's own window for choosing a card is not open to others. The list has its cards that this home has something for, and those that integrations have told the page about.
  pages() {
    const P = list(this.c.pages), n = P.length, name = (i) => (list(this.c.pages)[i] || {}).name || this.T("Page {n}", { n: i + 1 });
    return [el("p", { class: "help" }, this.T("Pages under More with cards from Home Assistant or from other integrations. They are not shown in guest mode or babysitter mode unless you say so: Windowlit cannot know what such a card shows.")),
      ...P.map((p, i) => this.part("q" + i, () => name(i), () => { const cards = list(p && p.cards); return [
        this.input(`q${i}|name`, this.T("Name"), () => (this.c.pages[i] || {}).name, (v) => this.page(i, (x) => put(x, "name", v)), this.T("Page {n}", { n: i + 1 })),
        this.form(`q${i}|icon`, this.T("Icon"), { icon: {} }, () => (this.c.pages[i] || {}).icon, (v) => this.page(i, (x) => put(x, "icon", v))),
        this.forGuests(i), ...cards.map((c, j) => this.ownCard(i, j, cards.length)), this.addCard(i), el("div", { class: "line" }, ...this.moves(`q${i}`, i, n, () => name(i), (l) => this.save(put(this.c, "pages", l), this.gone), () => list(this.c.pages))),
      ]; })), el("div", { class: "line" }, el("button", { type: "button", "data-k": "addpage", onclick: () => { this.opened.add("q" + n); this.focusOn = "q" + n; this.save({ ...this.c, pages: [...P, { cards: [] }] }); } }, icon2("plus"), this.T("Add a page")))];
  }
  forGuests(i) {
    const b = el("input", { type: "checkbox", "data-k": `q${i}|guests`, onchange: () => this.page(i, (x) => put(x, "guests", b.checked || undefined)) }); this.values.push(() => { b.checked = (this.c.pages[i] || {}).guests === true; });
    return el("label", { class: "c" }, b, el("span", {}, this.T("Show this page in guest mode and babysitter mode too")));
  }
  page(i, f, undo = "") { this.save({ ...this.c, pages: list(this.c.pages).map((x, k) => (k === i ? f(x || {}) : x)) }, undo); }
  /** The list and its button: a choice in the list does nothing by itself, so that it can be walked through with the keyboard. */
  addCard(i) {
    const all = choices(this.h), group = (label, l) => (l.length ? el("optgroup", { label }, ...l.map((x) => el("option", { value: x.id }, x.name))) : null), s = el("select", { "data-k": `q${i}|kind` }, el("option", { value: "" }, this.T("Paste YAML")), group("Home Assistant", all.filter((x) => !x.own)), group(this.T("From other integrations"), all.filter((x) => x.own)));
    const add = async () => {
      const x = all.find((c) => c.id === s.value), card = x ? await x.make() : { type: "" }; if (!list(this.c.pages)[i]) return; const j = list(this.c.pages[i].cards).length, id = `q${i}r${j}`; this.opened.add(id); this.focusOn = id; this.page(i, (p) => ({ ...p, cards: [...list(p.cards), card] }));
    };
    return el("div", { class: "line" }, el("label", { class: "f" }, el("span", {}, this.T("New card")), s), el("button", { type: "button", "data-k": `q${i}|add`, onclick: add }, icon2("plus"), this.T("Add the card")));
  }
  ownCard(i, j, n) {
    const id = `q${i}r${j}`, cards = () => list((list(this.c.pages)[i] || {}).cards), card = () => cards()[j], name = () => cardTitle(this.h, card()), note = el("p", { role: "status" }), say = (s) => { if (note.textContent !== s) note.textContent = s; note.hidden = !s; }; let asked;
    // Tried in Home Assistant when nobody has written for a moment: half a word is no mistake yet.
    const look = () => { const c = card(), k = JSON.stringify(c); if (k === asked) return; asked = k; setTimeout(() => { if (asked !== k || !this.isConnected) return; check(this.h, c).then((s) => { if (asked === k) say(s); }); }, CHECK_MS); }; say(""); this.values.push(look);
    // What is copied from a page in Home Assistant is often a list: then every card in it is put here.
    const change = (v) => { const l = Array.isArray(v) ? v : [v]; if (!l.length || !l.every((x) => x && typeof x === "object" && !Array.isArray(x)) || (Array.isArray(v) && !v.every((x) => typeof x.type === "string"))) { asked = ""; return say(this.T("This is not a card. Start with type: and the name of the card.")); } this.page(i, (p) => ({ ...p, cards: list(p.cards).flatMap((x, k) => (k === j ? l : [x])) })); };
    // A card nobody has written yet is an empty field: what is pasted under a "type:" that is already there is no card.
    const shown = () => { const c = card(); return c && c.type === "" && Object.keys(c).length === 1 ? undefined : c; };
    return this.part(id, name, () => [this.form(`${id}|yaml`, this.T("The settings of the card (YAML)"), { object: {} }, shown, change), note, el("div", { class: "line" }, ...this.moves(id, j, n, name, (l) => this.page(i, (p) => ({ ...p, cards: l }), this.gone), cards))], { row: true });
  }
}
const icon2 = (n) => { const s = document.createElement("span"); s.setAttribute("aria-hidden", "true"); s.style.display = "inline-flex"; s.innerHTML = icon(n); return s; };
if (!customElements.get("windowlit-dashboard-editor")) customElements.define("windowlit-dashboard-editor", DashboardEditor);
