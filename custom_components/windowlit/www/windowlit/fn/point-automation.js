// Tap a sensor in 3D and then a light: the automation editor of Home Assistant opens, filled in. The same can be chosen in two lists, with the keyboard.
// Off until an administrator turns it on (functions.js). Windowlit saves nothing and controls nothing here: the automation exists when somebody presses Save in Home Assistant.
//   default       the feature: a row of its own under Design → Automation
//   sensors(h), lights(h)   what can be chosen;   fill(h, sensor, light)   the automation
import * as THREE from "../three.module.min.js";
import * as P from "./patterns.js";
import { esc, nameOn } from "../overview.js";
import { byName, loadLanguage, say } from "./lang.js";
import { seesPeople } from "./home-lists.js";

export const ID = "point-automation";
const DOORS = new Set(["door", "window", "opening"]), PRESSES = new Set(["button", "doorbell"]);
// Neither as a sensor nor as what is controlled.
const NEVER = new Set(["lock", "alarm_control_panel", "siren"]), NEVER_CLASS = new Set(["garage", "garage_door", "gate", "lock", "smoke", "gas", "carbon_monoxide", "tamper", "safety", "moisture"]);
const SIGNS = ["motion", "opening", "button"];   // the symbols in 3D (devices3d.js)
const KINDS = [["motion", "Motion"], ["opening", "Doors and windows"], ["button", "Buttons and dimmers"]];
const dom = (id) => String(id || "").split(".")[0], clean = (id) => String(id || "").replace(/#\d+$/, "");
const state = (h, id) => ((h && h.states) || {})[id], attr = (h, id) => (state(h, id) || {}).attributes || {}, cls = (h, id) => attr(h, id).device_class || "";
const shown = (h, id) => { const e = ((h && h.entities) || {})[id] || {}; return !!state(h, id) && !e.hidden && !e.entity_category; };

/** "motion", "opening" or "button", or null for what cannot start the automation. */
export function sensorKind(h, id) {
  if (!shown(h, id)) return null;
  const d = dom(id), c = cls(h, id);
  if (d === "binary_sensor") return seesPeople(h, id) ? "motion" : DOORS.has(c) ? "opening" : null;
  return d === "event" && (PRESSES.has(c) || /_action$/.test(id)) ? "button" : null;
}
const members = (h, id) => { const l = attr(h, id).entity_id; return Array.isArray(l) ? l : []; };
/** "light" or "group", or null for what cannot be lit. A group with anything but lights in it is not a group of lights. */
export function lightKind(h, id) {
  if (!shown(h, id)) return null;
  const l = members(h, id); if (dom(id) === "light") return l.length ? "group" : "light";
  return dom(id) === "group" && l.length && l.every((x) => dom(x) === "light") ? "group" : null;
}
const never = (h, id) => !!id && (NEVER.has(dom(id)) || NEVER_CLASS.has(cls(h, id)));

/** The name, and the room when the name does not say it. */
function label(h, id) {
  const e = (h.entities || {})[id] || {}, a = (h.areas || {})[e.area_id || ((h.devices || {})[e.device_id] || {}).area_id], n = nameOn(h, id);
  return a && a.name && !n.toLowerCase().includes(a.name.toLowerCase()) ? `${n} · ${a.name}` : n;
}
const listed = (h, kindOf, hidden) => Object.keys((h && h.states) || {}).map((id) => ({ id, kind: kindOf(h, id) })).filter((x) => x.kind && !hidden(x.id)).map((x) => ({ ...x, name: label(h, x.id) })).sort((a, b) => byName(a.name, b.name));
export const sensors = (h, hidden = () => false) => listed(h, sensorKind, hidden);
export const lights = (h, hidden = () => false) => listed(h, lightKind, hidden);

// ---------- the automation ----------
const FIRST = ["single", "short_release", "multi_press_1", "press", "pressed", "click", "short_press", "toggle", "on", "ring", "initial_press"];
const LATER = /double|triple|quadruple|many|hold|held|long|release|repeat|move|stop|rotat|bright|dim|colou?r|off|[2-9]/i;
/** One ordinary press, among everything that a button can say. Null when it says nothing about it: then every press counts. */
export function onePress(types) {
  const l = (Array.isArray(types) ? types : []).filter((x) => typeof x === "string" && x); if (!l.length) return null;
  return FIRST.find((x) => l.includes(x)) || l.find((x) => /single/i.test(x)) || l.find((x) => !LATER.test(x)) || l[0];
}
export function fill(h, from, to) {
  const [year, month] = String((h.config || {}).version || "2099.1").split(".").map(Number), fresh = year > 2024 || (year === 2024 && month >= 10);   // as in patterns.js
  const kind = sensorKind(h, from), a = nameOn(h, from), b = nameOn(h, to), type = kind === "button" ? onePress(attr(h, from).event_types) : null;
  const toggles = kind === "button" && !/^(on|.*_on)$/.test(type || ""), service = "light." + (toggles ? "toggle" : "turn_on");
  // The state of a button is the time of the last press. A sensor that comes back after a break has not seen anything.
  const change = kind === "button" ? { not_from: ["unavailable"], not_to: ["unavailable", "unknown"] } : { from: "off", to: "on" };
  const text = kind === "motion" ? "{a} notices somebody: turn on {b}" : kind === "opening" ? "{a} is opened: turn on {b}" : toggles ? "{a} is pressed: turn {b} on or off" : "{a} is pressed: turn on {b}";
  return { alias: say(text, { a, b }), description: say("Chosen in the 3D view of Windowlit."),
    [fresh ? "triggers" : "trigger"]: [{ [fresh ? "trigger" : "platform"]: "state", entity_id: from, ...change }],
    [fresh ? "conditions" : "condition"]: type ? [{ condition: "state", entity_id: from, attribute: "event_type", state: type }] : [],
    [fresh ? "actions" : "action"]: [{ [fresh ? "action" : "service"]: service, target: { entity_id: to } }], mode: "single" };
}

// ---------- the row ----------
const CSS = `.pekauto .pafalt{flex:1 1 100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:8px}.pekauto .pafalt label{display:flex;flex-direction:column;gap:4px;font-size:var(--sg-fs)}
  .pekauto select{font:inherit;font-size:var(--sg-fs);min-height:44px;width:100%;box-sizing:border-box;border-radius:var(--sg-r);border:1px solid var(--sg-kant);background:var(--sg-kontroll);color:var(--sg-text);padding:0 8px;color-scheme:var(--sg-schema)}
  .pekauto :is(select,textarea):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}.pekauto .pasagt,.pekauto .paom{flex:1 1 100%;margin:0}.pekauto .pasagt:empty{display:none}
  .pekauto .pakod{flex:1 1 100%;display:flex;flex-direction:column;align-items:flex-start;gap:6px}.pekauto textarea{font:12px monospace;width:100%;box-sizing:border-box;background:var(--sg-kontroll);color:var(--sg-text-2);border:1px solid var(--sg-kant);border-radius:var(--sg-r)}`;
const TAP_SENSOR = "Tap a motion sensor, a door or a button in the house, or choose in the list.", TAP_LIGHT = "{a} is chosen. Now tap a light, or choose in the list.", READY = "{a} and {b} are chosen. Press Open in Home Assistant.";
let kept = null;   // the text that could not be copied: this card is taken off the page while the editor is tried, and the next one shows it

export default {
  opener: P.openUpEditor, toast: P.toast,

  start(ctx) {
    this.k = ctx.card; this.turnedOn = this.busy = this.halted = false; this.from = this.to = this.hook = null; this.nr = 0; this.lent = new Set(); this.code = kept; kept = null;
    this.rad = this.k._ovRow(ID); this.rad.classList.add("pekauto");
    this.rad.addEventListener("click", (e) => { const b = e.target.closest("button[data-act]"); if (b && this.rad.contains(b)) { e.stopPropagation(); this.click(b); } });
    this.rad.addEventListener("change", (e) => { const s = e.target.closest("select[data-pick]"); if (s) { e.stopPropagation(); this.pick(s.dataset.pick, s.value); } });
    this.onKey = (e) => this.key(e);
    this.untool = this.k._mode?.register?.({ id: ID, nameLabel: "Sensor and light", active: () => this.turnedOn, close: () => this.off() });
    this.draw();
    loadLanguage(this.h).then((x) => { if (x && !this.halted) this.draw(); }, () => {});
  },
  stop() { this.halted = true; this.off(); this.untool?.(); this.k._ovTakeAway(ID); },
  update() { if (this.turnedOn && !this.may()) this.off(); },

  get h() { return this.k._hassLive || this.k._hass; },
  may() { const F = this.k._fn; return !!this.k.isAdmin() && !(F && F.limited && F.limited()); },
  hidden() { return (id) => !!(this.k._isHidden && (this.k._isHidden("ent", id) || this.k._isHidden("lamp", id))); },
  isSensor(id) { return !!id && !!sensorKind(this.h, id) && !this.hidden()(id); },
  isLight(id) { return !!id && !!lightKind(this.h, id) && !this.hidden()(id); },
  $(sel) { return this.rad.querySelector(sel); },
  tell(text) { const p = this.$(".pasagt"); if (p) p.textContent = text; },
  focus(sel) { this.$(sel)?.focus({ preventScroll: true }); },

  draw() {
    const h = this.h, on = this.turnedOn, option = (x, now) => `<option value="${esc(x.id)}"${x.id === now ? " selected" : ""}>${esc(x.name)}</option>`;
    const list = (key, name, none, groups, now) => `<label>${esc(say(name))}<select data-pick="${key}"><option value="">${esc(say(none))}</option>${groups.filter(([, l]) => l.length).map(([n, l]) => `<optgroup label="${esc(say(n))}">${l.map((x) => option(x, now)).join("")}</optgroup>`).join("")}</select></label>`;
    let fields = "";
    if (on) {
      const S = sensors(h, this.hidden()), L = lights(h, this.hidden());
      fields = `<div class="pafalt">${list("from", "The sensor", "Choose a sensor", KINDS.map(([k, n]) => [n, S.filter((x) => x.kind === k)]), this.from)}${list("to", "The light", "Choose a light", [["Lights", L.filter((x) => x.kind === "light")], ["Groups", L.filter((x) => x.kind === "group")]], this.to)}</div>
        <button type="button" data-act="open">${esc(say("Open in Home Assistant"))}</button><button type="button" data-act="cancel">${esc(say("Cancel"))}</button>`;
    }
    this.rad.innerHTML = `<style>${CSS}</style><span class="ovt"><b>${esc(say("Sensor and light"))}</b></span><p class="pasagt" role="status"></p>${fields || `<button type="button" data-act="start">${esc(say("Choose a sensor and a light"))}</button>`}`
      + (this.code ? `<div class="pakod"><label for="sgpakod">${esc(say("YAML for the automation. Paste it in Home Assistant: Automations → Create → ⋮ → Edit in YAML"))}</label><textarea id="sgpakod" readonly rows="12">${esc(this.code)}</textarea><button type="button" data-act="copy">${esc(say("Copy YAML"))}</button></div>` : "")
      + `<p class="ovs paom">${esc(say("The automation editor of Home Assistant opens, filled in. Nothing is saved until you save there. Locks, alarms and garage doors cannot be chosen."))}</p>`;
  },
  click(b) {
    const act = b.dataset.act;
    if (act === "start") return this.on();
    if (act === "cancel") return this.cancel();
    if (act === "open") return this.openUp();
    if (act === "copy") return this.copy();
  },

  // ---------- on and off ----------
  async on() {
    if (this.turnedOn || this.busy || this.halted) return;
    if (!this.may()) return this.tell(say("Only an administrator can change this."));
    if (!sensors(this.h, this.hidden()).length) return this.tell(say("There is no motion sensor, door sensor or button in Home Assistant."));
    if (!lights(this.h, this.hidden()).length) return this.tell(say("There is no light in Home Assistant."));
    const k = this.k, nr = ++this.nr; this.turnedOn = true; this.code = null;
    if (k._mode && (await k._mode.opens(ID)) === false) return this.off();   // somebody goes on with a drawing that is not saved
    if (!this.turnedOn || nr !== this.nr) return;
    if (k._selected) k._closePanel(false);
    k._pressHook = this.hook = (e) => { this.press(e); return true; };   // a press controls nothing as long as this is on
    window.addEventListener("keydown", this.onKey, true);
    if (k._displayMode !== 1 && k._assignDisplayMode) k._assignDisplayMode(1, !k._withoutMotion());
    this.signs(true); this.draw(); this.tell(say(TAP_SENSOR)); this.focus('[data-pick="from"]');
  },
  off() {
    if (!this.turnedOn) return; const k = this.k;
    this.turnedOn = this.busy = false; this.nr++; this.from = this.to = null;
    if (this.hook && k._pressHook === this.hook) k._pressHook = null; this.hook = null;
    window.removeEventListener("keydown", this.onKey, true);
    this.signs(false); this.mark(null);
    const had = this.rad.contains(k.shadowRoot.activeElement); this.draw(); if (had && !this.halted) this.focus('[data-act="start"]');
    k._mode?.notify?.();
  },
  cancel() { this.off(); this.tell(say("Cancelled. Nothing was made.")); },
  key(e) {
    if (e.key !== "Escape" || !this.turnedOn) return;
    const way = e.composedPath ? e.composedPath() : [], at = way[0]; if (way.length && !way.includes(this.k) && at !== document.body && at !== document.documentElement) return;   // a dialog of Home Assistant is over the card
    e.preventDefault(); e.stopPropagation();
    if (!this.from || this.busy) return this.cancel();
    this.set("from", null); this.set("to", null); this.mark(null); this.tell(say(TAP_SENSOR));
  },
  /** The symbols of the sensors are shown as long as this is on. The person's own choice under Layers is not changed. */
  signs(on) {
    const k = this.k, choice = k._entChoice; if (!choice || !k._entShow) return; const lent = (k._entLent ||= new Set());
    if (on) for (const s of SIGNS) { if (!choice.has(s)) { choice.add(s); lent.add(s); this.lent.add(s); } }
    else { for (const s of this.lent) if (lent.delete(s)) choice.delete(s); this.lent.clear(); }
    Promise.resolve(k._entShow(null)).catch((e) => console.warn("windowlit: the symbols of the sensors", e));
  },
  mark(id) {
    const k = this.k, p = id && k._entPoint && k._entPoint(id); if (!k._highlight) return;
    if (p) k._highlight("selected", null, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(0.9, 0.9, 0.9))); else k._highlight("selected", null);
  },

  // ---------- choosing ----------
  set(key, id) { this[key] = id || null; const s = this.$(`[data-pick="${key}"]`); if (s) s.value = id || ""; },
  pick(key, id) {
    if (!this.turnedOn || this.busy) return;
    if (id && !(key === "from" ? this.isSensor(id) : this.isLight(id))) id = null;
    this.set(key, id); if (key === "from") this.mark(this.from); this.next();
  },
  next() {
    const n = (id) => nameOn(this.h, id);
    this.tell(!this.from ? say(TAP_SENSOR) : !this.to ? say(TAP_LIGHT, { a: n(this.from) }) : say(READY, { a: n(this.from), b: n(this.to) }));
  },
  /** What lies under the finger: the symbol, the thing itself, and the sensor of a door that also has a lock. */
  under(e) {
    const k = this.k, hit = k._pickUp && k._pickUp(e), n = hit && hit.object && hit.object.name, door = n && ((k._data && k._data.openings) || []).find((o) => (o.object || []).includes(n));
    return [k._pickUpEnt(e), k._pickUpEntity(e), door && door.ent, k._pickUpEntity(e, { light: true })].filter(Boolean).map(clean);
  },
  press(e) {
    if (!this.turnedOn || this.busy) return;
    const l = this.under(e), sensor = l.find((id) => this.isSensor(id)), light = l.find((id) => this.isLight(id));
    if (this.from && light) { this.set("to", light); return this.openUp(); }
    if (sensor) return this.pick("from", sensor);
    if (l.some((id) => never(this.h, id))) return this.tell(say("Locks, alarms and garage doors cannot be chosen."));
    if (light) return this.tell(say("Tap the sensor first, and then the light."));
    this.tell(say(this.from ? "No light there. Tap a light, or choose in the list." : "No sensor there. Tap a motion sensor, a door or a button, or choose in the list."));
  },

  // ---------- the editor ----------
  async openUp() {
    if (!this.turnedOn || this.busy) return;
    if (!this.may()) { this.off(); return this.tell(say("Only an administrator can change this.")); }
    for (const [key, ok] of [["from", this.isSensor(this.from)], ["to", this.isLight(this.to)]]) if (!ok) { this.set(key, null); this.next(); return this.focus(`[data-pick="${key}"]`); }
    const h = this.h, cfg = fill(h, this.from, this.to), code = P.yaml(cfg), nr = this.nr;
    if (h.demo || !this.opener || !document.querySelector("home-assistant")) { this.code = code; this.off(); this.draw(); return this.focus("textarea"); }
    this.busy = true; this.tell(say("Opening the HA automation editor …"));
    let copied = false; try { await navigator.clipboard.writeText(code); copied = true; } catch (x) { /* not allowed, or the page is not on https */ }
    if (nr !== this.nr || !this.turnedOn) return;   // cancelled meanwhile
    this.off(); if (!copied) kept = code;
    let r = "error"; try { r = await this.opener(cfg); } catch (x) { console.error("windowlit: the automation editor", x); }
    if (r === "ok") kept = null; else if (kept && !this.halted) { this.code = kept; kept = null; this.draw(); }   // the card is still here
    this.toast?.(say(r === "ok" ? "The automation is in the editor. Check it and press Save." : copied ? "The editor could not be filled in with this version of Home Assistant. The YAML is copied: choose ⋮ → Edit in YAML and paste."
      : "The editor could not be filled in with this version of Home Assistant. The YAML is under Design → Automation in the 3D view."));
  },
  async copy() {
    const t = this.$("textarea"); if (!t) return;
    try { await navigator.clipboard.writeText(t.value); this.tell(say("YAML copied to the clipboard.")); } catch (x) { t.focus(); t.select?.(); this.tell(say("YAML is selected – press Ctrl+C to copy.")); }
  },
};
