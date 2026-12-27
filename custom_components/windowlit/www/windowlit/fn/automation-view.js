/* Why did it turn on? One thing or one room, and what starts, reads and controls it: in words and in the order it happens. A picture with arrows is there for those who want one.
   Everything comes from automation-map.js. Read when the view opens and with a button; it only asks questions, and an automation is only ever changed in Home Assistant. */
import { styleEl, esc, nameOn } from "../overview.js";
import { icon } from "./icons.js";
import { t as tr, dateText, hhmm, itemList, listCard, byName, zoneOf } from "./lang.js";
import { dateHere } from "./home-date.js";
import { sameDay } from "./night-hours.js";
import { stateWord } from "./text.js";
import { readHome, buildGraph, findProblems, findThings, explain, around, lastChange, keepReading, keptReading } from "./automation-map.js";

const CSS = `
  .sgauto{display:flex;flex-direction:column;gap:14px;overflow-wrap:anywhere}
  .sgauto [hidden]{display:none!important}
  .sgauto :is(h3,h4,p,ul,ol){margin:0}
  .sgauto h3{font-size:var(--sg-fs-l,1.125rem);line-height:1.3;color:var(--sg-text)}
  .sgauto h3:focus{outline:none}
  .sgauto h4{font-size:var(--sg-fs);font-weight:600;color:var(--sg-text)}
  .sgauto .akdel{display:flex;flex-direction:column;gap:8px}
  .sgauto .akm{color:var(--sg-text-gra);font-size:var(--sg-fs-s)}
  .sgauto .akrad{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
  .sgauto .akrad>.akm{flex:1 1 10em}
  .sgauto label{display:flex;flex-direction:column;gap:4px;color:var(--sg-text)}
  .sgauto :is(input,select){box-sizing:border-box;width:100%;min-height:48px;padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);font:inherit}
  .sgauto :is(input,select,summary,a,.akrull):focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}
  .sgauto progress{width:100%;height:10px;accent-color:var(--sg-aktiv)}
  .sgark .sgauto :is(.akkn,.aklank){box-sizing:border-box;display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text);text-decoration:none;text-align:start}
  .sgauto .akkn svg,.sgauto .aklank svg{flex:none;width:1.125rem;height:1.125rem}
  .sgauto .aklank:hover span{text-decoration:underline;text-underline-offset:.2em}
  .sgauto .akruta{padding:12px;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta-rad))}
  .sgauto .akhalv{border-inline-start:4px solid var(--sg-varning)}
  .sgauto .akfynd,.sgauto .akkort{list-style:none;padding:0 12px;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta-rad))}
  .sgauto .akfynd>li{display:flex;flex-direction:column;gap:6px;padding:12px 0}
  .sgauto .akfynd>li+li,.sgauto .akkort>li+li{border-top:1px solid var(--sg-linje)}
  .sgauto .akniva{display:flex;align-items:center;gap:8px}
  .sgauto .akniva svg{flex:none;width:1.375rem;height:1.375rem}
  .sgauto [data-niva=broken] .akniva svg{color:var(--sg-varning)}
  .sgauto summary{display:flex;align-items:center;gap:10px;min-height:52px;padding:6px 0;cursor:pointer;list-style:none;color:var(--sg-text)}
  .sgauto summary::-webkit-details-marker{display:none}
  .sgauto summary>svg:last-child{flex:none;width:1.125rem;height:1.125rem;margin-inline-start:auto;color:var(--sg-text-gra)}
  .sgauto details[open]>summary>svg:last-child{transform:rotate(180deg)}
  .sgauto summary>span{display:flex;flex-direction:column;min-width:0;line-height:1.35}
  .sgauto .aksteg{display:flex;flex-direction:column;gap:10px;padding:0 0 12px 1.6em}
  .sgauto .aksteg ul{padding-inline-start:1.1em}
  .sgauto .aksteg b{font-weight:600}
  .sgauto .akkort .aklank{margin-bottom:12px}
  .sgauto .akbild{position:relative;display:grid;grid-template-columns:repeat(3,minmax(6.6em,1fr));gap:0 clamp(20px,9%,56px);align-items:center;width:max-content;min-width:100%;font-size:var(--sg-fs-s)}
  .sgauto .akrull{overflow-x:auto;padding:4px}   /* large text: the picture is pulled sideways instead of breaking the words */
  .sgauto .akbild>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;color:var(--sg-text-2)}
  .sgauto .akbild>div{display:flex;flex-direction:column;gap:10px;width:0;min-width:100%}
  .sgark .sgauto .aknod{position:relative;width:100%;padding:6px 8px;border:1px solid var(--sg-kant);border-radius:12px;background:var(--sg-kontroll);text-align:start;line-height:1.25;font-size:var(--sg-fs-s)}
  .sgark .sgauto .aknod[data-vald]{border:3px double var(--sg-text)}
  .sgauto .aknod small{display:block;font-size:inherit;color:var(--sg-text-gra)}
  .sgauto [data-bild]{padding-top:8px}
  .sgauto .akteck{display:flex;flex-wrap:wrap;gap:4px 16px;list-style:none;padding:0}
  .sgauto .akteck li{display:flex;align-items:center;gap:6px}
  .sgauto .akteck svg{width:40px;height:12px;color:var(--sg-text-2)}
`;
const LEVEL = { broken: ["warning", "Broken"], check: ["ask", "Worth checking"], info: ["info", "Good to know"] };
const SURE = { certain: "This is certain.", likely: "This is likely.", possible: "This is possible, but not certain." };
const KIND = { automation: ["lightning", "Automation"], script: ["tasks", "Script"], scene: ["lampItem", "A scene"], helper: ["slider", "Helper"], device: ["more", "Device"], entity: ["more", "Thing"], unknown: ["ask", "Unknown"] };
/** Dash, width and word of each kind of arrow: told apart without colour. */
const LINE = { starts: ["", 2, "starts"], reads: ["6 5", 2, "is read"], controls: ["", 4, "controls"], uses: ["2 5", 2, "is mentioned"] };
const VERB = [[/turn_on$|turned_on$/, "Turns on {a}"], [/turn_off$|turned_off$/, "Turns off {a}"], [/toggle/, "Switches {a} on or off"], [/open/, "Opens {a}"], [/close/, "Closes {a}"], [/unlock$/, "Unlocks {a}"], [/lock$/, "Locks {a}"]];
const FEW = 5, CARDS = 12, DRAWN = 8, SIDE = 4;
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);

/** How long, from "00:05:00", 300 or { minutes: 5 }; null when it is worked out while the automation runs. */
export function lasting(v) {
  let s = null; const m = typeof v === "string" && /^-?(\d+):(\d\d)(?::(\d\d))?$/.exec(v.trim());
  if (m) s = m[1] * 3600 + m[2] * 60 + +(m[3] || 0); else if (v !== "" && v != null && typeof v !== "object" && Number.isFinite(+v)) s = Math.abs(+v);
  else if (v && typeof v === "object") { s = 0; for (const [k, n] of [["days", 86400], ["hours", 3600], ["minutes", 60], ["seconds", 1]]) if (v[k] != null) s += Number(v[k]) * n; }
  if (!Number.isFinite(s) || s === null || !s) return null;
  return [[86400, "d"], [3600, "h"], [60, "min"], [1, "s"]].reduce(([out, r], [n, u]) => (r >= n ? [[...out, `${Math.floor(r / n)} ${u}`], r % n] : [out, r]), [[], s])[0].join(" ");
}

/** The words: everything the view says about a graph, without a page. */
export class Words {
  constructor(h, home, graph) { this.h = h; this.home = home; this.graph = graph; }
  T(s, v) { return tr(this.h, s, v); }
  name(id) {
    if (id === "sun.sun") return this.T("The sun");
    if (String(id).startsWith("unknown:")) return this.T("something unknown (worked out while it runs)");
    const n = this.graph.byId.get(id); return n && n.name && n.name !== id ? n.name : (this.home.states || {})[id] ? nameOn(this.home, id) : (n && n.name) || id;
  }
  names(ids, n = 3) { return listCard(this.h, [...new Set(ids)].map((id) => this.name(id)), n); }
  place(what, id) { const key = { area: "area_id", floor: "floor_id", label: "label_id", device: "id" }[what], l = this.home[{ area: "areas", floor: "floors", label: "labels", device: "devices" }[what]], x = Object.values(l || {}).find((o) => o && (o[key] === id)); return (x && (x.name_by_user || x.name)) || id; }
  state(id, v) { const s = (this.home.states || {})[id]; return s && typeof v === "string" ? String(stateWord(this.h, { ...s, entity_id: id, state: v })).toLowerCase() : String(v); }
  when(t) { const d = new Date(t), now = this.home.now || Date.now(), z = zoneOf(this.h), year = (x) => dateHere(x, z).getFullYear(); return sameDay(d, now, z) ? hhmm(this.h, d) : `${dateText(this.h, d, { day: "numeric", month: "short", ...(year(d) === year(now) ? {} : { year: "numeric" }) })} ${hhmm(this.h, d)}`; }
  /** One way an automation starts. */
  start(s) {
    const T = (x, v) => this.T(x, v), a = s.on.length ? this.names(s.on) : "", id = s.on[0], val = (l) => itemList(this.h, list(l).map((x) => this.state(id, x)));
    const off = s.offset && lasting(s.offset), wait = s.for && lasting(s.for); let out;
    if (s.type === "state") out = s.to != null ? T("{a} becomes {b}", { a, b: val(s.to) }) : s.from != null ? T("{a} is no longer {b}", { a, b: val(s.from) }) : T("{a} changes", { a });
    else if (s.type === "numeric_state") { const n = (v) => (typeof v === "string" && /^[a-z_]+\.\w+$/.test(v) ? this.name(v) : String(v)); out = s.above != null && s.below != null ? T("{a} comes between {n} and {m}", { a, n: n(s.above), m: n(s.below) }) : s.above != null ? T("{a} goes above {n}", { a, n: n(s.above) }) : T("{a} goes below {n}", { a, n: n(s.below) }); }
    else if (s.type === "time") out = T("the clock is {t}", { t: itemList(this.h, list(s.at).map((x) => { const v = x && typeof x === "object" ? x.entity_id : x; return /^\d+:\d\d/.test(v) ? String(v).replace(/^(\d+:\d\d):00$/, "$1") : /^[a-z_]+\.\w+$/.test(v) ? this.name(v) : String(v); })) });
    else if (s.type === "time_pattern") out = T("at regular times");
    else if (s.type === "sun") out = T(s.event === "sunrise" ? "the sun rises" : "the sun sets") + (off ? ` (${/^-/.test(String(s.offset)) ? T("{t} before", { t: off }) : T("{t} after", { t: off })})` : "");
    else if (s.type === "homeassistant") out = T(s.event === "shutdown" ? "Home Assistant shuts down" : "Home Assistant starts");
    else if (s.type === "mqtt") out = T("a message comes to {a}", { a: String(s.topic || "?") });
    else if (s.type === "event") out = T("the event {a} happens", { a: list(s.eventType).join(", ") || "?" });
    else if (s.type === "template") out = a ? T("a calculation with {a} becomes true", { a }) : T("a calculation becomes true");
    else if (s.type === "zone") out = T(s.event === "leave" ? "{a} leaves" : "{a} arrives", { a: this.names(s.on.filter((x) => !x.startsWith("zone."))) }) + (s.on.some((x) => x.startsWith("zone.")) ? ` (${this.names(s.on.filter((x) => x.startsWith("zone.")))})` : "");
    else { const word = String(s.type === "device" && s.does ? s.does : s.type).replace(/[._]/g, " "); out = a ? `${a}: ${word}` : T("another kind of start: {a}", { a: word }); }
    if (wait) out = T("{a}, for {t}", { a: out, t: wait });
    return s.enabled ? out : `${out} ${T("(this step is turned off)")}`;
  }
  /** One thing it does. */
  does(d) {
    const a = this.names(d.ids, 5), how = String(d.how || ""), hit = VERB.find(([re]) => re.test(how)), all = d.ids.every((id) => /^(script|scene)\./.test(id));
    const out = all && !/turn_off|toggle|create/.test(how) ? this.T("Runs {a}", { a }) : hit ? this.T(hit[1], { a }) : this.T("Controls {a}", { a }) + (how ? ` (${how.replace(/[._]/g, " ")})` : "");
    return d.enabled ? out : `${out} ${this.T("(this step is turned off)")}`;
  }
  /** Who changed it last, in one or two sentences. */
  last(id) {
    const c = lastChange(this.home, this.graph, id); if (!c) return "";
    const a = this.name(id), T = (s, v) => this.T(s, v), now = T("{a} became {b} at {t}.", { a, b: this.state(id, c.state), t: this.when(c.at) });
    if (c.by) return `${now} ${T(c.sure === "certain" ? "{a} did it. Home Assistant has noted that, so it is certain." : "{a} ran at the same time, so it was possibly that one.", { a: this.name(c.by) })}`;
    if (c.user) { const p = Object.entries(this.home.states).find(([k, s]) => k.startsWith("person.") && (s.attributes || {}).user_id === c.user); return `${now} ${p ? T("{a} did it in Home Assistant.", { a: this.name(p[0]) }) : T("Somebody who was logged in to Home Assistant did it.")}`; }
    return `${now} ${T("No automation can be tied to it. It may have been a button, another app or the thing itself.")}`;
  }
  /** What happened to it, as the first half of a sentence. */
  became(id, c) {
    const d = id.slice(0, id.indexOf(".")), t = this.when(c.at), W = d === "lock" ? { locked: "Locked at {t}", unlocked: "Unlocked at {t}" } : d === "cover" ? { open: "Opened at {t}", closed: "Closed at {t}" } : d === "light" ? { on: "Turned on at {t}", off: "Turned off at {t}" } : ["switch", "fan", "input_boolean"].includes(d) ? { on: "Switched on at {t}", off: "Switched off at {t}" } : {};
    return W[c.state] ? this.T(W[c.state], { t }) : this.T("Changed to {b} at {t}", { b: this.state(id, c.state), t });
  }
  /** Why it is as it is, in one sentence, from lastChange. me: the one who asks. Never more than is known. */
  reason(id, c, me) {
    const T = (s, v) => this.T(s, v); if (!c || c.state === "unavailable" || c.state === "unknown") return T("It does not respond right now, so it is not possible to know why.");
    if (c.least) return T("It has been like this since {t} or earlier. What did it is not known.", { t: this.when(c.at) });
    const a = this.became(id, c), kind = c.by && (this.graph.byId.get(c.by) || {}).kind;
    if (c.by && c.others) return T("{a}. More than one automation ran then, so it is not known which one did it: {b}.", { a, b: this.names([c.by, ...c.others]) });
    if (c.by && c.sure === "certain") return T(kind === "script" ? "{a} by the script {b}." : kind === "scene" ? "{a} by the scene {b}." : "{a} by the automation {b}.", { a, b: this.name(c.by) });
    if (c.by) return T(kind === "script" ? "{a}, probably by the script {b}, which ran at the same time." : kind === "scene" ? "{a}, probably by the scene {b}, which ran at the same time." : "{a}, probably by the automation {b}, which ran at the same time.", { a, b: this.name(c.by) });
    if (c.user && c.user === me) return T("{a} by you.", { a });
    if (c.user) { const p = Object.entries(this.home.states).find(([k, s]) => k.startsWith("person.") && (s.attributes || {}).user_id === c.user); return p ? T("{a} by {b}.", { a, b: this.name(p[0]) }) : T("{a} by somebody who was logged in to Home Assistant.", { a }); }
    if (/^(binary_)?sensor\./.test(id)) return T("{a}. It is a sensor: it tells what it notices, and nothing controls it.", { a });
    return T("{a}. What did it is not known: it may have been a button, another app or the thing itself.", { a });
  }
  fact(f) {
    const T = (s, v) => this.T(s, v), a = this.name(f.node), all = this.names(f.nodes);
    if (f.type === "missing") {
      const id = f.what === "entity" || f.what === "action" ? f.id : this.place(f.what, f.id);
      if (f.what === "action") return T("The action {id} does not exist, but {a} uses it.", { id, a: all });
      if (f.what === "entity") return T(f.why === "disabled" ? "{id} is disabled in Home Assistant, but {a} uses it." : f.why === "not-loaded" ? "{id} has not come back since Home Assistant started, but {a} uses it." : "{id} does not exist, but {a} uses it.", { id, a: all });
      return T({ device: "{a} uses a device that is gone ({id}).", area: "{a} uses an area that is gone ({id}).", floor: "{a} uses a floor that is gone ({id}).", label: "{a} uses a label that is gone ({id})." }[f.what], { id, a: all });
    }
    if (f.type === "invalid") return T({ refused: "Home Assistant could not start {a}. Something in its settings is wrong.", blueprint: "Home Assistant could not start {a}. Something is wrong in its blueprint or in what was filled in.", "both-words": "{a} mixes old and new words, and then Home Assistant refuses it.", "not-loaded": "{a} is not loaded in Home Assistant." }[f.why], { a });
    if (f.type === "conflict") return T("{a} give opposite orders to {b} at the same moment.", { a: itemList(this.h, f.nodes.map((n) => this.name(n))), b: this.names(f.things.map((x) => x.id)) });
    if (f.type === "never") return f.days ? T("{a} has never run. It was made {n} days ago.", { a, n: f.days }) : T("{a} has never run.", { a });
    if (f.type === "empty") return T("{a} asks for something that nothing in {b} can do.", { a, b: this.place(f.what, f.id) });
    if (f.type === "off") return f.why === "switched" ? T("{a} is turned off now. {b} turns it on and off.", { a, b: this.names(f.by) }) : T(f.why === "disabled" ? "{a} is disabled in Home Assistant." : "{a} is turned off.", { a });
    return T("Nothing seems to use {a}. Check that yourself before you remove it.", { a });
  }
}

/** The page in Home Assistant where it is looked at or changed. One without an id of its own (written in a file) can only be shown. */
export function pageOf(n) {
  if (!n) return null;
  if (n.kind === "automation" || n.kind === "script") return n.editId ? `/config/${n.kind}/edit/${encodeURIComponent(n.editId)}` : `/config/${n.kind}/show/${encodeURIComponent(n.id)}`;
  if (n.kind === "scene") return n.editId ? `/config/scene/edit/${encodeURIComponent(n.editId)}` : "/config/scene/dashboard";
  return n.kind === "helper" ? "/config/helpers" : null;
}

let nr = 0;
/** To the top of the panel, below its title: that stays put, and hides what is scrolled under it (three lines with large text). */
export function bringUp(el, block = "start") {
  const sheet = el.closest && el.closest(".sgark"), title = sheet && sheet.querySelector(".sgark-huv");
  // On a phone the whole page scrolls and the title is stuck below the picture of the house, so where it is stuck counts too.
  if (title) el.style.scrollMarginTop = `${Math.ceil(title.getBoundingClientRect().height + (parseFloat(getComputedStyle(title).top) || 0)) + 4}px`;
  el.scrollIntoView({ block });
}

export class AutomationView {
  /** at: { id } or { area } to begin with; then a reading that was just made is used. */
  constructor(card, at = null) {
    this.k = card; this.nr = ++nr; this.trail = at ? [at] : []; this.given = !!at; this.all = new Set(); this.search = ""; this.phase = "idle"; this.run = 0;
    const el = (this.el = document.createElement("div")); el.className = "sgauto";
    el.append(styleEl(CSS), (this.say = document.createElement("p")), (this.body = document.createElement("div")));
    this.say.className = "akm"; this.say.setAttribute("role", "status"); this.body.className = "akdel"; this.body.style.gap = "18px";
    el.addEventListener("click", (e) => this.click(e)); el.addEventListener("input", (e) => { if (e.target.matches("input")) { this.search = e.target.value; this.hits(); } });
    el.addEventListener("change", (e) => { if (e.target.matches("select") && e.target.value) this.choose({ area: e.target.value }); });
    el.addEventListener("toggle", (e) => { if (e.target.matches && e.target.matches(".akvisa")) this.picture(e.target); }, true);
    el.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (this.phase === "reading") { e.preventDefault(); e.stopPropagation(); this.stop(true); } else if (e.target.matches("input") && this.search) { e.preventDefault(); e.stopPropagation(); this.search = e.target.value = ""; this.hits(); } else if (this.at) { e.preventDefault(); e.stopPropagation(); this.back(); }
    });
    if (window.ResizeObserver) { this.ro = new ResizeObserver(() => this.lines()); }
  }
  get h() { return this.k._hassLive || this.k._hass; }
  get at() { return this.trail[this.trail.length - 1] || null; }
  T(s, v) { return tr(this.h, s, v); }
  E(s, v) { return esc(this.T(s, v)); }

  /** Puts the view in place. It reads the first time only: the menu is drawn anew without asking Home Assistant again. */
  mount(goal) { goal.appendChild(this.el); if (this.phase !== "idle") return; const r = this.given && keptReading(this.h); if (r) { this.use(r.home, r.graph); this.draw(); } else this.read(); }
  use(home, graph) { this.home = home; this.graph = graph; this.facts = findProblems(graph); this.w = new Words(this.h, home, graph); this.phase = "ready"; }
  stop(said) { this.run++; if (this.phase !== "reading") return; this.phase = "stopped"; if (said) { this.tell(this.T("Stopped. Nothing was read.")); this.draw(); this.focus('[data-a="read"]'); } }
  tell(s) { this.say.textContent = s; }
  focus(sel) { const e = this.el.querySelector(sel); if (e) e.focus({ preventScroll: sel === "h3" }); }

  async read() {
    const run = ++this.run, alive = () => run === this.run && this.el.isConnected, was = this.el.contains(this.el.getRootNode().activeElement);
    this.phase = "reading"; this.tell(this.T("Reading the automations …")); this.draw();
    if (was) this.focus('[data-a="stop"]');
    let home;
    try {
      home = await readHome(this.h, { alive, progress: (a, b) => { const p = alive() && this.body.querySelector("progress"); if (p) { p.max = b; p.value = a; } } });
      if (!alive()) { if (run === this.run) this.phase = "idle"; return; }   // the view was left: read anew when it opens again
      if (home.why) { this.phase = home.why; this.tell(""); this.draw(); return; }
      this.use(home, buildGraph(home)); keepReading(this.h, home, this.graph);
    } catch (e) { console.error("sg-hus-3d: automation-view.js", e); if (run !== this.run) return; this.phase = "closed"; this.tell(""); this.draw(); return; }
    this.tell(""); const held = this.el.contains(this.el.getRootNode().activeElement); this.draw(); if (held) this.focus("h3");
  }

  /* ---------- the page ---------- */
  button(a, text, ic, more = "") { return `<button type="button" class="akkn" data-a="${a}"${more}>${ic ? icon(ic) : ""}<span>${esc(text)}</span></button>`; }
  link(id) { const n = this.graph.byId.get(id), to = pageOf(n); return to ? `<a class="aklank" href="${esc(to)}"><span>${this.E("Open {a} in Home Assistant", { a: this.w.name(id) })}</span>${icon("share")}</a>` : ""; }
  rows(l, title) {   // the same rows as the menus (tool-list.js): names of the home are never translated, which drawList would do
    return `<div class="sgpl-lista"><section>${title ? `<h3>${esc(title)}</h3>` : ""}<ul>${l.map((r) => `<li><button type="button" data-a="pick" data-id="${esc(r.id)}">${icon(r.ik || "more")}<span class="sgpl-t"><span class="sgpl-n">${esc(r.name)}</span>${r.m ? `<span class="sgpl-m">${esc(r.m)}</span>` : ""}</span>${icon("pil-h", { cls: "sgpl-pil" })}</button></li>`).join("")}</ul></section></div>`;
  }
  draw() {
    const T = (s, v) => this.E(s, v), b = this.body; if (this.ro) this.ro.disconnect();
    if (this.phase === "reading") b.innerHTML = `<progress aria-label="${T("Reading the automations …")}"></progress><div>${this.button("stop", this.T("Stop"), "x")}</div>`;
    else if (this.phase === "admin") b.innerHTML = `<p>${T("Only an administrator can read the automations.")}</p>`;
    else if (this.phase !== "ready") b.innerHTML = `${this.phase === "closed" ? `<p>${T("Home Assistant does not answer right now.")}</p>` : ""}<div>${this.button("read", this.T("Read again"), "redo")}</div>`;
    else if (!this.graph.coverage.automations && !this.graph.nodes.some((n) => n.kind === "script")) b.innerHTML = `<p>${T("There are no automations in this home yet.")}</p><div>${this.button("read", this.T("Read again"), "redo")}</div>`;
    else b.innerHTML = this.at ? this.answer() : this.front();
    if (this.phase === "ready" && !this.at) this.hits();
  }
  front() {
    const T = (s, v) => this.E(s, v), broken = this.facts.filter((f) => f.level === "broken").length, areas = Object.values(this.home.areas || {}).filter((a) => a && a.name).sort((a, b) => byName(a.name, b.name)), S = this.home.states;
    const lit = Object.keys(S).filter((id) => /^light\./.test(id) && S[id].state === "on" && !(S[id].attributes || {}).entity_id).sort((a, b) => Date.parse(S[b].last_changed) - Date.parse(S[a].last_changed)).slice(0, 3);
    return `<div class="akdel"><h3 tabindex="-1">${T("What do you wonder about?")}</h3>
      <label>${T("A thing, such as a lamp")}<input type="search" autocomplete="off" value="${esc(this.search)}" placeholder="${T("Name")}"></label><p class="akm" data-antal role="status"></p><div data-traffar></div>
      ${areas.length ? `<label>${T("Or a whole room")}<select><option value="">${T("Choose a room")}</option>${areas.map((a) => `<option value="${esc(a.area_id)}">${esc(a.name)}</option>`).join("")}</select></label>` : ""}</div>
      ${this.jumps(broken)}
      ${lit.length ? this.rows(lit.map((id) => ({ id, ik: "lampItem", name: this.w.name(id), m: this.T("Turned on {t}", { t: this.w.when(Date.parse(S[id].last_changed)) }) })), this.T("Latest to turn on")) : ""}
      ${this.findings(this.facts, this.T("What was found"))}${this.gaps()}${this.foot()}`;
  }
  /** Said at the top, told further down. */
  jumps(broken) {
    const c = this.graph.coverage, half = c.unread.length || c.failed.length || c.partial.length;
    return broken || half ? `<div class="akrad">${broken ? this.button("facts", this.T("Broken: {n}. See what", { n: broken }), "warning") : ""}${half ? this.button("lack", this.T("Everything is not here"), "info") : ""}</div>` : "";
  }
  foot() { const c = this.graph.coverage; return `<div class="akrad"><p class="akm">${this.E("Read at {t}. Automations: {n}.", { t: hhmm(this.h, new Date(this.home.readAt || this.home.now)), n: c.automations })} ${this.E("Nothing is changed from here.")}</p>${this.button("read", this.T("Read again"), "redo")}</div>`; }
  hits() {
    const box = this.body.querySelector("[data-traffar]"), say = this.body.querySelector("[data-antal]"); if (!box) return;
    if (!this.search.trim()) { box.innerHTML = ""; say.textContent = ""; return; }
    const r = findThings(this.home, this.graph, this.search);
    say.textContent = !r.all ? this.T("Nothing has that name.") : r.all > r.list.length ? this.T("The {n} best of {m}. Type more to find the right one.", { n: r.list.length, m: r.all }) : this.T("Found: {n}", { n: r.all });
    box.innerHTML = r.list.length ? this.rows(r.list.map((x) => { const n = this.graph.byId.get(x.id), [ik, word] = KIND[(n && n.kind) || "entity"]; return { id: x.id, ik, name: this.w.name(x.id), m: [this.T(word), x.area].filter(Boolean).join(" · ") }; })) : "";
  }
  /** What is not on the map: without this half a map looks whole. */
  gaps() {
    const c = this.graph.coverage, T = (s, v) => this.E(s, v), out = [], WHAT = { entity: "things", device: "devices", area: "areas", floor: "floors", label: "labels" };
    if (c.unread.length) out.push(T("Could not be read, and is missing here: {a}.", { a: this.w.names(c.unread, 5) }));
    if (c.failed.length) out.push(T("Only partly understood: {a}.", { a: this.w.names(c.failed, 5) }));
    if (c.partial.length) out.push(T("Home Assistant did not hand out its list of {a}.", { a: itemList(this.h, c.partial.map((x) => this.T(WHAT[x] || x))) }));
    if (c.unknown) out.push(T("Worked out only while an automation runs, and called unknown here: {n}.", { n: c.unknown }));
    if (!out.length) return "";
    const links = [...c.unread, ...c.failed], half = links.length || c.partial.length;
    return `<div class="akdel akruta${half ? " akhalv" : ""}" data-luckor><h3 tabindex="-1">${T(half ? "Everything is not here" : "Unknown targets")}</h3>${out.map((x) => `<p>${x}</p>`).join("")}${links.length ? `<div class="akrad">${this.some("gaps", links).map((id) => this.link(id)).join("")}</div>${this.more("gaps", links)}` : ""}</div>`;
  }
  some(key, l, n = FEW) { return this.all.has(key) ? l : l.slice(0, n); }
  more(key, l, n = FEW) { return l.length > n && !this.all.has(key) ? `<div>${this.button("more", this.T("Show all {n}", { n: l.length }), "pil-ned", ` data-key="${key}"`)}</div>` : ""; }
  findings(facts, title, few = FEW) {
    if (!facts.length) return title ? `<div class="akdel" data-fynd><h3 tabindex="-1">${esc(title)}</h3><p>${this.E(this.graph.coverage.unread.length || this.graph.coverage.failed.length ? "Nothing looks broken in what could be read." : "Nothing looks broken.")}</p></div>` : "";
    return `<div class="akdel" data-fynd>${title ? `<h3 tabindex="-1">${esc(title)}</h3>` : ""}${Object.keys(LEVEL).map((lv) => {
      const l = facts.filter((f) => f.level === lv); if (!l.length) return "";
      return `<div class="akdel" data-niva="${lv}"><h4 class="akniva">${icon(LEVEL[lv][0])}<span>${this.E(LEVEL[lv][1])} (${l.length})</span></h4><ul class="akfynd" data-nyckel="${lv}">${this.some(lv, l, few).map((f) => { const own = f.nodes.filter((id) => pageOf(this.graph.byId.get(id))); return `<li><p>${esc(this.w.fact(f))}</p><p class="akm">${this.E(SURE[f.sure])}</p><div class="akrad">${own.slice(0, 3).map((id) => this.link(id)).join("")}</div>${own.length > 3 ? `<details><summary><span>${this.E("{n} more", { n: own.length - 3 })}</span>${icon("pil-ned")}</summary><div class="akrad">${own.slice(3).map((id) => this.link(id)).join("")}</div></details>` : ""}</li>`; }).join("")}</ul>${this.more(lv, l, few)}</div>`;
    }).join("")}</div>`;
  }

  /* ---------- the answer ---------- */
  answer() {
    const at = this.at, id = at.id, G = this.graph, W = this.w, T = (s, v) => this.E(s, v), n = id && G.byId.get(id), title = at.area ? W.place("area", at.area) : W.name(id);
    const r = (this.got = around(G, at.area ? { area: at.area } : { focus: id })), self = n && ["automation", "script", "scene"].includes(n.kind);
    const shown = new Set([...r.controls, ...r.starts, ...r.reads].map((x) => x.id)), mine = this.facts.filter((f) => (at.area ? f.nodes.some((x) => shown.has(x)) : f.nodes.includes(id) || f.id === id || (f.things || []).some((t) => t.id === id)));
    const part = (key, head, l) => (l.length ? `<div class="akdel"><h4>${esc(head)}</h4><ul class="akkort" data-nyckel="${key}">${this.some(key, l, CARDS).map((x, i) => this.card(x, key === "controls" && !i && !self)).join("")}</ul>${this.more(key, l, CARDS)}</div>` : "");
    const none = !self && !shown.size && !r.hubs.length, blind = G.coverage.unread.length || G.coverage.failed.length;
    return `<div>${this.button("back", this.T("Back"), "pil-v")}</div><div class="akdel"><h3 tabindex="-1">${esc(title)}</h3>
      ${id && !self && W.last(id) ? `<p class="akruta">${esc(W.last(id))}</p>` : ""}
      ${none ? `<p>${T(blind ? "No automation that could be read touches {a}." : "No automation touches {a}.", { a: title })}</p>` : ""}${this.jumps(0)}</div>
      ${mine.length ? this.findings(mine, "", 1) : ""}
      ${self ? `<ul class="akkort">${this.card({ id, via: [] }, true)}</ul>` : ""}
      ${part("controls", at.area ? this.T("Controls something in the room") : self ? this.T("Runs it, or turns it on and off") : this.T("Controls it, the latest to run first"), r.controls)}
      ${part("starts", at.area ? this.T("Started by something in the room") : this.T("It starts these"), r.starts)}
      ${part("reads", this.T("These look at it, but are not started by it"), r.reads)}
      ${r.hubs.length ? this.rows(r.hubs.map((x) => ({ id: x.id, ik: KIND[G.byId.get(x.id).kind][0], name: W.name(x.id), m: this.T("Tied to {n} things", { n: x.links }) })), this.T("Also tied to it, but to almost everything else too")) : ""}
      ${none ? "" : `<details class="akvisa"><summary><span>${T("Show as a picture")}</span>${icon("pil-ned")}</summary><div data-bild></div></details>`}
      ${this.gaps()}${this.foot()}`;
  }
  card({ id, via }, open) {
    const n = this.graph.byId.get(id), W = this.w, T = (s, v) => this.E(s, v), x = explain(this.graph, id), li = (l) => `<ul>${l.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`, off = (l) => l.map((r) => W.name(r.id) + (r.enabled ? "" : ` ${this.T("(this step is turned off)")}`));
    const word = this.T(KIND[n.kind][1]), ran = n.kind === "scene" ? "" : n.lastTriggered ? this.T("Last run {t}", { t: W.when(Date.parse(n.lastTriggered)) }) : this.T("Never run"), steps = [];
    if (!n.read && n.kind !== "scene") steps.push(`<li>${T("Its settings could not be read, so what it does is unknown.")}</li>`);
    else {
      if (n.kind === "automation") steps.push(`<li><b>${T("Starts when")}</b>${li(x.starts.length ? x.starts.map((s) => W.start(s)) : [this.T("nothing: it has to be run by hand or by another automation")])}</li>`);
      if (x.reads.length) steps.push(`<li><b>${T("Looks at")}</b>${li(off(x.reads))}</li>`);
      if (x.does.length) steps.push(`<li><b>${T("Then it")}</b>${li(x.does.map((d) => W.does(d)))}</li>`);
      if (x.uses.length) steps.push(`<li><b>${T("Also mentions")}</b>${li(off(x.uses))}</li>`);
    }
    return `<li><details${open ? " open" : ""}><summary>${icon(KIND[n.kind][0])}<span><span>${esc(W.name(id))}</span><span class="akm">${esc([word, n.on === false ? this.T("Turned off") : "", ran, via.length ? this.T("through {a}", { a: W.names(via) }) : ""].filter(Boolean).join(" · "))}</span></span>${icon("pil-ned")}</summary><ol class="aksteg">${steps.join("")}</ol>${this.link(id)}</details></li>`;
  }

  /* ---------- the picture ---------- */
  picture(d) {
    const box = d.querySelector("[data-bild]"); if (!d.open || !box || box.firstChild) return;
    const G = this.graph, at = this.at, T = (s, v) => this.E(s, v), r = this.got, WORKS = ["automation", "script", "scene"];
    const all = [...new Set([at.id, ...[...r.controls, ...r.starts, ...r.reads].flatMap((x) => [x.id, ...x.via])].filter((id) => id && G.byId.has(id) && WORKS.includes(G.byId.get(id).kind)))], mid = all.slice(0, DRAWN), inMid = new Set(mid), left = new Set(), right = new Set(), edges = [];
    let cut = all.length - mid.length;
    for (const id of mid) {
      const near = G.edges.filter((e) => e.enabled && (e.from === id || e.to === id)), about = (e) => { const o = G.byId.get(e.from === id ? e.to : e.from); return o.id === at.id || (at.area && o.area === at.area) ? 0 : 1; };
      const pick = (l, set) => { const s = l.sort((a, b) => about(a) - about(b)); let k = 0; for (const e of s) { const o = e.from === id ? e.to : e.from; if (set.has(o)) edges.push(e); else if (k < SIDE) { k++; set.add(o); edges.push(e); } else cut++; } };
      edges.push(...near.filter((e) => inMid.has(e.from) && inMid.has(e.to) && e.from === id)); const out = near.filter((e) => !inMid.has(e.from) || !inMid.has(e.to));
      pick(out.filter((e) => e.to === id && e.kind !== "controls"), left); pick(out.filter((e) => e.from === id), right);
    }
    const node = (id, side) => { const n = G.byId.get(id), txt = `${esc(n.kind === "unknown" ? this.T("Not known") : this.w.name(id))}<small>${T(n.exists === false ? "Does not exist" : KIND[n.kind][1])}</small>`; return n.kind === "unknown" ? `<div class="aknod" data-nod="${side}|${esc(id)}">${txt}</div>` : `<button type="button" class="aknod" data-a="pick" data-id="${esc(id)}" data-nod="${side}|${esc(id)}"${id === at.id ? ' data-vald aria-current="true"' : ""}>${txt}</button>`; };
    const col = (l, side) => `<div>${[...l].map((id) => node(id, side)).join("")}</div>`, kinds = Object.keys(LINE).filter((k) => edges.some((e) => e.kind === k));
    box.innerHTML = `<div class="akdel"><p class="akm">${T("The same as the list above, from left to right. Choose a box to go there.")}${cut > 0 ? ` ${T("{n} links are only in the list.", { n: cut })}` : ""}</p>
      <ul class="akteck">${kinds.map((k) => `<li><svg viewBox="0 0 40 12" aria-hidden="true">${this.path("M1 6H33", k)}${this.tip(39, 6, k)}</svg><span>${T(LINE[k][2])}</span></li>`).join("")}</ul>
      <div class="akrull" role="group" tabindex="0" aria-label="${T("Picture")}"><div class="akbild"><svg aria-hidden="true"></svg>${col(left, "l")}${col(mid, "m")}${col(right, "r")}</div></div></div>`;
    this.arrows = edges; this.sides = { left, right, inMid }; if (this.ro) this.ro.observe(box.querySelector(".akbild")); this.lines();
  }
  path(d, kind) { const [dash, w] = LINE[kind]; return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`; }
  tip(x, y, kind, back) { const s = kind === "controls" ? 6 : 4.5, d = back ? 1 : -1; return `<path d="M${x} ${y}l${d * s * 1.5} ${-s}v${2 * s}z" fill="${kind === "reads" || kind === "uses" ? "none" : "currentColor"}" stroke="currentColor"/>`; }
  lines() {
    const b = this.body.querySelector(".akbild"); if (!b || !this.arrows) return;
    const R = b.getBoundingClientRect(), k = b.offsetWidth ? R.width / b.offsetWidth : 1, spot = new Map([...b.querySelectorAll("[data-nod]")].map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.nod, { l: (r.left - R.left) / k, r: (r.right - R.left) / k, y: (r.top + r.height / 2 - R.top) / k }]; }));
    b.firstElementChild.innerHTML = this.arrows.map((e) => {
      const { inMid } = this.sides, from = spot.get(`${inMid.has(e.from) ? "m" : "l"}|${e.from}`), to = spot.get(`${inMid.has(e.to) ? "m" : "r"}|${e.to}`); if (!from || !to) return "";
      if (from.l === to.l) { const x = from.r + 14; return this.path(`M${from.r} ${from.y}C${x} ${from.y} ${x} ${to.y} ${to.r + 7} ${to.y}`, e.kind) + this.tip(to.r + 1, to.y, e.kind, true); }   // from one automation to another
      const x = (from.r + to.l) / 2; return this.path(`M${from.r} ${from.y}C${x} ${from.y} ${x} ${to.y} ${to.l - 7} ${to.y}`, e.kind) + this.tip(to.l - 1, to.y, e.kind);
    }).join("");
  }

  /* ---------- what is pressed ---------- */
  choose(at) { this.trail.push(at); this.turn(); }
  back() { this.trail.pop(); this.turn(); }
  turn() { this.all.clear(); this.arrows = null; this.draw(); this.focus("h3"); this.el.scrollIntoView({ block: "nearest" }); const h = this.body.querySelector("h3"); if (h) h.scrollIntoView({ block: "center" }); }
  click(e) {
    const a = e.target.closest("a[href]");
    if (a) { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); history.pushState(null, "", a.getAttribute("href")); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); return; }
    const b = e.target.closest("[data-a]"); if (!b) return; const to = b.dataset.a;
    if (to === "read") this.read(); else if (to === "stop") this.stop(true); else if (to === "back") this.back(); else if (to === "pick") { if (!this.at || this.at.id !== b.dataset.id) this.choose({ id: b.dataset.id }); }
    else if (to === "facts" || to === "lack") { const f = this.body.querySelector(to === "lack" ? "[data-luckor] h3" : "[data-fynd] h3"); if (f) { bringUp(f); f.focus({ preventScroll: true }); } }
    else if (to === "more") {
      const key = b.dataset.key, n = key === "gaps" ? 0 : this.body.querySelectorAll(`[data-nyckel="${key}"]>li`).length; this.all.add(key); this.draw();
      const li = this.body.querySelectorAll(`[data-nyckel="${key}"]>li`)[n], next = li ? li.querySelector("summary,a,button") : this.body.querySelector(".akhalv a"); if (next) next.focus();
    }
  }
}
