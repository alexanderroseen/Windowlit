// The picture of the house as light switches (house-mode.js): a press on a room turns its lamps on or off, and Undo gives each lamp back its strength and its colour.
// Fetched the first time somebody chooses Lights under the picture. The list, its question before something important goes out and what is said when no lamp answers are those of the Rooms view.
import { RoomList, UNDO_MS, asItWas } from "./dashboard-rooms.js";
import { t, why } from "./lang.js";
import { isOn } from "./quick-lamp-sheet.js";
import { roomDim } from "./house-mode.js";

/** What brings the lamps back to how they are now: those that are lit in their own strength and colour, the others off. */
export function wayBack(h, lamps) {
  const there = lamps.filter((e) => h.states[e]), lit = there.filter((e) => isOn(h.states[e])), dark = there.filter((e) => !isOn(h.states[e]));
  return [...asItWas(h, lit), ...(dark.length ? [{ domain: dark.every((e) => e.startsWith("light.")) ? "light" : "homeassistant", service: "turn_off", data: {}, target: { entity_id: dark } }] : [])];
}

export class HouseLights extends RoomList {
  /** The room was pressed in the picture. rooms: the house as it is drawn now. True when it was a matter for the lamps, also when nothing could be sent. */
  press(rooms, id) {
    const h = this.on.hass(); this.read(h, rooms); const l = this.list.find((x) => x.id === id); if (!l || !l.total) return false;
    if (!l.usable.length && !this.on.lost()) { this.tell(t(h, l.quiet === 1 ? "{n} light is not responding" : "{n} lights are not responding", { n: l.quiet || l.total })); return true; }
    this.toggle(id); return true;
  }
  /** The finger was drawn over the room: its lit lamps get this strength, or in a dark room all that can be dimmed. 0 turns the room off. */
  dim(rooms, id, pct) {
    const h = this.on.hass(); this.read(h, rooms); const l = this.list.find((x) => x.id === id), d = l && roomDim(h, l.usable); if (!d) return;
    if (this.on.lost()) return this.tell(t(h, "No connection to Home Assistant"));
    if (!(pct > 0)) return this.shown(l) ? this.toggle(id) : undefined;
    this.touch(); this.leave(d.lamps); this.settle(id); this.undo = { id, calls: wayBack(h, d.lamps), until: this.now() + UNDO_MS };
    this.on.say(`${l.name}: ${pct} %`, this.offer(UNDO_MS));
    return this.send({ domain: "light", service: "turn_on", data: { brightness_pct: pct }, target: { entity_id: d.lamps } }).catch((err) => { this.undo = null; this.tell(t(h, "Could not change {n}: {f}.", { n: l.name, f: why(err) })); });
  }
  toggle(id) {
    const h = this.on.hass(), l = this.list.find((x) => x.id === id), was = this.pending.get(id), calls = l ? wayBack(h, l.usable) : [], done = super.toggle(id), p = this.pending.get(id);
    if (!p || p === was) return done;   // nothing was sent: no contact, or a question is waiting for its answer
    // Pressed again before the lamps have answered: Undo still leads back to how it was before the first press.
    const first = was && this.undo && this.undo.id === id ? this.undo.calls : calls;
    this.undo = { id, calls: first, until: this.now() + UNDO_MS }; this.on.say(t(h, p.want ? "{n} on." : "{n} off.", { n: l.name }), this.offer(UNDO_MS)); return done;
  }
}
