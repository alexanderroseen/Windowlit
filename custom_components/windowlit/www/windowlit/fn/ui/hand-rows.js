import { esc } from "../text.js";
import { t as T } from "../lang.js";
import { ask } from "../style.js";
import { offline } from "../control.js";
import { actionFor, addReminder, callFor, holding, readReminders, remindChoices } from "../house-feed.js";
import { button } from "./ui.js";
import { kl } from "./kurva.js";
import { sameDay } from "../night-hours.js";

// The buttons in the rows under "Needs you": lock, close and remind me later. Fetched when the first row is there.
const STORE = "sg_paminn";
export const ANSWER_MS = 15e3, MOVE_MS = 60e3, LOOK_MS = 500;   // a lock on a weak radio needs seconds to answer; a gate that has started to move is given longer
const GOAL = { lock: "locked", close: "closed" }, MOVING = { lock: "locking", close: "closing" };
const WORD = { lock: ["Locked", "Locking", "Locking …"], close: ["Closed", "Closing", "Closing …"] };
const SILENT = { lock: "{a} did not answer. It is not locked.", close: "{a} did not answer. It is not closed." };
const UNDONE = { lock: "{a} is not locked. Check the door.", close: "{a} is not closed. Check that the way is clear." };

export class HandRows {
  /** redraw(key): draw the panel again, and put the focus on that button if nothing else has it. */
  constructor(k, redraw) { this.k = k; this.redraw = redraw; this.busy = new Map(); this.reminders = {}; }

  get h() { return this.k._hassLive || this.k._hass; }
  state(ent) { return ((this.h?.states || {})[ent] || {}).state; }
  now() { return Date.now(); }

  // ---------- what the panel asks at every drawing ----------
  /** The list from all-ok.js with what is being locked or closed still in it, until the lock has answered. That list is up to two seconds old: what is locked by now is taken away. */
  keep(poster) {
    for (const [ent, x] of [...this.busy]) this.look(ent, x);
    if (!poster) return poster;
    poster = poster.filter((p) => !((p.type === "read" && this.state(p.ent) === GOAL.lock) || (p.type === "port" && this.state(p.ent) === GOAL.close)));
    const gone = [...this.busy].filter(([ent]) => !poster.some((p) => p.ent === ent)).map(([, x]) => ({ ...x.p, modeKey: T(this.h, WORD[x.id][1]) }));
    return gone.length ? [...gone, ...poster] : poster;
  }
  /** The keys that rest until later. What has been solved is forgotten. */
  resting(poster) {
    const stored = this.stored(), all = readReminders(stored, this.now()), left = this.k._control?.timeTravel() ? all : holding(this.h, all, poster);
    if (Object.keys(left).length !== Object.keys(all).length) this.save(left);
    this.reminders = left; return new Set(Object.keys(left));
  }
  times() { return Object.values(this.reminders).map((r) => r.at); }
  /** " · 2 reminders at 18:00" for the line under the sentence. */
  note(keys) {
    const l = keys.map((key) => this.reminders[key]).filter(Boolean); if (!l.length) return "";
    const next = Math.min(...l.map((r) => r.at)), one = l.length === 1;
    return ` · ${T(this.h, this.today(next) ? (one ? "{n} reminder at" : "{n} reminders at") : one ? "{n} reminder tomorrow at" : "{n} reminders tomorrow at", { n: l.length })} ${kl(next)}`;
  }
  today(when) { return sameDay(when, this.now()); }

  stored() { try { return localStorage.getItem(STORE); } catch (e) { return JSON.stringify(this.reminders); } }
  save(o) { this.reminders = o; try { localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {   } }

  // ---------- the buttons ----------
  /** Only what this screen may do: not on a child's or a babysitter's screen, on one that only shows, back in time or without contact. */
  may(ent) {
    const k = this.k, C = k._control, can = k._hass && k._hass.can;
    return !!C && k.profileAllows(ent) && !(k._fn && k._fn.only()) && !C.timeTravel() && !offline(this.h) && !(can && can.control === false) && !C.sourceInterlock(ent) && !C.guestNo?.(ent);
  }
  action(p) { return p.ent && !p.other && (p.type === "read" || p.type === "port") && this.may(p.ent) ? actionFor(this.h, p.ent, p.nameLabel) : null; }   // other: the car is locked from the car
  html(p) {
    const h = this.h, n = esc(p.keyName), x = this.busy.get(p.ent), a = x ? null : this.action(p), later = T(h, "Remind me later");
    return (x ? button(T(h, WORD[x.id][2]), { small: true, loading: true, of: true, attr: `data-b="hand" data-n="${n}" data-key="h-${n}"`, label: `${T(h, WORD[x.id][2])} ${p.nameLabel}` })
      : a ? button(a.label, { small: true, attr: `data-b="hand" data-n="${n}" data-key="h-${n}"`, label: T(h, a.id === "lock" ? "Lock {a}" : "Close {a}", { a: a.name }) }) : "")
      + (x || !remindChoices(h, p, this.now()).length ? "" : button(later, { small: true, type: "spok", attr: `data-b="paminn" data-n="${n}" data-key="p-${n}"`, label: `${later}: ${p.text}` }));
  }
  say(text, o) { const C = this.k._control; if (C && this.k.isConnected !== false) C.receipt(text, o); }

  // ---------- lock and close ----------
  async press(p) {
    const k = this.k, C = k._control, a = !this.asking && !this.busy.has(p.ent) && this.action(p), key = `h-${p.keyName}`; if (!a) return;
    this.asking = true; let yes; try { yes = await ask(k, { title: a.question, ja: a.label, no: T(this.h, "Cancel") }); } finally { this.asking = false; }
    if (yes !== true) return this.redraw(key);
    if (C.blocked(p.ent)) return this.redraw(key);   // says why by itself
    const { call } = callFor(this.h, a, true);       // somebody may have locked it while the question was open
    if (!call) { this.say(this.state(p.ent) === GOAL[a.id] ? `${a.name}: ${T(this.h, WORD[a.id][0])}` : this.trouble(p.ent, { id: a.id, name: a.name })); return this.redraw(key); }
    const x = { id: a.id, name: a.name, p, from: this.now(), moved: false }; this.busy.set(p.ent, x); this.wait(p.ent, x); this.redraw(key);
    if (!(await C.service(call.domain, call.service, p.ent, undefined, { asked: true })) && this.busy.get(p.ent) === x) { this.drop(p.ent, x); this.redraw(key); }   // service has told what went wrong
  }
  // The state is read by the button itself: the card draws the panel again only when some of the entities change.
  wait(ent, x) { x.timer = setTimeout(() => { if (this.busy.get(ent) === x) { if (this.look(ent, x)) this.redraw(`h-${x.p.keyName}`); else this.wait(ent, x); } }, LOOK_MS); }
  /** True when the wait is over: locked, jammed, or no answer in time. */
  look(ent, x) {
    const s = this.state(ent), moving = s === MOVING[x.id]; if (moving) x.moved = true;
    const over = s === GOAL[x.id] || s === "jammed" || this.now() - x.from >= (moving ? MOVE_MS : ANSWER_MS); if (over) this.end(ent, x); return over;
  }
  drop(ent, x) { clearTimeout(x.timer); this.busy.delete(ent); }
  end(ent, x) {
    this.drop(ent, x); const ok = this.state(ent) === GOAL[x.id];
    this.say(ok ? `${x.name}: ${T(this.h, WORD[x.id][0])}` : this.trouble(ent, x), { error: !ok });
  }
  trouble(ent, x) {
    const h = this.h, s = this.state(ent);
    return T(h, offline(h) ? "Connection lost. Reconnect to Home Assistant to use the controls." : !s || s === "unavailable" || s === "unknown" ? "{a} is not responding" : s === "jammed" ? "{a} is jammed" : (x.moved ? UNDONE : SILENT)[x.id], { a: x.name });
  }

  // ---------- remind me later ----------
  async remind(p) {
    const k = this.k, h = this.h, key = `p-${p.keyName}`, choice = remindChoices(h, p, this.now()); if (this.asking || !choice.length) return;
    this.asking = true; let id;
    try { id = await ask(k, { title: T(h, "Remind me later"), text: p.text, choice: [...choice.map((c) => ({ id: c.id, text: `${c.text} · ${kl(c.at)}` })), { id: "", text: T(h, "Cancel") }] }); } finally { this.asking = false; }
    const before = readReminders(this.stored(), this.now()), all = id ? addReminder(before, p, id, this.now()) : before, r = all !== before && all[p.keyName];
    if (r) {
      this.save(all);
      const undo = () => { const o = readReminders(this.stored(), this.now()); delete o[p.keyName]; this.save(o); this.redraw(key); };
      this.say(T(h, this.today(r.at) ? "Reminds at {k}: {a}" : "Reminds tomorrow at {k}: {a}", { k: kl(r.at), a: p.text }), { undo });
    }
    this.redraw(key);
  }
}
