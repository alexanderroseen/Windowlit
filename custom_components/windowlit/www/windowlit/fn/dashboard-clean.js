// The picture of the house as a list of rooms to clean (house-mode.js): a press on a room chooses it, and one button under the picture sends the robot to all that are chosen.
// Fetched the first time somebody chooses Clean under the picture. Which robot can go to which room is known by room-facts.js, through the areas in Home Assistant and never through numbers.
import { esc } from "./text.js";
import { icon } from "./icons.js";
import { listCard, t, why } from "./lang.js";
import { roomRobots } from "./room-facts.js";
import { send } from "./send.js";

const PAUSE = 4, HOME = 16, START = 8192;                          // VacuumEntityFeature
const START_MS = 3 * 60e3, ANSWER_MS = 15e3, HOME_MS = 10 * 60e3;   // HOME_MS: a robot washes its mop in the dock in the middle of a run
const OUT = new Set(["cleaning", "paused"]), SAY = { cleaning: "Cleaning", paused: "Paused", returning: "Returning", error: "Error", docked: "Docked", idle: "Idle" };
const same = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();

export class HouseClean {
  /** on: { hass(), hides(), lost(), can(): cleanRooms of house-mode.js, rooms(), say(text), redraw() } */
  constructor(on) { this.on = on; this.picked = []; this.runs = new Map(); this.waits = new Map(); this.now = () => Date.now(); }
  is(e) { return this.on.hass().states[e]?.state; }
  name(e) { return String(this.on.hass().states[e]?.attributes?.friendly_name || e).trim().replace(/^(.+?)\s+\1$/, "$1"); }   // some integrations put the name of the device before the same name
  /** The names of the rooms as they are drawn. One area can be two of them. */
  names(areas) {
    const can = this.on.can(), h = this.on.hass();
    return areas.flatMap((a) => { const l = this.on.rooms().filter((r) => can.get(r.id)?.area === a).map((r) => r.nameLabel); return l.length ? [...new Set(l)] : [h.areas?.[a]?.name || a]; });
  }
  /** What has changed by itself: a room that no robot can go to is not chosen any more, and a run is over when the robot has been home for a while. */
  read() {
    const there = new Set([...this.on.can().values()].map((c) => c.area)); this.picked = this.picked.filter((a) => there.has(a));
    for (const [e, w] of this.waits) if (this.is(e) !== w.was) this.settle(e);
    for (const [e, r] of this.runs) {
      const s = this.is(e); if (OUT.has(s)) { r.seen = true; r.home = 0; continue; } if (!r.seen || s === "returning" || s === "error") continue;
      r.home ||= this.now(); if (this.now() - r.home > HOME_MS) this.drop(e);
    }
  }
  settle(e) { clearTimeout(this.waits.get(e)?.timer); this.waits.delete(e); }
  drop(e) { clearTimeout(this.runs.get(e)?.timer); this.runs.delete(e); }
  /** The area that the robot says that it is in, among those it was sent to. */
  at(e, areas) {
    const h = this.on.hass(), reg = h.entities || {}, d = reg[e]?.device_id, id = d && Object.keys(reg).find((x) => reg[x].device_id === d && x.startsWith("sensor.") && (reg[x].translation_key === "current_room" || x.endsWith("_current_room")));
    const s = id && h.states[id]?.state; return (s && areas.find((a) => same(h.areas?.[a]?.name, s) || this.names([a]).some((n) => same(n, s)))) || "";
  }
  /** For the signs in the picture. */
  state() {
    const run = new Set(); let now = "";
    for (const [e, r] of this.runs) { if (r.home) continue; for (const a of r.areas) run.add(a); if (this.is(e) === "cleaning") now ||= this.at(e, r.areas); }
    return { can: this.on.can(), picked: [...this.picked], run, now };
  }
  clear() { this.picked = []; }
  /** Has it a run of its own, that a new order would break off? One that has been sent and has not left yet has. */
  busy(e) { const r = this.runs.get(e); return OUT.has(this.is(e)) || (!!r && !r.seen); }
  /** The room was pressed. True when it was a matter for the robot, also when it could not be chosen. */
  press(id) {
    const h = this.on.hass(), c = this.on.can().get(id); if (!c) return false; if (this.on.lost()) return this.tell(t(h, "No connection to Home Assistant"));
    if (this.picked.includes(c.area)) this.picked = this.picked.filter((a) => a !== c.area);
    else if (this.busy(c.robot)) return this.tell(t(h, "{a} is out cleaning. Send it home to choose other rooms.", { a: this.name(c.robot) }));
    else if (this.is(c.robot) === "error") return this.tell(t(h, "{a} has stopped with a fault. Look at it first.", { a: this.name(c.robot) }));
    else this.picked.push(c.area);
    this.on.redraw(); return true;
  }
  tell(text) { this.on.say(text); return true; }
  send(c) { return Promise.resolve().then(() => send(this.on.hass(), c.domain, c.service, c.data, c.target, { hides: this.on.hides?.() })); }
  failed(e, err) { this.tell(t(this.on.hass(), "Could not change {n}: {f}.", { n: this.name(e), f: why(err) })); this.on.redraw(); }
  act(what, e) {
    if (this.on.lost()) return this.tell(t(this.on.hass(), "No connection to Home Assistant"));
    if (what === "go") return this.go(); if (this.waits.has(e)) return;
    const w = { was: this.is(e) }; this.waits.set(e, w); this.on.redraw();
    w.timer = setTimeout(() => { if (this.waits.get(e) !== w) return; this.waits.delete(e); this.tell(t(this.on.hass(), "{a} is not responding", { a: this.name(e) })); this.on.redraw(); }, ANSWER_MS);
    return this.send({ domain: "vacuum", service: { pause: "pause", on: "start", home: "return_to_base" }[what], data: {}, target: { entity_id: e } }).then(() => { if (what === "home") { this.drop(e); this.on.redraw(); } }, (err) => { this.settle(e); this.failed(e, err); });
  }
  /** One order for each robot, with all its rooms in the order they were pressed. */
  go() {
    if (this.sending || !this.picked.length) return; const h = this.on.hass(), by = new Map(), can = [...this.on.can().values()];
    for (const a of this.picked) {
      const c = can.find((x) => x.area === a); if (!c) continue;
      if (this.busy(c.robot)) return this.tell(t(h, "{a} is out cleaning. Send it home to choose other rooms.", { a: this.name(c.robot) }));   // somebody else has sent it off meanwhile
      const call = c.start(), g = by.get(c.robot); if (!g) { by.set(c.robot, { areas: [a], call }); continue; }
      g.areas.push(a); for (const k of ["cleaning_area_id", "rooms"]) if (call.data[k]) g.call.data[k].push(...call.data[k]);
    }
    this.sending = true; this.on.redraw(); const gone = [];
    return Promise.all([...by].map(([e, g]) => this.send(g.call).then(() => {
      const names = this.names(g.areas), r = { areas: g.areas, seen: false }; this.drop(e); this.picked = this.picked.filter((a) => !g.areas.includes(a)); this.runs.set(e, r);
      gone.push(t(h, "{a} goes to {b}.", { a: this.name(e), b: listCard(h, names, 3) }));
      r.timer = setTimeout(() => { if (this.runs.get(e) !== r || r.seen || OUT.has(this.is(e))) return; this.runs.delete(e); this.tell(t(this.on.hass(), "{a} has not started.", { a: this.name(e) })); this.on.redraw(); }, START_MS);
    }, (err) => [e, err]))).then((l) => { this.sending = false; const bad = l.find(Boolean); if (bad) return this.failed(...bad); this.tell(gone.join(" ")); this.on.redraw(); });
  }
  /** Under the picture: each robot that is out, and the button for the rooms that are chosen. */
  html() {
    const h = this.on.hass(), lost = this.on.lost(), can = this.on.can(), off = (x) => (x || lost ? ' aria-disabled="true"' : "");
    const out = [...new Set([...roomRobots(h), ...this.runs.keys()])].filter((e) => OUT.has(this.is(e)) || this.is(e) === "returning" || (this.runs.has(e) && !this.runs.get(e).home));
    const button = (e, what, word) => `<button type="button" class="btn" data-clean="${what}" data-e="${esc(e)}"${off(this.waits.has(e))}>${esc(t(h, word))}</button>`;
    const rows = out.map((e) => {
      const s = this.is(e), f = Number(h.states[e]?.attributes?.supported_features) || 0, r = this.runs.get(e), names = r ? listCard(h, this.names(r.areas), 3) : "";
      const go = s === "cleaning" && f & PAUSE ? button(e, "pause", "Pause") : s === "paused" && f & START ? button(e, "on", "Continue") : "", home = OUT.has(s) && f & HOME ? button(e, "home", "Send home") : "";
      return `<div class="ro">${icon(s === "error" ? "warning" : "robot")}<span><b>${esc(this.name(e))}</b><br>${esc([t(h, r && !r.seen && !OUT.has(s) && SAY[s] && s !== "error" ? "Starting" : SAY[s] || "Not responding"), names].filter(Boolean).join(" · "))}</span>${go}${home}</div>`;
    });
    const n = this.on.rooms().filter((r) => this.picked.includes(can.get(r.id)?.area)).length, free = [...can.values()].some((c) => !out.includes(c.robot));
    if (n) rows.push(`<div class="ro"><button type="button" class="btn main" data-clean="go"${off(this.sending)}>${esc(n === 1 ? t(h, "Clean {a}", { a: this.names(this.picked)[0] }) : t(h, "Clean {n} rooms", { n }))}</button></div>`);
    else if (free || !rows.length) rows.push(`<div class="ro">${icon("info")}<span>${esc(t(h, "Press the rooms to be cleaned."))}</span></div>`);
    return rows.join("");
  }
}
