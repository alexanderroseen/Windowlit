// Home Assistant can tell of a hundred changes a second. A card gets the first one at once, then at most one every 250 ms, and always the last one.
//   later(h)   first in the card's own `set hass`: true = these states wait, the newest ones win
//   wake()     the page is seen again: what came while it was hidden is given, once. true = something was
// What cannot wait goes past and takes the newest values with it: an alarm, someone at the door, the contact, the user, the language, the colours, and the answer to a press.
// The whole home is compared once for each time the card is told, never for each change.
import { changed } from "./quick-changes.js";

export const GATHER_MS = 250, OWN_MS = 5000;   // OWN_MS: how long after a press a change may be the answer to it
const ALARMS = new Set(["smoke", "gas", "carbon_monoxide", "moisture", "heat", "safety", "tamper"]), BELL = /door_?bell|ring_?klock|d[oö]rr_?klock/i;
/** Only told about: nobody turns these on or off, so they are never the answer to a press. */
const TOLD = /^(sensor|binary_sensor|device_tracker|person|weather|sun|zone|event|calendar|image|camera|update)\./;
const contact = (h) => h.connected !== false && h.connection?.connected !== false;

let pressed = -Infinity;
/** Somebody has pressed something, in the card or in a dialog of Home Assistant's own. */
export const press = (at = performance.now()) => { pressed = at; };
for (const n of ["pointerdown", "pointerup", "keydown", "click", "input"]) globalThis.addEventListener?.(n, () => press(), { capture: true, passive: true });   // one for the page, however many cards there are

export function cannotWait(id, s) {
  const a = (s && s.attributes) || {}, kind = id.slice(0, id.indexOf(".")); if (kind === "alarm_control_panel" || kind === "siren") return true;
  if (kind === "binary_sensor" && ALARMS.has(a.device_class)) return true;
  return /^(event|binary_sensor|button|input_button|input_boolean)$/.test(kind) && (a.device_class === "doorbell" || BELL.test(id) || BELL.test(a.friendly_name || ""));
}
/** Something else than states differs. Functions are left out: a made-up home gets new ones every time. */
function otherHome(h, was) {
  for (const k in h) if (k !== "states" && h[k] !== was[k] && typeof h[k] !== "function") return true;
  for (const k in was) if (!(k in h)) return true;
  return false;
}

export class Gather {
  /** give(h): the card's setter. shown(): the home the card has now. still(): nobody can see it. through(): whoever gives it states has gathered them already. busy(): it waits for an answer, or asks something. */
  constructor(give, shown, { still = () => false, through = () => false, busy = () => false, clock = () => performance.now() } = {}) { Object.assign(this, { set: give, shown, still, through, busy, clock, told: -Infinity, timer: 0, states: null }); }
  later(h) {
    if (this.giving) return false;
    if (h && (h === this.passed || h === this.shown())) {   // the card draws again with what it has: what waits goes on waiting, unless it is from another home
      if (this.states && otherHome(h, this.states)) this.pass(h); return false;
    }
    const was = this.last, now = this.clock(), on = !h || contact(h), same = on === this.on; this.last = h; this.on = on;
    if (h?.states && was?.states) {
      if (this.still()) { this.states = h; return true; }
      if (!this.through() && now - this.told < GATHER_MS && same && !this.urgent(h, was, now)) { this.states = h; this.timer ||= setTimeout(() => this.give(), GATHER_MS - (now - this.told)); return true; }
    }
    this.pass(h); return false;
  }
  wake() { const n = !!this.states; this.give(); return n; }
  give() {
    clearTimeout(this.timer); this.timer = 0; const h = this.states; if (!h || this.still()) return;
    this.pass(h); this.giving = true; try { this.set(h); } finally { this.giving = false; }
  }
  pass(h) {
    clearTimeout(this.timer); this.timer = 0; this.states = null; this.told = this.clock(); const was = this.passed; this.passed = this.last = h;
    if (!h?.states || this.through()) this.first = null; else this.learn(h.states, was?.states);
  }
  /** Which entities cannot wait, and which can answer a press. Read out of the home when something has come or gone, else only out of what has changed. */
  learn(st, was) {
    const d = this.first && was && st !== was ? changed(st, was) : null, add = (e) => { if (cannotWait(e, st[e])) { this.first.add(e); this.own.delete(e); } else if (!TOLD.test(e)) this.own.add(e); };
    if (!this.first || !was || d?.whole) { this.first = new Set(); this.own = new Set(); for (const e in st) add(e); } else if (d) d.ids.forEach(add);
  }
  urgent(h, was, now) {
    if (!this.first || otherHome(h, was)) return true; const st = h.states, old = was.states;
    for (const e of this.first) if (st[e] !== old[e] && st[e]?.state !== old[e]?.state) return true;
    if (now - pressed < OWN_MS || this.busy()) for (const e of this.own) if (st[e] !== old[e]) return true;
    return false;
  }
}
