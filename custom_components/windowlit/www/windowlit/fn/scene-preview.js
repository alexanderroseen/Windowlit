// SCEN-1: preview a Home Assistant scene in the 3D house before turning it on.
// - Reading: the scene entity only tells which entities it contains (attribute entity_id). Brightness and colour are in the scene editor's
//   configuration (GET config/scene/config/<id>), which Home Assistant only gives to administrators and only for scenes made in the editor.
//   When it cannot be read, the sheet lists the lamps, says why, and the house keeps showing the real light.
// - Everybody else (a wall panel): when an administrator has read a scene, its light (on/off, brightness, colour per lamp, nothing else) is
//   saved in the shared storage (SCENE_KEY) and used when the configuration may not be read. The scene's lamp list tells whether it still fits.
// - Showing: the card's _tryOut hook (fn/try-light.js) lays the scene over the live states. The live states are never touched, so changes
//   made for real while previewing are there when the preview ends. No service is called before "Turn on the scene".
// - Indoor lamps are not visible with the roof on: the view changes to "Inside" and back again, unless somebody changed it meanwhile.
// - Lamps shown by the preview cannot be controlled meanwhile (their switches show the scene, not the real lamp); everything else works.
import { esc, styleEl } from "../overview.js";
import { itemList, listCard, loadLanguage, loc, t, why, byName } from "./lang.js";
import { tryOut } from "./try-light.js";
import { cleanEnt } from "./control.js";
import { button } from "./ui/ui.js";

const READ_MS = 8000, SEND_MS = 10000, SETTLE_MS = 3000, IDLE_MS = 5 * 60e3;
export const SCENE_KEY = "sg_scenljus", OLD_MS = 30 * 86400e3, START_MS = 10 * 60e3;
const DEAD = new Set(["unavailable", "unknown"]);
const COLOUR_KEYS = ["brightness", "color_mode", "color_temp", "color_temp_kelvin", "hs_color", "rgb_color", "rgbw_color", "rgbww_color", "xy_color", "effect"];
const dom = (e) => String(e).split(".")[0];

const CSS = `
  .sgscv{display:flex;flex-direction:column;gap:10px;padding-top:4px}
  .sgscv p{margin:0}
  .sgscv-knappar{display:flex;flex-wrap:wrap;gap:8px}
  .sgscv-knappar .sg-knapp{flex:1 1 auto}
  .sgscv-knappar .sg-knapp[hidden]{display:none}
  .sgscv-fel{padding:8px 12px;border:2px solid var(--sg-fara-kant);border-radius:var(--sg-r);background:var(--sg-fara-yta);color:var(--sg-fara-text);font-weight:600}
  .sgscv-fel:empty,.sgscv-info:empty{display:none}
  .sgscv-info{display:flex;flex-direction:column;gap:6px;color:var(--sg-text-2)}
  .sgscv h3{margin:4px 0 0;font-size:var(--sg-fs);color:var(--sg-text-2)}
  .sgscv ul{list-style:none;margin:0;padding:0}
  .sgscv li{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;min-height:36px;padding:4px 0;border-bottom:1px solid var(--sg-linje)}
  .sgscv li i{flex:none;box-sizing:border-box;width:20px;height:20px;border-radius:50%;border:2px solid var(--sg-kant)}
  .sgscv li .sg-namn{flex:1 1 8em;min-width:0;overflow-wrap:anywhere}
  .sgscv li .sg-varde{color:var(--sg-text-2)}
  .sgscv-sparat.sg-varde{font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .sgscv-ram{position:absolute;inset:0;z-index:4;pointer-events:none}
  .sgscv-ram span{position:absolute;left:10px;top:calc(var(--topph,54px) + 8px);max-width:calc(100% - 20px);box-sizing:border-box;padding:2px 8px;border-radius:var(--sg-r);background:var(--sg-bakgrund);color:var(--sg-text-2);font-size:var(--sg-fs-s)}
`;

// ---------- the scene's states ----------
const num = (v) => (v != null && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const triple = (v) => (Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every((x) => num(x) != null) ? v.slice(0, 3).map((x) => Math.max(0, Math.min(255, Math.round(Number(x))))) : null);
function hsRgb([h, s]) {
  const f = (n) => { const k = (n + h / 60) % 6; return Math.round(255 * (1 - (s / 100) * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return [f(5), f(3), f(1)];
}
function xyRgb([x, y]) {
  if (!(y > 0)) return null;
  const X = x / y, Z = (1 - x - y) / y, L = [X * 1.656492 - 0.354851 - Z * 0.255038, -X * 0.707196 + 1.655397 + Z * 0.036152, X * 0.051713 - 0.121364 + Z * 1.01153].map((v) => Math.max(0, v)), m = Math.max(...L) || 1;
  return L.map((v) => { v /= m; return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); });
}
/** One entity in the scene configuration ("on", true or {state, brightness, …}) → { on: true|false|null, attr }. The engine reads rgb_color and color_temp_kelvin. */
export function sceneState(v) {
  const o = v && typeof v === "object" ? v : { state: v }, s = o.state === true ? "on" : o.state === false ? "off" : String(o.state == null ? "" : o.state);
  const on = s === "on" ? true : s === "off" ? false : null, attr = {};
  if (!on) return { on, attr };
  const b = num(o.brightness); if (b != null) attr.brightness = Math.max(0, Math.min(255, b));
  if (o.effect) attr.effect = o.effect;
  if (o.color_mode) attr.color_mode = o.color_mode;
  const kelvin = num(o.color_temp_kelvin) || (num(o.color_temp) ? Math.round(1e6 / Number(o.color_temp)) : null);
  const pair = (p) => Array.isArray(p) && p.length === 2 && p.every((x) => num(x) != null) ? p.map(Number) : null;
  const rgb = triple(o.rgb_color) || (pair(o.hs_color) && hsRgb(pair(o.hs_color))) || (pair(o.xy_color) && xyRgb(pair(o.xy_color))) || triple(o.rgbw_color) || triple(o.rgbww_color);
  if (kelvin && (o.color_mode === "color_temp" || !rgb)) attr.color_temp_kelvin = kelvin;
  if (rgb) attr.rgb_color = rgb;
  return { on, attr };
}
/** Lamp groups become their members, so that they are drawn. A lamp the scene names itself wins over its group. */
export function expand(entities, states) {
  const out = new Map(), own = new Set(Object.keys(entities));
  const add = (e, v, seen) => {
    const m = dom(e) === "light" && states[e] && states[e].attributes && states[e].attributes.entity_id;
    if (!Array.isArray(m) || !m.length || seen.has(e)) { if (!out.has(e) || own.has(e)) out.set(e, v); return; }
    for (const x of m) if (!own.has(x)) add(x, v, new Set([...seen, e]));
  };
  for (const e of own) add(e, entities[e], new Set());
  return out;
}
/** { entities } or { why: "admin" | "closed" | "error" } */
export async function readScene(h, ent, admin) {
  const s = h && h.states && h.states[ent], id = s && s.attributes && s.attributes.id;
  if (!id) return { why: "closed" };   // not made in the scene editor: an administrator cannot read it either
  if (!admin) return { why: "admin" };
  if (typeof h.callApi !== "function") return { why: "closed" };
  let timer;
  try {
    const r = await Promise.race([h.callApi("GET", "config/scene/config/" + encodeURIComponent(id)), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), READ_MS); })]);
    return r && r.entities && typeof r.entities === "object" && Object.keys(r.entities).length ? { entities: r.entities } : { why: "closed" };
  } catch (e) {
    const c = Number(e && (e.status_code || e.status)); if (c === 404) return { why: "closed" }; if (c === 401 || c === 403) return { why: "admin" };
    console.warn("windowlit: scene", ent, e); return { why: "error" };
  } finally { clearTimeout(timer); }
}

// ---------- the saved light: { scenes: { <scene id>: { t, lamps: { <entity>: { state, brightness?, rgb_color? | color_temp_kelvin? } } } } } ----------
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const savedForm = (v) => ({ scenes: isObj(v) && isObj(v.scenes) ? v.scenes : {} });
/** Only the light of the lamps, in a fixed order so that two readings can be compared as text */
export function lightOf(entities, isLamp) {
  const out = {};
  for (const e of Object.keys(entities).filter(isLamp).sort()) {
    const { on, attr } = sceneState(entities[e]), o = (out[e] = { state: on == null ? "" : on ? "on" : "off" });
    if (attr.brightness != null) o.brightness = attr.brightness;
    if (attr.color_temp_kelvin) o.color_temp_kelvin = attr.color_temp_kelvin; else if (attr.rgb_color) o.rgb_color = attr.rgb_color;
  }
  return out;
}
/** The ids of all scenes, or null when the list cannot be trusted: empty, not connected, or Home Assistant has just started */
export function sceneIds(h, now = Date.now()) {
  if (!h || !h.states || h.connected === false || !h.config || h.config.state !== "RUNNING") return null;
  let first = Infinity; const ids = new Set();
  for (const [e, s] of Object.entries(h.states)) {
    const c = Date.parse(s && s.last_changed); if (c < first) first = c;   // every state is newer than the start, so the oldest one tells when that was
    if (dom(e) !== "scene") continue;
    const id = s && s.attributes && s.attributes.id;
    if (id) ids.add(String(id)); else if (!s || s.state === "unavailable") return null;   // may be a saved scene that has not loaded yet
  }
  return ids.size && now - first >= START_MS ? ids : null;
}
/** Puts the light into the saved value. false = nothing differs, do not write. An unchanged light gets a new date only when the old one has expired. */
export function putScene(v, id, lamps, ids, now = Date.now()) {
  const old = v.scenes[id]; let changed = false;
  if (!isObj(old) || JSON.stringify(old.lamps) !== JSON.stringify(lamps) || !(now - old.t <= OLD_MS)) { v.scenes[id] = { t: now, lamps }; changed = true; }
  if (ids && ids.has(id)) for (const x of Object.keys(v.scenes)) if (!ids.has(x)) { delete v.scenes[x]; changed = true; }
  return changed;
}
/** The saved light for the scene's present entities: { entities, unknown, t, stale }, or null when none of its lamps are saved. list = attribute entity_id */
export function savedScene(v, id, list, isLamp, now = Date.now()) {
  const x = savedForm(v).scenes[id]; if (!isObj(x) || !isObj(x.lamps) || !Number.isFinite(x.t)) return null;
  const has = (e) => Object.hasOwn(x.lamps, e), L = Array.isArray(list) ? list : Object.keys(x.lamps), entities = {}, unknown = new Set();
  for (const e of L) { entities[e] = has(e) ? x.lamps[e] : null; if (!has(e) && isLamp(e)) unknown.add(e); }
  if (!L.some(has)) return null;
  return { entities, unknown, t: x.t, stale: !Array.isArray(list) || unknown.size > 0 || Object.keys(x.lamps).some((e) => !L.includes(e)) || now - x.t > OLD_MS };
}
/** "warm white", "blue" … (the translation key), "" when the scene sets no colour */
export function colourName(a) {
  if (a.color_temp_kelvin) return a.color_temp_kelvin < 3300 ? "warm white" : a.color_temp_kelvin < 5000 ? "neutral white" : "cool white";
  if (!a.rgb_color) return "";
  const [r, g, b] = a.rgb_color, mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (!mx || d / mx < 0.15) return "white";
  const h = ((mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60);
  if (h >= 20 && h < 45 && d / mx < 0.7) return "warm white";
  return h < 15 ? "red" : h < 45 ? "orange" : h < 70 ? "yellow" : h < 165 ? "green" : h < 200 ? "turquoise" : h < 255 ? "blue" : h < 295 ? "purple" : h < 345 ? "pink" : "red";
}
const swatch = (a) => (a.rgb_color ? `rgb(${a.rgb_color.join(",")})` : a.color_temp_kelvin >= 5000 ? "#dfe9ff" : a.color_temp_kelvin >= 3300 ? "#fff1de" : "#ffc98a");
const liveSig = (s) => (s ? [s.state, ...["brightness", "rgb_color", "color_temp_kelvin"].map((k) => String((s.attributes || {})[k] ?? ""))].join("/") : "");

// ---------- the preview ----------
class ScenePreview {
  constructor(k, ent) { this.k = k; this.ent = ent; this.map = new Map(); this.lamps = []; this.others = []; this.modeKey = "loading"; this.why = ""; this.error = ""; this.changes = new Set(); this.from = null; this.isOver = false; }
  T(s, v) { return t(this.k._hassLive || this.k._hass, s, v); }
  states() { return (this.k._hassLive || {}).states || {}; }
  nameOf(e) { return this.k._name(e); }

  async open() {
    const k = this.k, room = k._statusRow && k._statusRow.roomSheet();
    this.from = { room: room ? room.g : null, modeKey: k._mode && k._mode.modeKey };
    this.sort([].concat(((this.states()[this.ent] || {}).attributes || {}).entity_id || []));
    const ok = await k._sheet.openUp({
      id: "scene-preview", title: this.T("Scene: {a}", { a: this.nameOf(this.ent) }), draw: (el) => this.draw(el), close: () => this.end(),
      ...(room ? { returnTo: () => this.cancel(), tbkText: (k._groupData(room.g) || {}).nameLabel } : {}),
    });
    if (!ok || this.isOver) return;
    this.onKey = (e) => {   // Escape also when focus is in the picture or on the page, but not when a dialog or another part took it
      if (e.key !== "Escape" || e.defaultPrevented || k.shadowRoot.querySelector("[role=dialog]:not([hidden]),[role=alertdialog]:not([hidden])")) return;
      if (e.target === document.body || e.composedPath().includes(k)) { e.preventDefault(); this.cancel(); }
    };
    window.addEventListener("keydown", this.onKey);
    this.onUse = () => this.rest(); k.addEventListener("pointerdown", this.onUse); k.addEventListener("keydown", this.onUse); this.rest();
    await this.read();
  }
  rest() { clearTimeout(this.idleT); this.idleT = setTimeout(() => { if (this.modeKey !== "sending") this.cancel(); else this.rest(); }, IDLE_MS); }   // a wall panel must not keep showing light that is not real

  known() { return new Set(this.k._data ? this.k._entities() : []); }
  lampTest(known = this.known()) { return (e) => dom(e) === "light" || (known.has(e) && ["switch", "input_boolean"].includes(dom(e))); }
  sort(ids) {   // lamps and everything else the scene changes
    const known = this.known(), S = this.states(), lamp = this.lampTest(known);
    const nm = (a, b) => byName(this.nameOf(a), this.nameOf(b));
    const alla = this.map.size ? [...this.map.keys()] : [...expand(Object.fromEntries(ids.map((e) => [e, null])), S).keys()];
    this.lamps = alla.filter(lamp).sort((a, b) => (this.map.size ? Number(!!this.map.get(b).on) - Number(!!this.map.get(a).on) : 0) || nm(a, b));
    this.others = alla.filter((e) => !lamp(e)).sort(nm);
    const drawn = new Set([...known, ...[...((this.k._lampM && this.k._lampM.keys()) || [])].map(cleanEnt)]);
    this.unseen = this.lamps.filter((e) => !drawn.has(e));
  }

  async read() {
    this.modeKey = "loading"; this.why = ""; this.update();
    let r = await readScene(this.k._hassLive, this.ent, !!(this.k.isAdmin && this.k.isAdmin()));
    if (this.isOver) return;
    if (r.entities) this.keep(r.entities);
    else if (r.why === "admin") {
      r = await this.saved(); if (this.isOver) return;
    }
    if (!r.entities) { this.modeKey = "without"; this.why = r.why; return this.update(); }
    this.savedAt = r.t || 0; this.stale = !!r.stale;
    const lost = expand(Object.fromEntries(Object.keys(r.entities).map((e) => [e, !!r.unknown && r.unknown.has(e)])), this.states());
    this.map = new Map([...expand(r.entities, this.states())].map(([e, v]) => [e, Object.assign(sceneState(v), { unknown: lost.get(e) })]));
    this.sort([]); this.modeKey = "shown";
    this.shownOnes = new Set(this.lamps.filter((e) => this.map.get(e).on != null));
    this.start = new Map([...this.shownOnes].map((e) => [e, liveSig(this.states()[e])]));
    tryOut(this.k, null, null); this.k._tryOut = this; this.interlock(); this.sign(); this.roofOff(); this.redraw(); this.update();
  }

  sceneId() { return String(((this.states()[this.ent] || {}).attributes || {}).id || ""); }
  keep(entities) {   // an administrator has read the scene: save its light for the screens that may not. Never disturbs the preview
    const k = this.k, id = this.sceneId(), lamps = lightOf(entities, this.lampTest()); if (!id || !Object.keys(lamps).length) return;
    k._others(SCENE_KEY, (v) => (putScene(v, id, lamps, sceneIds(k._hassLive)) ? null : { write: null }), savedForm).catch((e) => console.warn("windowlit: scene light not saved", e));
  }
  async saved() {
    let timer;
    try {
      const v = await Promise.race([this.k._readOut(SCENE_KEY), new Promise((_, no) => { timer = setTimeout(() => no(new Error("timeout")), READ_MS); })]);
      return savedScene(v, this.sceneId(), ((this.states()[this.ent] || {}).attributes || {}).entity_id, this.lampTest()) || { why: "admin" };
    } catch (e) { console.warn("windowlit: saved scene light", e); return { why: "error" }; } finally { clearTimeout(timer); }
  }

  // called by the card's hass setter for every live update
  over(h) {
    if (!h || !h.states) return h;
    if (h.timeTravel != null) { queueMicrotask(() => this.cancel()); return h; }
    if (this.cache && this.cache.h === h) return this.cache.v;
    const v = Object.create(h), st = Object.assign({}, h.states), n = this.changes.size;
    for (const e of this.shownOnes) {
      const s = h.states[e], w = this.map.get(e); if (!s) continue;
      if (this.modeKey === "shown" && liveSig(s) !== this.start.get(e)) this.changes.add(e);
      if (DEAD.has(s.state)) continue;   // a lamp that does not respond will not follow the scene either
      const a = Object.assign({}, s.attributes);
      if (!w.on || Object.keys(w.attr).some((x) => x !== "brightness")) for (const x of COLOUR_KEYS) if (x !== "brightness") delete a[x];
      if (!w.on) delete a.brightness;
      st[e] = Object.assign({}, s, { state: w.on ? "on" : "off", attributes: Object.assign(a, w.attr) });
    }
    v.states = st; this.cache = { h, v };
    if (this.changes.size !== n) queueMicrotask(() => this.update());
    return v;
  }
  roofOff() {   // same rule as fn/climate.js: _displayModeNr tells whether somebody else has changed the view since
    const k = this.k, inside = new Set((k._data.roomGroups || []).flatMap((g) => g.light));
    if (k._displayMode === 1 || !k._scen || ![...this.shownOnes].some((e) => inside.has(e))) return;
    k.show("inomhus"); this.viewNr = k._displayModeNr;
  }
  redraw() { const k = this.k; if (k._hassLive && k.isConnected) k.hass = k._hassLive; }

  // the previewed lamps cannot be switched from this card: their switches show the scene. Own properties on the instance, removed in end()
  interlock() {
    const S = this.k._control, P = Object.getPrototypeOf(S), has = (e) => this.shownOnes.has(cleanEnt(e));
    const said = () => S.receipt(this.T("The lamp is shown in a preview. Press Cancel or Turn on the scene first."));
    S.press = (e) => (has(e) ? (said(), true) : P.press.call(S, e));
    S.blocked = (e) => (has(e) ? (said(), true) : P.blocked.call(S, e));
    S.assign = (L, ...r) => (L.some(has) ? (said(), Promise.resolve(false)) : P.assign.call(S, L, ...r));
    this.unlock = () => { delete S.press; delete S.blocked; delete S.assign; };
  }

  sign() {   // the marking in the picture, also visible when the sheet covers the text
    const el = (this.signEl = document.createElement("div")); el.className = "sgscv-ram"; el.setAttribute("aria-hidden", "true");
    const s = document.createElement("span"); s.textContent = this.T("Scene preview"); el.append(s); this.k._frame_el.append(el);
  }

  // ---------- the sheet ----------
  draw(el) {
    el.innerHTML = `<div class="sgscv"><p class="sgscv-lage" role="status"></p><p class="sgscv-fel" role="alert"></p>
      <div class="sgscv-knappar">${button(this.T("Turn on the scene"), { type: "primar", attr: 'data-s="on" data-key="on"' })}${button(this.T("Cancel"), { attr: 'data-s="cancel" data-key="cancel"' })}${button(this.T("Try again"), { type: "sekundar", attr: 'data-s="again" data-key="again" hidden' })}</div>
      <div class="sgscv-info"></div><p class="sgscv-sparat"></p><h3></h3><ul></ul></div>`;
    this.el = el.firstElementChild;
    this.el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-s]"); if (!b || b.getAttribute("aria-disabled") === "true") return;
      if (b.dataset.s === "on") this.turnOn(); else if (b.dataset.s === "cancel") this.cancel(); else { this.el.querySelector('[data-s="on"]').focus({ preventScroll: true }); this.read(); }
    });
    this.update();
  }
  valueText(e) {
    const s = this.states()[e], w = this.map.get(e);
    if (!s || DEAD.has(s.state)) return this.T("Not responding now");
    if (!w) return "";
    if (w.unknown) return this.T("Unknown"); if (w.on == null) return this.T("Not changed"); const lamp = dom(e) === "light"; if (!w.on) return this.T(lamp ? "Off (light)" : "Off");
    const b = w.attr.brightness, c = colourName(w.attr);
    return [this.T(lamp ? "On (light)" : "On") + (b != null ? ` ${Math.max(1, Math.round(b / 2.55))} %` : ""), b == null && dom(e) === "light" ? this.T("brightness unknown") : "", c ? this.T(c) : ""].filter(Boolean).join(" · ");
  }
  update() {
    const el = this.el; if (!el || this.isOver) return;
    const put = (q, x) => { const y = el.querySelector(q); if (y.textContent !== x) y.textContent = x; }, M = this.modeKey, L = (a) => this.names(a);
    const v = this.k._sheet.v, title = this.T(this.map.size ? "Preview: {a}" : "Scene: {a}", { a: this.nameOf(this.ent) });   // "preview" only when something is shown
    if (v && v.id === "scene-preview" && v.title !== title) { v.title = title; this.k._sheet.el.querySelector("h2").textContent = title; }
    put(".sgscv-lage", M === "loading" ? this.T("Reading the scene …") : M === "sending" ? this.T("Turning on the scene …")
      : M === "shown" ? this.T(this.lamps.length ? "This is how the house looks with the scene. Nothing has changed at home." : "The scene does not change any lamps.")
      : this.why === "error" ? this.T("The scene could not be read right now. The house is shown as it is now, and nothing has changed.")
      : this.why === "admin" ? this.T("Brightness and colour cannot be shown: only an administrator may read them in Home Assistant. The house is shown as it is now.") + " " + this.T("An administrator needs to show the scene here once.")
      : this.T("Brightness and colour cannot be shown: Home Assistant does not share them for this scene. The house is shown as it is now."));
    put(".sgscv-fel", this.error);
    const at = el.querySelector(".sgscv-sparat"); at.hidden = !this.savedAt;   // plain text when it may be wrong, otherwise only a small date
    if (this.savedAt) { at.classList.toggle("sg-varde", !this.stale); put(".sgscv-sparat", this.T(this.stale ? "Saved {d}, the scene may have changed" : "Saved {d}", { d: new Date(this.savedAt).toLocaleDateString(loc(this.k._hassLive), { day: "numeric", month: "long", year: "numeric" }) })); }
    for (const b of el.querySelectorAll("button[data-s]")) b.toggleAttribute("aria-disabled", false);
    const on = el.querySelector('[data-s="on"]'), no = el.querySelector('[data-s="cancel"]');
    if (M === "sending") { on.setAttribute("aria-busy", "true"); for (const b of [on, no]) b.setAttribute("aria-disabled", "true"); } else on.removeAttribute("aria-busy");
    el.querySelector('[data-s="again"]').hidden = !(M === "without" && this.why === "error");
    const unknown = this.lamps.some((e) => { const w = this.map.get(e); return w && w.on && dom(e) === "light" && w.attr.brightness == null; });
    const info = [this.changes.size && this.T("Changed for real during the preview: {a}. Cancel shows the house as it is now.", { a: L([...this.changes]) }),
      M !== "loading" && !this.lamps.length && !this.others.length && this.T("The scene does not say which lamps it contains."),
      this.others.length && this.T("The scene also changes: {a}.", { a: L(this.others) }), this.map.size && this.unseen.length && this.T("Not visible in the 3D house: {a}.", { a: L(this.unseen) }),
      unknown && this.T("Brightness unknown: the scene does not set one. The lamp is shown as it is now, or at full brightness if it is off.")].filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("");
    const box = el.querySelector(".sgscv-info"); if (box._html !== info) { box._html = info; box.innerHTML = info; }
    el.querySelector("h3").hidden = !this.lamps.length; put("h3", this.T("Lamps in the scene ({n})", { n: this.lamps.length }));
    const rows = this.lamps.map((e) => { const w = this.map.get(e); return `<li data-e="${esc(e)}">${w ? `<i aria-hidden="true"${w.on ? ` style="background:${swatch(w.attr)}"` : ""}></i>` : ""}<span class="sg-namn">${esc(this.nameOf(e))}</span><span class="sg-varde">${esc(this.valueText(e))}</span></li>`; }).join("");
    const ul = el.querySelector("ul"); if (ul._html !== rows) { ul._html = rows; ul.innerHTML = rows; }
  }
  names(L) { const n = L.map((e) => this.nameOf(e)), h = this.k._hassLive; return n.length > 6 ? listCard(h, n, 5) : itemList(h, n); }

  // ---------- the two ways out ----------
  cancel() { if (!this.isOver && this.modeKey !== "sending") this.k._sheet.close({ silent: true }); }

  async turnOn() {
    if (this.modeKey === "sending" || this.isOver) return;
    const k = this.k, S = k._control, before = this.modeKey, nameLabel = this.nameOf(this.ent);
    if (S.timeTravel()) { this.error = this.T("Leave the time travel first (press Now)."); return this.update(); }
    this.modeKey = "sending"; this.error = ""; this.update();
    let timer, no = null; const late = new Promise((r) => { timer = setTimeout(() => r("late"), SEND_MS); });
    const ok = await Promise.race([S.service("scene", "turn_on", this.ent, undefined, { silent: true, refused: (e) => { no = e; } }), late]); clearTimeout(timer);
    if (ok === true) {
      this.sent = true; const end = Date.now() + SETTLE_MS;   // keep the picture until the real lamps have followed, so that the house does not blink
      while (!this.isOver && this.shownOnes && Date.now() < end && [...this.shownOnes].some((e) => { const s = this.states()[e]; return s && !DEAD.has(s.state) && (s.state === "on") !== this.map.get(e).on; })) await new Promise((r) => setTimeout(r, 100));
      if (!this.isOver) await k._sheet.close({ silent: true });
      return S.receipt(this.T("{a}: started", { a: nameLabel }));
    }
    const text = no?.code ? this.T("Could not run {n}: {f}.", { n: nameLabel, f: why(no) }) : this.T(ok === "late" ? "No reply from Home Assistant. The scene may still have been turned on." : "The scene could not be turned on. Try again.");
    if (this.isOver) return S.receipt(text, { error: true });
    this.modeKey = before; this.error = text;
    if (this.start) for (const e of this.shownOnes) this.start.set(e, liveSig(this.states()[e]));
    this.update();
  }

  end() {   // the sheet closed, whatever closed it: everything back to the live states
    if (this.isOver) return; this.isOver = true;
    const k = this.k, wasShown = k._tryOut === this;
    clearTimeout(this.idleT); window.removeEventListener("keydown", this.onKey); k.removeEventListener("pointerdown", this.onUse); k.removeEventListener("keydown", this.onUse);
    if (this.unlock) this.unlock(); if (this.signEl) this.signEl.remove();
    if (wasShown) { k._tryOut = null; this.redraw(); }
    if (this.viewNr != null && k._displayModeNr === this.viewNr && k._displayMode === 1) k.show("utomhus");
    if (k._scenePreview === this) k._scenePreview = null;
    setTimeout(() => this.goBack(), 0);
  }
  goBack() {   // to the room or the button it was opened from, unless something else was opened meanwhile
    const k = this.k, F = this.from; if (!F || !k.isConnected || k._sheet.v || k._scenePreview || !k._mode || k._mode.modeKey !== F.modeKey) return;
    if (F.room && !k._selected) k._chooseGroup(F.room, false);
    const key = window.CSS.escape(this.ent), focus = () => { const b = k.shadowRoot.querySelector(F.room ? `.sgark [data-key="s-${key}"]` : `.sgvan [data-van="${key}"]`); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView?.({ block: "nearest" }); } };
    focus(); setTimeout(focus, 0);
  }
}
/** Opens the preview of a scene. Calls no service; "Turn on the scene" in the sheet makes the only call. */
export async function previewScene(k, ent) {
  if (k._control.blocked(ent)) return null;   // time travel, profiles and view-only screens say why themselves
  const old = k._scenePreview; if (old) { if (old.modeKey === "sending") return null; await k._sheet.close({ silent: true }); old.end(); }
  const h = k._hassLive || k._hass;
  await loadLanguage(h);
  if (!k.shadowRoot.querySelector("#sgscv-css")) { const st = styleEl(CSS); st.id = "sgscv-css"; k.shadowRoot.appendChild(st); }
  const p = (k._scenePreview = new ScenePreview(k, ent)); await p.open();
  if (!p.isOver && k._sheet.v && k._sheet.v.id !== "scene-preview") p.end();
  return p;
}
