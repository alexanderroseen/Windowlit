// The More view: everything that has no tab of its own, in four groups. A row has an icon, a name, how it is right now, and leads on.
// The rows come from the dashboard's setting. Without it they are worked out from what the home has, and a row with nothing behind it is not shown.
//   groups: [{ title, rows: [{ name, icon, path, entity, state }] }]
//     path     a view in this dashboard ("plants" or "/my-dashboard/plants") or a tab ("#lighting"). Without it a press shows the entities.
//     entity   one entity or a list; how it is read follows from what it is
//     state    how to read it instead (a key in KINDS). Without entity the home's own are used, as in a home without the setting.
//   groupsOf(h, c, x)   the groups with their entities, seldom worked out anew      stateOf(h, row, now)   what a row says right now
import { watched, starting, quietOf, isLock, lockState, isAlarm, alarming, bins, player, number, temperature, clock, daysUntil, dead, entries, nameOf } from "./dashboard-state.js";
import { outdoorLamps } from "./dashboard-lamps.js";
import { menuWord, TABS } from "./dashboard-card.js";
import { OPENING, dom } from "./home-status.js";
import { isOn } from "./quick-lamp-sheet.js";
import { morph } from "./quick-morph.js";
import { ICONS, icon } from "./icons.js";
import { esc } from "./text.js";
import { t, loc } from "./lang.js";

const PLAN_MS = 6e4, GOOD_AIR = 15;   // fine particles, µg/m³: the World Health Organization's limit for a day

export const CSS = `
  .mer{box-sizing:border-box;padding:12px 24px}.mer .all{display:flex;flex-direction:column;gap:12px}.mer .top{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 16px}.mer h1{margin:0;font-size:1.75rem;font-weight:600;line-height:1.15}.mer .top p{margin:0;color:var(--d-dim)}
  .mer .groups{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 20px;align-items:start}.mer h2{margin:0 0 6px 4px;font-size:1rem;font-weight:600;line-height:1.3;color:var(--d-dim)}
  .mer ul{margin:0;padding:0 16px;list-style:none}.mer li+li{border-top:1px solid var(--d-line)}
  .mer .r{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;padding:4px 0;border:0;background:none;color:inherit;font:inherit;text-align:left}.mer .r>.sg-i{color:var(--d-dim)}.mer .r>.sg-i.lit{color:var(--d-lit)}.mer .r>.sg-i.go{width:18px;height:18px}
  .mer .r .n{flex:1 1 auto;min-width:0;font-weight:500;overflow-wrap:anywhere}.mer .r .v{flex:0 1 auto;max-width:62%;min-width:0;font-size:.9375rem;color:var(--d-dim);text-align:right;overflow-wrap:anywhere}.mer .r .v.alert{color:var(--d-alert)}
  .lost .mer .r{cursor:default}.lost .mer .r>.sg-i{opacity:.6}
  .mer dialog{box-sizing:border-box;width:min(560px,calc(100vw - 32px));max-height:min(640px,calc(100vh - 48px));padding:16px 0;border:0;border-radius:20px;background:var(--d-card);color:var(--d-text);font:inherit;overflow:auto;overscroll-behavior:contain}.mer dialog::backdrop{background:rgba(0,0,0,.6)}
  .mer dialog .h{display:flex;align-items:center;gap:12px;padding:0 16px;margin-bottom:4px}.mer dialog h2{flex:1;margin:0;font-size:1.375rem;color:inherit}
  .narrow .mer{padding:16px}.narrow .mer .groups{grid-template-columns:minmax(0,1fr);gap:18px}.narrow .mer .r{min-height:52px}
`;

// Two drawings the shared icons do not have.
const OWN = { music: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0M19 16a2.5 2.5 0 1 1-5 0a2.5 2.5 0 1 1 5 0", tree: "M12 21v-6M6 15h12L12 3z" };
const drawn = (n) => typeof n === "string" && (Object.hasOwn(OWN, n) || Object.hasOwn(ICONS, n));
const pic = (n, cls = "") => (Object.hasOwn(OWN, n) ? icon("x", { cls }).replace(/(<svg[^>]*>).*(<\/svg>)/, `$1<path d="${OWN[n]}"/>$2`) : icon(n, { cls }));

const st = (h, e) => (h.states[e] ? String(h.states[e].state) : "unavailable"), cls = (h, e) => ((h.states[e] || {}).attributes || {}).device_class;
const words = (h, e) => { const s = h.states[e]; try { return (h.formatEntityState && h.formatEntityState(s)) || s.state; } catch (err) { return s.state; } };
const silent = (h) => ({ value: t(h, "Not responding"), dead: true });
const ids = (l) => l.map((x) => x.entity);

/** One entity in words: the number, the temperature, the time, or Home Assistant's own word for the state. */
export function plain(h, x, now = Date.now()) {
  const e = x.entity, d = dom(e), v = Number(st(h, e)); if (dead(h, e)) return t(h, "Not responding");
  if (/^(climate|water_heater|weather)$/.test(d) || cls(h, e) === "temperature") { const T = temperature(h, x); return T === "–" ? words(h, e) : T; }
  if (d === "event" || cls(h, e) === "timestamp") { const at = Date.parse(st(h, e)); return Number.isFinite(at) ? clock(h, at, now) : words(h, e); }
  if (/^(sensor|number|input_number)$/.test(d) && st(h, e) !== "" && Number.isFinite(v)) return number(h, e, Math.abs(v) < 10 ? 1 : 0);
  return words(h, e);
}
/** Nobody answers: that is all there is to say. Some do: what they say, and how many are missing. */
const answered = (h, l, say, count = true) => {
  const live = l.filter((x) => !dead(h, x.entity)), n = l.length - live.length; if (!live.length) return silent(h);
  const r = say(live); return n && count ? { ...r, value: `${r.value}, ${t(h, "{n} not responding", { n })}` } : r;
};
const machine = (order) => (h, l) => answered(h, l, (live) => {
  const at = (x) => { const i = order.indexOf(st(h, x.entity)); return i < 0 ? order.length : i; }, x = [...live].sort((a, b) => at(a) - at(b))[0];
  return { value: words(h, x.entity), alert: st(h, x.entity) === "error" };
});
const CLOSED = new Set(["off", "closed"]), RUNS = new Set(["on", "run", "running", "in_use"]);
const loose = (h, x) => (isAlarm(h, x.entity) ? alarming(h, x.entity) : isLock(h, x.entity) ? lockState(h, x.entity) !== "locked" : !CLOSED.has(st(h, x.entity)));
const notYet = (h) => ({ value: t(h, "Starting …"), dead: true });   // while Home Assistant is starting nothing is promised, and nothing is called silent
const nextBin = (h, l, now) => l.map((x) => { const a = (h.states[x.entity] || {}).attributes || {}, at = a.start_time ? Date.parse(String(a.start_time).replace(" ", "T")) : NaN; return { x, at, name: a.message || nameOf(h, x) }; }).filter((b) => !dead(h, b.x.entity) && Number.isFinite(b.at) && daysUntil(b.at, now) >= 0).sort((a, b) => a.at - b.at)[0];

// find(h, c, x): the entities this home has for it. say(h, entities, now): how it is right now.
export const KINDS = {
  // The alarms belong here also when the setting only names locks and doors: a silent one is not "Locked and closed".
  security: { icon: "read", name: "Security", find: (h, c, x) => { const w = watched(h, c, x.indoor); return [...w.locks, ...w.openings]; }, also: (h) => watched(h, {}).alarms.map((entity) => ({ entity })),
    say(h, l) {
      const live = l.filter((x) => !dead(h, x.entity)), bad = live.filter((x) => loose(h, x)), rings = bad.filter((x) => isAlarm(h, x.entity)), of = (is) => l.filter((x) => is(h, x.entity)).length, locks = of(isLock), alarms = of(isAlarm), doors = l.length - locks - alarms;
      if (!rings.length && starting(h)) return notYet(h);
      const quiet = quietOf(h, l).length; if (!live.length) return { ...silent(h), alert: true };
      const un = bad.filter((x) => isLock(h, x.entity)).length, open = bad.length - un - rings.length;
      const parts = [rings.length && t(h, "Alarm: {a}", { a: rings.map((x) => nameOf(h, x)).join(", ") }), un && t(h, "{n} unlocked", { n: un }), open && t(h, "{n} open", { n: open }), quiet && t(h, "{n} not responding", { n: quiet })].filter(Boolean);
      return parts.length ? { value: parts.join(", "), alert: true } : { value: t(h, locks && doors ? "Locked and closed" : locks ? "Locked" : doors ? "All closed" : "No alarm") };
    }, first: (h, x) => quietOf(h, [x]).length > 0 || loose(h, x) },
  cameras: { icon: "camera", name: "Cameras", domain: "camera", say: (h, l) => answered(h, l, (live) => ({ value: t(h, "{n} live", { n: live.length }) })) },
  cleaning: { icon: "robot", name: "House cleaning", domain: "vacuum", say: machine(["error", "cleaning", "returning", "paused", "idle"]) },
  air: { icon: "wind", name: "Air", find: (h) => own(h, (e) => dom(e) === "sensor" && cls(h, e) === "pm25"),
    say: (h, l) => answered(h, l, (live) => { const x = [...live].sort((a, b) => Number(st(h, b.entity)) - Number(st(h, a.entity)))[0], v = Number(st(h, x.entity)), unit = h.states[x.entity].attributes.unit_of_measurement || "";
      return { value: cls(h, x.entity) === "pm25" && /^[µμ]g\/m³$/.test(unit) && Number.isFinite(v) && v <= GOOD_AIR ? t(h, "The air is good") : plain(h, x) }; }) },
  events: { icon: "clock", name: "Events", find: (h) => own(h, (e) => dom(e) === "event" && cls(h, e) !== "button"),
    say(h, l, now) { if (l.every((x) => st(h, x.entity) === "unavailable")) return silent(h); const at = Math.max(...l.map((x) => Date.parse(dom(x.entity) === "event" || cls(h, x.entity) === "timestamp" ? st(h, x.entity) : dead(h, x.entity) ? "" : h.states[x.entity].last_changed) || 0)); return { value: at ? t(h, "Latest {k}", { k: clock(h, at, now) }) : t(h, "None yet") }; } },
  todo: { icon: "tasks", name: "To do", find: (h, c) => [...entries(c.chores), ...own(h, (e) => dom(e) === "todo" && !/^(shopping_list|bring|ourgroceries)$/.test(((h.entities || {})[e] || {}).platform || ""))],
    say: (h, l) => answered(h, l, (live) => { const n = live.reduce((a, x) => a + (dom(x.entity) === "todo" ? Number(st(h, x.entity)) || 0 : (x.state ? st(h, x.entity) === x.state : st(h, x.entity) === "on") ? 1 : 0), 0); return { value: n ? t(h, "{n} to do", { n }) : t(h, "Nothing right now") }; }) },
  appliances: { icon: "laundry", name: "Appliances", find: (h) => own(h, (e) => dom(e) === "sensor" && cls(h, e) === "enum" && [].concat(h.states[e].attributes.options || []).some((o) => o === "run" || o === "in_use")),
    say: (h, l) => answered(h, l, (live) => { const on = live.filter((x) => RUNS.has(st(h, x.entity))); return { value: on.length > 1 ? t(h, "{n} running", { n: on.length }) : on.length ? t(h, "Running: {a}", { a: nameOf(h, on[0]) }) : t(h, "Nothing running") }; }) },
  music: { icon: "music", name: "Music", find: (h, c) => (entries(c.media).length ? entries(c.media) : own(h, (e) => dom(e) === "media_player" && cls(h, e) !== "tv")),
    say: (h, l) => answered(h, l, () => { const p = player(h, { media: l }); return { value: p && p.playing ? t(h, "Playing: {a}", { a: p.room }) : t(h, "Nothing is playing") }; }, false) },   // a speaker without power says nothing, and plays nothing
  parcels: { icon: "parcel", name: "Parcels", find: (h, c) => entries(c.parcels).slice(0, 1), say: (h, l) => answered(h, l, ([x]) => { const n = Number(st(h, x.entity)); return { value: n > 0 ? t(h, "{n} on the way", { n }) : n === 0 ? t(h, "None on the way") : words(h, x.entity) }; }) },
  bins: { icon: "bin", name: "Bins", find: (h, c) => entries(c.bins),
    say(h, l, now) { if (l.every((x) => dead(h, x.entity))) return silent(h); const b = nextBin(h, l, now); if (!b) return { value: t(h, "None planned") };
      const soon = bins(h, { bins: b.x }, now)[0]; return { value: `${b.name} ${soon ? soon.value.toLowerCase() : new Date(b.at).toLocaleDateString(loc(h), { day: "numeric", month: "short" })}` }; } },
  car: { icon: "car", name: "Car", find: (h, c) => entries(c.car), say: (h, l) => answered(h, l, ([x]) => ({ value: t(h, "{v} left", { v: number(h, x.entity) }) })) },
  outdoor: { icon: "sun", name: "Outdoor lighting", go: "lighting", find: (h, c, x) => [...outdoorLamps(h, [], { chosen: c.outdoor, drawn: x.drawn })].map((entity) => ({ entity })),
    say: (h, l) => { const on = l.some((x) => isOn(h.states[x.entity])); return answered(h, l, () => ({ value: t(h, on ? "Lit" : "Off"), lit: on }), !on); } },
  bath: { icon: "spa", name: "Hot tub", find: (h) => own(h, (e) => dom(e) === "climate" && /^(balboa|gecko|smarttub|bestway)$/.test(((h.entities || {})[e] || {}).platform || "")), say: (h, l, now) => answered(h, l, ([x]) => ({ value: plain(h, x, now) })) },
  plants: { icon: "plantItem", name: "Plants", domain: "plant", say: (h, l) => answered(h, l, (live) => { const n = live.filter((x) => !/^(ok|off)$/.test(st(h, x.entity))).length; return n ? { value: t(h, "{n} to look after", { n }), alert: true } : { value: t(h, "All are fine") }; }) },
  garden: { icon: "tree", name: "Garden", domain: "lawn_mower", say: machine(["error", "mowing", "returning", "paused"]) },
  power: { icon: "lightning", name: "Electricity", find: (h, c) => entries((c.energy || {}).power), say: (h, l) => answered(h, l, ([x]) => ({ value: number(h, x.entity) })) },
  devices: { icon: "wifi", name: "Devices", find: (h, c) => (c.silent ? entries(c.silent) : byDevice(h)),
    say(h, l) {
      if (starting(h)) return notYet(h); const all = l.filter((x) => x.all), one = l.find((x) => !x.all); if (one && dead(h, one.entity)) return silent(h); const n = one ? Number(st(h, one.entity)) || 0 : all.filter((x) => quietDevice(h, x)).length;
      return { value: n ? t(h, "{n} not responding", { n }) : t(h, "All are responding") };
    }, list: (h, l) => l.filter((x) => !x.all || quietDevice(h, x)) },
  lights: { icon: "lightBulb", name: "Lights", say: (h, l) => { const n = l.filter((x) => isOn(h.states[x.entity])).length; return answered(h, l, () => ({ value: n ? t(h, "{n} lit", { n }) : t(h, "All off"), lit: n > 0 }), !n); } },
  plain: { icon: "info", name: "", say: (h, l, now) => (l.every((x) => dead(h, x.entity)) ? silent(h) : { value: l.slice(0, 3).map((x) => plain(h, x, now)).join(", ") }) },
};
const own = (h, is) => Object.keys(h.states).filter((e) => { const r = (h.entities || {})[e] || {}; return is(e) && !r.hidden && !r.entity_category; }).map((entity) => ({ entity }));
// A button that has never been pressed, or a time that has never come, is "unknown" without anything being wrong.
const NEVER = /^(button|input_button|event|scene|notify|tts|stt|conversation|image|update|assist_satellite|ai_task)$/;
const quietDevice = (h, x) => { const l = x.ask ||= x.all.filter((e) => !NEVER.test(dom(e)) && cls(h, e) !== "timestamp"); return l.length ? l.every((e) => dead(h, e)) : x.all.every((e) => st(h, e) === "unavailable"); };
/** A device counts as silent when nothing it has answers. One dead value among living ones is not a silent device. */
function byDevice(h) {
  const by = new Map(); for (const [e, r] of Object.entries(h.entities || {})) if (r.device_id && h.states[e]) { if (!by.has(r.device_id)) by.set(r.device_id, []); by.get(r.device_id).push(e); }
  return [...by].map(([id, all]) => { const d = (h.devices || {})[id] || {}; return { entity: all[0], all, name: d.name_by_user || d.name || "" }; });
}
export function kindFor(h, l) {
  const e = l[0].entity, d = dom(e), all = (f) => l.every((x) => f(x.entity));
  if (all((x) => isLock(h, x) || isAlarm(h, x) || (dom(x) === "binary_sensor" && OPENING.has(cls(h, x))) || (dom(x) === "cover" && /^(garage|door|gate|window)$/.test(cls(h, x) || "")))) return "security";
  if (!all((x) => dom(x) === d)) return "plain";
  if (d === "sensor" && all((x) => cls(h, x) === "pm25")) return "air";
  if (d === "calendar") return h.states[e] && !h.states[e].attributes.start_time ? "plain" : "bins";
  return { light: "lights", camera: "cameras", vacuum: "cleaning", lawn_mower: "garden", media_player: "music", plant: "plants", todo: "todo", event: "events" }[d] || "plain";
}

export const DERIVED = [["In the house", ["security", "cameras", "cleaning", "air", "events"]], ["Everyday", ["todo", "appliances", "music", "parcels", "bins"]], ["Outside", ["car", "outdoor", "bath", "plants", "garden"]], ["Technology", ["power", "devices"]]];
/** x: { indoor: doors inside the house, drawn: lamps in the picture of the plot }. A row leads to a path or a tab, or shows its entities; one that does neither is left out. */
export function groupsOf(h, c = {}, x = {}) {
  const find = (k) => { const K = KINDS[k]; return K.find ? K.find(h, c, x) : K.domain ? own(h, (e) => dom(e) === K.domain) : []; };
  const make = (r) => {
    const list = entries(r.entity), said = typeof r.state === "string" && Object.hasOwn(KINDS, r.state) ? r.state : "", kind = said || (list.length ? kindFor(h, list) : ""), K = KINDS[kind] || {}, ents = list.length ? [...list] : said ? find(said) : [];
    if (said && K.also) { const has = new Set(ents.map((x) => x.entity)); ents.push(...K.also(h).filter((x) => !has.has(x.entity))); }
    const path = typeof r.path === "string" ? r.path.trim() : "", name = r.name || (K.name ? t(h, K.name) : list.length ? nameOf(h, list[0]) : "");
    return name && (path || ents.length) ? { name: String(name), icon: drawn(r.icon) ? r.icon : K.icon || "info", path: path || (K.go && !list.length ? "#" + K.go : ""), kind: ents.length ? kind : "", ents } : null;
  };
  const groups = Array.isArray(c.groups) && c.groups.length ? c.groups.filter((g) => g && typeof g === "object").map((g) => ({ title: String(g.title || ""), rows: (Array.isArray(g.rows) ? g.rows : []).filter((r) => r && typeof r === "object").map(make) }))
    : DERIVED.map(([title, kinds]) => ({ title: t(h, title), rows: [...kinds.map((state) => make({ state })), title === "Technology" && c.view3d ? make({ name: t(h, "The house in 3D"), icon: "layer", path: c.view3d }) : null] }));
  return groups.map((g) => ({ ...g, rows: g.rows.filter(Boolean) })).filter((g) => g.rows.length);
}
/** { value, alert, lit, dead }. Never throws: what cannot be read has not answered. */
export function stateOf(h, r, now = Date.now()) {
  if (!r.kind) return { value: "" };
  try { return KINDS[r.kind].say(h, r.ents, now); } catch (e) { console.error("windowlit dashboard:", r.name, e); return silent(h); }
}
/** Where a row leads: a tab, or a view. A path without a slash is a view in the dashboard we are in. */
export function target(path, here = location.pathname) {
  if (path.startsWith("#")) { const id = path.slice(1); return { tab: TABS.some((x) => x[0] === id) ? id : "home" }; }
  return { url: "/" + (path.startsWith("/") ? path : (here.split("/")[1] || "") + "/" + path).replace(/^\/+/, "") };
}

const line = (key, name, ik, s, extra = "") => `<li><button type="button" class="r" ${key}${extra}>${ik ? pic(ik, s.lit ? "lit" : "") : ""}<span class="n">${esc(name)}</span>${s.value ? ` <span class="v${s.alert ? " alert" : ""}">${esc(s.value)}</span>` : ""}${icon("pil-h", { cls: "go" })}</button></li>`;
const shown = (h, r) => { const K = KINDS[r.kind] || {}, l = K.list ? K.list(h, r.ents) : r.ents; return K.first ? [...l].sort((a, b) => K.first(h, b) - K.first(h, a)) : l; };
export function moreHtml(h, groups, lost = 0, now = Date.now()) {
  const off = lost ? ' aria-disabled="true"' : "";
  return `<div class="top"><h1>${esc(menuWord(h, "More"))}</h1><p role="status">${lost ? esc(t(h, "No contact since {k}", { k: clock(h, lost, now) })) : ""}</p></div>${groups.length ? `<div class="groups">${groups.map((g, i) => `<section>${g.title ? `<h2>${esc(g.title)}</h2>` : ""}<ul class="card">${g.rows.map((r, j) => line(`data-r="${i}.${j}"`, r.name, r.icon, stateOf(h, r, now), (r.path || r.ents.length < 2 ? "" : ' aria-haspopup="dialog"') + off)).join("")}</ul></section>`).join("")}</div>`
    : `<p class="wait">${esc(t(h, "There is nothing to show here yet."))}</p>`}`;
}
export function listHtml(h, r, lost = 0, now = Date.now()) {
  const l = shown(h, r), K = KINDS[r.kind] || {};
  return `<div class="h"><h2 id="mer-list">${esc(r.name)}</h2><button type="button" class="round fill" data-close aria-label="${esc(t(h, "Close"))}">${icon("x")}</button></div><ul>${l.map((x) => line(`data-e="${esc(x.entity)}"`, nameOf(h, x), "", { value: x.all ? t(h, "Not responding") : plain(h, x, now), alert: !!(K.first && K.first(h, x)) }, lost ? ' aria-disabled="true"' : "")).join("")}</ul>${l.length ? "" : `<p class="wait">${esc(t(h, "All are responding"))}</p>`}`;
}

// Where the list was when a row led away, so that Back returns to the same row. It outlives the card: Home Assistant may build a new one.
let left = null;
export class MoreView {
  constructor(card) {
    this.card = card; this.el = document.createElement("div"); this.el.className = "mer-v"; this.el.innerHTML = '<div class="mer"><div class="all"></div><dialog aria-labelledby="mer-list"></dialog></div>';
    this.box = this.el.querySelector(".all"); this.dialog = this.el.querySelector("dialog"); this.at = -Infinity; this.x = {};
    this.el.addEventListener("click", (ev) => this.click(ev)); this.dialog.addEventListener("close", () => { this.open = null; });
  }
  show() { this.back = !!left && left.from === location.pathname; if (this.html) this.restore(); }   // a card put back on the page is not drawn again until something changes
  hide() { if (this.dialog.open) this.dialog.close(); if (left && left.from === location.pathname) left = null; }
  plan(h, now) {
    const n = Object.keys(h.states).length, drawnNow = this.card.drawn, indoor = this.card.indoor;
    if (n !== this.n || h.entities !== this.reg || h.devices !== this.dev || drawnNow !== this.x.drawn || indoor !== this.x.indoor || now - this.at > PLAN_MS || now < this.at) { Object.assign(this, { n, reg: h.entities, dev: h.devices, at: now }); Object.assign(this.x, { drawn: drawnNow, indoor }); this.groups = groupsOf(h, this.card.config, this.x); this.watch(h); }
    return this.groups;
  }
  // What the rows read. Of a device only whether it answers is shown, and that is all that is asked about it.
  watch(h) { this.seen = new Set(); this.whole = []; for (const g of this.groups) for (const r of g.rows) for (const x of r.ents) if (x.all) this.whole.push(x); else this.seen.add(x.entity); this.look(h); }
  /** Reads them anew, and says whether any had changed. */
  look(h) {
    let changed = false; const old = this.read || {}, next = {}, one = (e) => { next[e] = h.states[e]; if (old[e] !== next[e]) changed = true; };
    for (const e of this.seen) { one(e); const l = next[e] && next[e].attributes.entity_id; if (Array.isArray(l)) l.forEach(one); }
    let quiet = 0; for (const x of this.whole) if (quietDevice(h, x)) quiet++; if (quiet !== this.quiet) changed = true;
    this.read = next; this.quiet = quiet; return changed;
  }
  same(h, lost, now) {
    const m = Math.floor(now / 6e4), due = !this.groups || this.open || lost !== this.lost || m !== this.minute || h.entities !== this.reg || h.devices !== this.dev || this.card.drawn !== this.x.drawn || this.card.indoor !== this.x.indoor || h.formatEntityState !== this.words || h.config !== this.conf || now - this.at > PLAN_MS || now < this.at;
    Object.assign(this, { minute: m, lost, words: h.formatEntityState, conf: h.config }); return !due && Object.keys(h.states).length === this.n && !this.look(h);
  }
  draw(full, lost, force = true) {
    const gone = this.card.gone, h = gone && Object.keys(gone).length ? Object.assign(Object.create(full), { states: { ...gone, ...full.states } }) : full;   // a lock that has disappeared has not answered
    const now = Date.now(); if (this.same(h, lost, now) && !force) return; if (force) this.at = -Infinity; const html = moreHtml(h, this.plan(h, now), lost, now); if (html !== this.html) { this.html = html; morph(this.box, html); }
    if (this.open) { const x = listHtml(h, this.open, lost, now); if (x !== this.listed) { this.listed = x; morph(this.dialog, x); } }
    this.restore();
  }
  restore() {
    if (!this.back || !left) return; this.back = false; const b = this.box.querySelector(`[data-r="${left.row}"]`), m = this.el.parentElement; if (m) m.scrollTop = left.top; if (b) b.focus({ preventScroll: true }); left = null;
  }
  click(ev) {
    if (ev.target === this.dialog) return this.dialog.close();
    const b = ev.target.closest("button"), h = this.card.hass; if (!b) return; if (b.dataset.close !== undefined) return this.dialog.close();
    if (this.card.lost) { if (this.dialog.open) this.dialog.close(); return this.card.say(t(h, "No contact with Home Assistant")); }
    if (b.dataset.e) { this.dialog.close(); return this.card.more(b.dataset.e); }   // Home Assistant's own box would open behind this one
    const [i, j] = b.dataset.r.split("."), r = this.groups[i] && this.groups[i].rows[j]; if (!r) return;
    if (r.path) return this.go(r.path, b.dataset.r);
    if (r.ents.length === 1 && !r.ents[0].all) return this.card.more(r.ents[0].entity);
    this.open = r; this.listed = listHtml(h, r); morph(this.dialog, this.listed); this.dialog.showModal(); this.dialog.scrollTop = 0;
  }
  go(path, row) {
    const to = target(path); if (to.tab) return this.card.go(to.tab);
    left = { from: location.pathname, row, top: this.el.parentElement ? this.el.parentElement.scrollTop : 0 };
    // The address we leave ends in #more, so Back comes back here and not to Home.
    history.pushState(null, "", to.url); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }
}
export const open = (card) => new MoreView(card);
