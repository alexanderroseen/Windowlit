// The scene that is on, in the Lighting view: which one it is, and one slider that makes all its lamps brighter or dimmer together. The scene itself is not changed, and it still counts as the one that is on.
//   activeScene(h, scenes, now, buttons)   the scene that is on: run within 12 hours, and lamps of it are lit
//   scaled(base, v)               what each lamp gets when the brightest one is to be v per cent: the lamps keep their relation to each other
//   SceneDim                      the value under the finger, what is sent, and the wait for the lamps
// A scene can have forty lamps on a slow radio. Nothing is sent while the finger is down, and lamps that get the same value share one message.
import { canDim, isOn, pctOf } from "./quick-lamp-sheet.js";
import { canControl } from "./quick-model.js";
import { sceneLights } from "./scene-lights.js";
import { ANSWER_MS } from "./dashboard-rooms.js";
import { countWord } from "./quick-room-list.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, why } from "./lang.js";
import { send } from "./send.js";

export const ACTIVE_MS = 12 * 36e5, NEAR = 3, KEY_MS = 500;   // how long a scene counts; steps a lamp may round to; how long an arrow key may rest

/** buttons: the scenes with a button of their own. One of them wins over a newer one: an automation that lights the garden must not take the place of the scene somebody chose for the evening.
 *  A lamp belongs to the scene that set it last. A scene that has lost half of its lamps to newer ones is no longer on. */
export function activeScene(h, scenes, now = Date.now(), buttons = []) {
  const run = scenes.map((x) => ({ ...x, at: Date.parse((h.states[x.entity] || {}).state) })).filter((x) => x.at > now - ACTIVE_MS && x.at <= now + 6e4).sort((a, b) => b.at - a.at), taken = new Set(), on = [];
  for (const x of run) {
    const all = sceneLights(h, h.states[x.entity]), own = all.filter((e) => !taken.has(e)); all.forEach((e) => taken.add(e)); if (own.length * 2 <= all.length) continue;   // Hue's own scenes do not say which lamps they have: 0 of 0
    const lit = own.filter((e) => isOn(h.states[e])); if (!lit.length) continue; const dim = lit.filter((e) => canDim(h.states[e]) && canControl(h, e));
    on.push({ ...x, on: lit.length, dim, level: Math.max(0, ...dim.map((e) => pctOf(h.states[e]))) });
  }
  return on.find((x) => buttons.includes(x.entity)) || on[0] || null;
}
export function scaled(base, v) {
  const top = Math.max(1, ...base.values()), by = new Map();
  for (const [e, p] of base) { const to = Math.max(1, Math.min(100, Math.round((p * v) / top))); if (!by.has(to)) by.set(to, []); by.get(to).push(e); }
  return by;
}

export class SceneDim {
  /** on: { hass(), lost(), say(text), redraw(), before(ids) } */
  constructor(on, now = Date.now) { this.on = on; this.now = now; this.d = null; this.held = false; this.base = null; }
  read(h, scenes, buttons) { this.x = activeScene(h, scenes, this.now(), buttons); if (this.d && (!this.x || this.d.key !== this.key())) this.drop(); if (this.d) this.look(h); return this.x; }
  key() { return this.x ? `${this.x.entity} ${this.x.at}` : ""; }
  level() { return this.d ? this.d.v : this.x ? this.x.level : 0; }
  drop() { if (this.d) { clearTimeout(this.d.timer); this.d = null; } }
  clear() { this.drop(); this.held = false; this.base = null; }

  dim(v, done = false) {
    if (!this.x || !this.x.dim.length) return; const h = this.on.hass();
    if (this.on.lost()) { this.drop(); this.on.say(t(h, "No connection to Home Assistant")); return this.on.redraw(); }
    if (this.d) clearTimeout(this.d.timer); this.d = { key: this.key(), v: Math.max(1, Math.min(100, Math.round(v))), sent: 0 };
    if (done) return this.push(); if (!this.held) this.d.timer = setTimeout(() => this.push(), KEY_MS);
  }
  hold(held) { this.held = held; if (!held && this.d && !this.d.sent) { clearTimeout(this.d.timer); this.d.timer = setTimeout(() => this.push(), KEY_MS); } }

  // The relation between the lamps is kept from the first time: at 1 % they are all alike, and going up again would leave them so.
  // It is taken anew when somebody has changed a lamp by hand since, or when another lamp of the scene has been lit.
  from(h) {
    const b = this.base, ids = this.x.dim;
    if (b && b.key === this.key() && ids.every((e) => b.sent.has(e) && Math.abs(pctOf(h.states[e]) - b.sent.get(e)) <= NEAR)) return new Map(ids.map((e) => [e, b.lamps.get(e)]));
    return new Map(ids.map((e) => [e, pctOf(h.states[e])]));
  }
  push() {
    const d = this.d; if (!d || !this.x) return; clearTimeout(d.timer); if (this.on.lost()) return this.drop();
    const h = this.on.hass(), lamps = this.from(h), by = scaled(lamps, d.v), name = this.x.name;
    this.base = { key: d.key, lamps, sent: new Map([...by].flatMap(([p, l]) => l.map((e) => [e, p]))) };
    d.sent = this.now(); d.before = [...lamps.keys()].map((e) => h.states[e]); d.ids = [...lamps.keys()]; this.on.before(d.ids);
    d.timer = setTimeout(() => { if (this.d === d) { this.look(this.on.hass()); this.on.redraw(); } }, ANSWER_MS + 50);
    const calls = [...by].map(([p, ids]) => [p, ids.filter((e) => Math.abs(pctOf(h.states[e]) - p) > 0)]).filter(([, ids]) => ids.length);
    return Promise.all(calls.map(([p, ids]) => Promise.resolve().then(() => send(h, "light", "turn_on", { brightness_pct: p }, { entity_id: ids }, { hides: this.on.hides?.() })))).catch((err) => {
      this.base = null; if (this.d !== d) return; this.drop(); this.on.say(t(h, "Could not change {n}: {f}.", { n: name, f: why(err) })); this.on.redraw(); });
  }
  /** Lets go of the value when the lamps have answered, or never will. */
  look(h) {
    const d = this.d; if (!d || !d.sent || this.held) return; const met = d.ids.every((e) => !isOn(h.states[e]) || Math.abs(pctOf(h.states[e]) - this.base.sent.get(e)) <= NEAR);
    if (!met && this.now() - d.sent < ANSWER_MS) return;
    this.drop(); if (!met && !this.on.lost() && d.ids.every((e, i) => h.states[e] === d.before[i])) this.on.say(t(h, "The lights in {a} did not answer", { a: (this.x || {}).name || "" }));
  }
}

export function sceneHtml(h, S, lost = 0) {
  const x = S.x; if (!x) return ""; const v = S.level(), slide = x.dim.length > 0;
  // No lamp, no switch and no level beside the name: this is all of a scene, and must not be taken for one lamp in the list.
  return `<div style="--v:${v}%"><div class="sc-h">${icon("sun")}<div><h2>${esc(t(h, "Scene: {a}", { a: x.name }))}</h2><p>${esc(t(h, "The scene is on"))} · ${esc(countWord(h, x.on))}</p></div></div>${slide
    ? `<div class="sc-d"><p><span>${esc(t(h, "All the lamps in the scene"))}</span><span class="v">${v} %</span></p><div class="dim"><i></i><input type="range" min="1" max="100" step="1" value="${v}" data-scenedim aria-label="${esc(t(h, "Brightness of the whole scene, {n}", { n: x.name }))}" aria-valuetext="${v} %"${lost ? " disabled" : ""}></div></div>` : ""}</div>`;
}
