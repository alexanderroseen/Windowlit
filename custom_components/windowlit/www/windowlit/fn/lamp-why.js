/* "Why?" in the box of a lamp, a cover, a lock or a sensor: one sentence about what did it, what else controls it, and the way to the whole map.
   Fetched at the press. The automations are read once and used for the next thing too. It only asks questions. */
import { styleEl, esc, nameOn } from "../overview.js";
import { icon } from "./icons.js";
import { t as tr } from "./lang.js";
import { lastMove } from "./last-move.js";
import { offline } from "./control.js";
import { seesPeople } from "./home-lists.js";
import { stateWord } from "./text.js";
import { readHome, buildGraph, around, lastChange, startedBy, keepReading, keptReading } from "./automation-map.js";
import { Words, AutomationView, bringUp } from "./automation-view.js";

const CSS = `
  .sgwhy{display:flex;flex-direction:column;gap:8px;overflow-wrap:anywhere;color:var(--sg-text)}
  .sgwhy :is(p,h3,ul){margin:0}
  .sgwhy p{color:var(--sg-text);line-height:1.4}
  .sgwhy [hidden]{display:none}
  .sgwhy h3{font-size:var(--sg-fs);font-weight:600;color:var(--sg-text)}
  .sgwhy .wysvar{display:flex;flex-direction:column;gap:10px;padding:4px 0 8px}
  .sgwhy ul{list-style:none;padding:0}
  .sgwhy li{padding:6px 0;line-height:1.35}
  .sgwhy li+li{border-top:1px solid var(--sg-linje)}
  .sgwhy li span{display:block;color:var(--sg-text-gra);font-size:var(--sg-fs-s)}
  .sgwhy .wym{color:var(--sg-text-gra);font-size:var(--sg-fs-s)}
  .sgwhy progress{width:100%;height:10px;accent-color:var(--sg-aktiv)}
  .sgwhy button.alla{margin-top:0}
`;
const WEEK = 7 * 864e5, PATIENCE = 6e3, ROWS = 3;

/** When it really became what it is. last_changed also moves when Home Assistant restarts or the thing was out of reach. { at, least } or null when the recorder does not say. */
export async function realMove(hass, id, state, now = Date.now()) {
  let t; const late = new Promise((done) => { t = setTimeout(() => done(null), PATIENCE); });
  try {
    const r = await Promise.race([late, hass.callWS({ type: "history/history_during_period", start_time: new Date(now - WEEK).toISOString(), end_time: new Date(now).toISOString(), entity_ids: [id], minimal_response: true, no_attributes: true, significant_changes_only: false })]);
    const m = lastMove((r || {})[id], now - WEEK); return m.at && m.state === state ? { at: m.at, least: m.least } : null;
  } catch (e) { return null; } finally { clearTimeout(t); }
}

/** lastChange, but with the time from the recorder when Home Assistant's own mark does not settle it. */
export async function whoDidIt(hass, home, graph, id) {
  const c = lastChange(home, graph, id); if (!c || c.sure === "certain" || c.state === "unavailable" || c.state === "unknown") return c;
  const m = await realMove(hass, id, c.state, home.now); if (!m || c.at - m.at < 1500) return c;
  if (m.least) return { ...c, at: m.at, by: null, others: undefined, sure: null, least: true };
  const s = home.states[id], then = { ...home, states: { ...home.states, [id]: { ...s, last_changed: new Date(m.at).toISOString(), context: {} } } };
  return lastChange(then, graph, id);
}

/** What else controls it (a sensor: what it starts), the latest to run first. */
export function besides(graph, id, not) {
  const r = around(graph, { focus: id, hub: 0 }), sensor = !r.controls.length && r.starts.length > 0;
  return { sensor, list: (sensor ? r.starts : r.controls).filter((x) => !not.includes(x.id)) };
}

const DOORS = new Set(["door", "window", "opening", "garage_door"]);
/** What started the automation, in words: "Motion in the hall 15.33". from: what startedBy gave. */
export function startWords(h, from, now = Date.now()) {
  const { id, state, at } = from, T = (s, v) => tr(h, s, v), s = (h.states || {})[id] || { attributes: {} }, d = id.slice(0, id.indexOf(".")), e = (h.entities || {})[id] || {}, room = (h.areas || {})[e.area_id || ((h.devices || {})[e.device_id] || {}).area_id];
  const a = nameOn(h, id), t = new Words(h, { states: h.states, now }, { byId: new Map() }).when(at);
  if (state === "on" && seesPeople(h, id)) return room && room.name ? T("Motion in {a} {t}", { a: room.name, t }) : T("Motion: {a} {t}", { a, t });
  if (d === "binary_sensor" && DOORS.has((s.attributes || {}).device_class) && (state === "on" || state === "off")) return T(state === "on" ? "{a} was opened {t}" : "{a} was closed {t}", { a, t });
  if (["event", "button", "input_button"].includes(d) || /_action$/.test(id)) return T("{a} was pressed {t}", { a, t });
  return T("{a} changed to {b} {t}", { a, b: stateWord(h, { ...s, entity_id: id, state }), t });
}

export class LampWhy {
  constructor(card, ent) {
    this.k = card; this.ent = ent; this.run = 0; this.phase = "idle"; this.open = false;
    const el = (this.el = document.createElement("div")); el.className = "sgwhy";
    el.append(styleEl(CSS), (this.head = document.createElement("div")), (this.say = document.createElement("p")), (this.box = document.createElement("div")));
    this.say.setAttribute("role", "status"); this.box.className = "wysvar"; this.box.id = "sgwhy-svar";
    el.addEventListener("click", (e) => { const b = e.target.closest("button[data-w]"); if (b) { e.stopPropagation(); this.press(b.dataset.w); } });
    el.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented && this.phase === "reading") { e.preventDefault(); e.stopPropagation(); this.stop(true); } });
    this.draw();
  }
  get h() { return this.k._hassLive || this.k._hass; }
  T(s, v) { return tr(this.h, s, v); }
  E(s, v) { return esc(this.T(s, v)); }
  stateNow() { return ((this.h || {}).states || {})[this.ent]; }

  press(w) {
    if (w === "why") { if (this.open) { this.stop(); this.open = false; this.draw(); } else this.ask(); }
    else if (w === "stop") this.stop(true); else if (w === "again") this.ask(); else if (w === "map") this.map();
  }
  /** said: somebody pressed Stop. Otherwise the box was left. */
  stop(said) { this.run++; if (this.phase !== "reading") return; this.phase = said ? "stopped" : "idle"; if (said) { this.draw(); this.focus("again"); } }
  focus(w) { const b = this.el.querySelector(`[data-w="${w}"]`); if (b) b.focus({ preventScroll: true }); }
  /** The button is often the last thing in sight on a phone: bring the answer up, never past the button. */
  show() {
    if (this.shown === this.run || !this.el.scrollIntoView) return; this.shown = this.run;
    bringUp(this.el, this.el.getBoundingClientRect().height > innerHeight / 3 ? "start" : "nearest");
  }
  held() { const r = this.el.getRootNode && this.el.getRootNode(), a = r && r.activeElement; return a && this.el.contains(a) ? a.dataset.w : null; }

  async ask() {
    const run = ++this.run, h = this.h, alive = () => run === this.run && this.el.isConnected && !(this.k._panel && this.k._panel.hidden && this.k._panel.contains(this.el)) && !this.k._control.timeTravel();
    this.open = true;
    if (offline(h)) { this.phase = "closed"; this.draw(); return; }
    try {
      let r = keptReading(h);
      if (!r) {
        const held = this.held(); this.phase = "reading"; this.draw(); if (held) this.focus("stop");
        const home = await readHome(h, { alive, progress: (a, b) => { const p = alive() && this.el.querySelector("progress"); if (p) { p.max = b; p.value = a; } } });
        if (!alive()) { if (run === this.run) { this.phase = "idle"; this.open = false; this.draw(); } return; }
        if (home.why) { this.phase = home.why; this.draw(); return; }
        const graph = buildGraph(home), c = graph.coverage; if (c.automations && c.unread.length >= c.automations && home.partial.length) { this.phase = "closed"; this.draw(); return; }
        keepReading(h, home, graph); r = keptReading(this.h) || { home, graph };
      }
      await this.answer(r, alive);
    } catch (e) { console.error("sg-hus-3d: lamp-why.js", e); if (run === this.run) { this.phase = "closed"; this.draw(); } }
  }
  async answer(r, alive) {
    const s = r.home.states[this.ent], was = this.c, same = was && s && this.at === s.last_changed && s.state === was.state;
    // What was certain stays certain while the lamp is only dimmed: a new brightness puts a mark of its own over the first one. The layer (lamp-trail.js) may have seen it happen.
    const trail = this.k._lampTrail && this.k._lampTrail.told(this.ent), kept = same && was.sure === "certain";
    const c = kept ? was : trail ? { at: trail.at, state: trail.state, by: trail.by, user: null, sure: "certain" } : await whoDidIt(this.h, r.home, r.graph, this.ent);
    if (!alive()) return;
    if (trail) this.from = trail.from; else if (!kept) this.from = c && c.by && c.sure === "certain" && c.by.startsWith("automation.") ? startedBy(r.home, r.graph, c.by, s.context) : null;
    const held = this.held(); this.c = c; this.at = s && s.last_changed; this.r = r; this.w = new Words(this.h, r.home, r.graph); this.phase = "ready"; this.draw(); this.show(); if (held) this.focus(this.el.querySelector(`[data-w="${held}"]`) ? held : "why");
  }
  /** The box was drawn anew or something changed at home: a new answer when the thing itself changed. */
  live() { const s = this.stateNow(); if (this.open && this.phase === "ready" && s && (s.last_changed !== this.at || (this.c && s.state !== this.c.state))) { this.at = s.last_changed; this.ask(); } }

  explorer() { const U = this.k._modesSheet && this.k._modesSheet.utforska; return U && U.can() && this.k._mode ? U : null; }
  async map() {
    const U = this.explorer(); if (!U) return;
    await U.showWhy(new AutomationView(this.k, { id: this.ent }));
  }

  draw() {
    const T = (s, v) => this.E(s, v), b = (w, text, ic) => `<button type="button" class="alla" data-w="${w}" data-key="w-${w}">${ic ? icon(ic) : ""} ${T(text)}</button>`;
    this.head.innerHTML = `<button type="button" class="alla" data-w="why" data-key="m-why" aria-expanded="${this.open}" aria-controls="sgwhy-svar">${icon("ask")} ${T("Why?")}</button>`;
    const tell = !this.open ? (this.k._lampTrail && this.k._lampTrail.words(this.ent)) || "" : this.phase === "reading" ? this.T("Reading the automations …") : this.phase === "ready" ? this.w.reason(this.ent, this.c, ((this.h || {}).user || {}).id) + (this.from ? ` ${startWords(this.h, this.from)}.` : "") : this.T({ admin: "Only an administrator can read the automations.", closed: "Home Assistant does not answer right now." }[this.phase] || "Stopped. Nothing was read.");
    if (this.say.textContent !== tell) this.say.textContent = tell; this.say.hidden = !tell;
    this.box.hidden = !this.open; if (!this.open) { this.box.innerHTML = ""; return; }
    this.box.innerHTML = this.phase === "reading" ? `<progress aria-label="${T("Reading the automations …")}"></progress>${b("stop", "Stop", "x")}`
      : this.phase === "ready" ? this.told()
      : this.phase === "admin" ? "" : b("again", "Read again", "redo");
  }
  told() {
    const T = (s, v) => this.E(s, v), W = this.w, G = this.r.graph, C = G.coverage, c = this.c, o = besides(G, this.ent, c ? [c.by, ...(c.others || [])] : []), named = !!(c && c.by), blind = C.unread.length || C.failed.length;
    const row = ({ id, via }) => { const n = G.byId.get(id), ran = n.kind === "scene" ? "" : n.lastTriggered ? this.T("Last run {t}", { t: W.when(Date.parse(n.lastTriggered)) }) : this.T("Never run"); return `<li>${esc(W.name(id))}<span>${esc([n.on === false ? this.T("Turned off") : "", ran, via.length ? this.T("through {a}", { a: W.names(via) }) : ""].filter(Boolean).join(" · "))}</span></li>`; };
    const l = o.list, more = l.length - ROWS;
    return `${l.length ? `<h3>${T(o.sensor ? "It starts these" : named ? "Also controls it" : "Controls it, the latest to run first")}</h3><ul>${l.slice(0, ROWS).map(row).join("")}</ul>${more > 0 ? `<p class="wym">${T("{n} more on the map", { n: more })}</p>` : ""}` : `<p class="wym">${T(named ? "Nothing else controls it." : "No automation controls it.")}</p>`}
      ${blind ? `<p class="wym">${T("Some automations could not be read, so something may be missing here.")}</p>` : ""}
      ${this.explorer() ? `<button type="button" class="alla" data-w="map" data-key="w-map">${T("Show on the automation map")}</button>` : ""}`;
  }
}
