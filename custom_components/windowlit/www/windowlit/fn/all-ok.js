

import { thirstyRooms } from "./indoor-plant.js";
import { button, esc, number, ICON, data, nameOn, errorSprite, THREE, ovStatus, ovIndoor, styleEl, strypt } from "../overview.js";
import { items, itemsIcon } from "./item-names.js";
import { silentWords } from "./silent-words.js";
import { amissList } from "./time-left.js";
import { icon } from "./icons.js";
import { OPENING, doorType, doorRead } from "./door-type.js";
import { batteryLabel, lockLabel, ALARM as RINGS, GATES, amiss, flatOnes, kindOf, needsYou } from "./entity-names.js";
import { nightLight, robotState } from "./home-state.js";
import { doubled, houseDoors, notHouse, summed } from "./house-openings.js";
import { touchRead, touchLit, touchAlways } from "./motion-control.js";
import { t as tr, hhmm, byName, zoneOf } from "./lang.js";
import { openWord } from "./text.js";
import { openNews } from "./house-news.js";
import { openingShape } from "./door-type.js";
import { dateHere } from "./home-date.js";
import { sameDay } from "./night-hours.js";
import { chooseCoolRooms, climateNot, coolRooms, houseId } from "./house-frame.js";
import { offline } from "./control.js";
import { movedAt, sinceWhen } from "./last-move.js";
import { MOTION, OPENINGS, TOUCHES, listsOf, seesPeople } from "./home-lists.js";

const KEY = "sg_oversikt";
const dt = (d) => d ? "Show again" : "Hide until it changes";
export const STANDARD = { battery: 15, minutes: 30, moisture: 70, tmin: 16, tmax: 28, hiddenOnes: [], hiddenOnesTo: {} };
const map = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const RESPONDING_DOM = new Set(["light", "switch", "lock", "cover", "binary_sensor", "sensor", "climate", "fan", "vacuum", "camera", "lawn_mower", "alarm_control_panel"]);
import { precipitation, weatherSource } from "./weather-state.js";
import { fromC, limitShown, limitsC, limitsHome, mowRest, tempC, tempHome } from "./home-units.js";
let clock = () => Date.now();
let HS = null;
const T = (s, v) => tr(HS, s, v);
const since = (iso) => { const m = Math.round((clock() - Date.parse(iso || 0)) / 60000); return m < 60 ? T("{n} min", { n: m }) : m < 2880 ? T("{n} h", { n: Math.round(m / 60) }) : T("{n} days", { n: Math.round(m / 1440) }); };


const sinceKl = (iso) => { if (!iso) return ""; const t = new Date(iso || 0); return sameDay(t, clock(), zoneOf(HS)) ? T("since {k}", { k: hhmm(HS, t) }) : T("for {d}", { d: since(iso) }); };
const SENSOR = { door: "door sensor", window: "window sensor", opening: "opening sensor", garage_door: "garage door sensor", smoke: "smoke alarm", gas: "gas alarm", carbon_monoxide: "CO alarm", moisture: "water sensor" };
const CSS = `
  /* one row per thing, as in Control and on the dashboard: what can be done with it comes when the row is pressed */
  .ovrad .okl{flex:1 1 100%;list-style:none;margin:4px 0 0;padding:0 12px;display:block;border-radius:16px;background:var(--sg-yta-2)}
  .ovrad .okl:empty{display:none}
  .ovrad .okl li{display:flex;flex-wrap:wrap;gap:0 12px;align-items:center;min-width:0}
  .okl li+li{border-top:1px solid var(--sg-harlinje)}
  .ovrad .okl .ovpost{flex:1 1 12rem;min-width:0;min-height:3.5rem;display:flex;align-items:center;gap:12px;text-align:left;font-weight:600;line-height:1.3;padding:6px 0;border:0;background:none;--sg-ikon-storlek:1.5rem}
  .okl .ovpost:hover .okt b{text-decoration:underline;text-underline-offset:.2em}
  .okl .ovpost>svg{flex:none;color:var(--sg-text-2)}
  .okl .ovpost.viktig>svg:first-child,.okl .niva{color:var(--sg-varning)}
  .okl .okt{flex:1 1 auto;min-width:0;overflow-wrap:anywhere}
  .okl .okt b{display:block;font-weight:600}
  .okl .okt .kat{display:block;font-weight:400;font-size:var(--sg-fs-s);color:var(--sg-text-2)}
  .okl .niva{font-weight:700}
  .okl .ovpost>.okp{width:1.125rem;height:1.125rem;transform:rotate(90deg)}
  .okl .ovpost[aria-expanded=true]>.okp{transform:rotate(-90deg)}
  .okl .okval{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:8px;padding:0 0 10px calc(1.5rem + 12px)}
  .okl .okval button,.okl .atg{min-height:44px;padding:0 14px;font-weight:600}
  .okgang{flex:1 1 100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px;border:2px solid var(--sg-aktiv);border-radius:var(--sg-r)}
  .okgang p{flex:1 1 100%;margin:0}`;

// What can be watched, what can be on the list, and what does not answer: rules for home-lists.js, so that only these are read at a change.
const WATCHED = { kinds: { lock: true, cover: true, alarm_control_panel: true, binary_sensor: new Set([...OPENING, ...RINGS, "lock", ...TOUCHES]), sensor: new Set(["temperature", "humidity"]) } };
const DOORS = { kinds: { lock: true, cover: true, binary_sensor: new Set([...OPENING, "lock"]) } };
const LISTED = { kinds: { lock: true, cover: true, alarm_control_panel: true, siren: true, binary_sensor: new Set([...OPENING, ...RINGS, "lock", "cold", "battery"]), sensor: new Set(["battery"]) } };
const LOCKS = { kinds: { lock: true, binary_sensor: new Set(["lock"]) } }, BATTERIES = { kinds: { binary_sensor: new Set(["battery"]), sensor: new Set(["battery"]) } }, ROBOTS_IN = { kinds: { vacuum: true, lawn_mower: true } };
const HUMIDITY = { kinds: { sensor: new Set(["humidity"]) } }, BATHS = { kinds: { climate: true, water_heater: true } };
const SILENT = { kinds: Object.fromEntries([...RESPONDING_DOM].map((d) => [d, true])), state: (s) => s?.state === "unavailable" };
/** Can this entity be on the list at all? Asked for every entity at every change in Home Assistant. */
export function mayMatter(id, s, dc, g) {
  return !!amiss(id, s, g.battery, id.startsWith("cover.") ? "opening" : undefined);   // the model can name a garage door that has no class in Home Assistant
}

export default {
  async start(ctx) {
    clock = () => (ctx.card._now ? ctx.card._now() : Date.now());
    this.k = ctx.card; this.rad = this.k._ovRow("everythingOk");

    this.indoor = ovIndoor();
    this.statusEl = ovStatus();
    const style = styleEl(CSS);
    this.rad.append(style, this.indoor, this.statusEl);
    this.g = Object.assign({}, STANDARD); this.show3d = false; this.open = false; this.form = false; this.showHiddenOnes = false;
    this.rad.addEventListener("click", (e) => this.click(e));
    this.rad.addEventListener("toggle", (e) => { if (e.target.matches("details.okcool")) this.coolOpen = e.target.open; else if (e.target.tagName === "DETAILS") this.open = e.target.open; }, true);
    this.rad.addEventListener("submit", (e) => { e.preventDefault(); this.X.saveLimits(this, e.target); });
    await this.readLimits(); await doorRead(this.k); await touchRead(this.k);
    if (this.error) this.notify("");
    this.update(this.k._hass);
    this.t = setInterval(() => this.update(this.k._hass, true), 60000);
  },
  async readLimits() {
    try { const v = await this.k._readOut(KEY); this.g = Object.assign({}, STANDARD, limitsC(v)); this.error = null; }
    catch (e) { this.error = "Could not read the limits in HA – the default limits are used."; }
    if (!Array.isArray(this.g.hiddenOnes)) this.g.hiddenOnes = [];
    if (!this.g.hiddenOnesTo || typeof this.g.hiddenOnesTo !== "object") this.g.hiddenOnesTo = {};
  },
  update(h, force) {
    if (!h || !h.states || !this.k._scen) return;
    if (strypt(this, h, force || this.wasOffline !== offline(h))) return;
    this.wasOffline = offline(h);
    this.h = h;

    const alla = this.verification(h), hiddenOnes = new Set(this.g.hiddenOnes), T = this.g.hiddenOnesTo, hidden = (p) => hiddenOnes.has(p.keyName) || (p.order > 0 && T[p.keyName] === this.stamp(p, h));
    if (this.wasOffline) { this.timesL = null; this.openEntry = null; }
    this.poster = this.wasOffline ? [] : alla.filter((p) => !hidden(p)); this.hiddenOnes = this.wasOffline ? [] : alla.filter(hidden);
    this.draw(); this.k._storeys?.counted();   // the button of each floor tells how many there are on it
  },
  stamp(p, h) { if (p.order === 5) return "battery"; if (p.order === 6 || p.daily) return dateHere(clock(), zoneOf(h)).toDateString(); const s = h.states[p.ent]; return (s && s.last_changed) || "x"; },
  verification(h) {
    HS = h;
    const k = this.k, S = h.states, R = h.entities || {}, D = h.devices || {}, g = this.g, out = [], d = k._data, E = d.entityList;
    const visible = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.entity_category || r.disabled_by)); };
    const active = (id) => { const r = R[id]; return !(r && (r.hidden || r.hidden_by || r.disabled_by)); };
    const about = data(k), atPos = weatherSource(h, k._config.weather, about.weather), w = atPos && S[atPos];
    const outC = w ? tempC(h, w, w.attributes.temperature) : NaN, outdoorT = Number.isFinite(outC) ? outC : null, rain = !!(w && precipitation(w.state));
    const winterNow = mowRest(h, k._config.mowSeason, d, new Date(clock()));
    const add = (p) => out.push(Object.assign({ important: false }, p));

    const L = listsOf(h), other = notHouse(h), twin = doubled(h, L.of(LOCKS)), gate = (id, dc) => !!E.garageDoor[id] || GATES.has(dc);   // the car and the freezer are listed, but they are not the doors of the house and never red
    // give: the locks and doors, which is what "locked and closed" rests on. silent: those of them, and the alarms, that do not answer. all: everything that is watched, also thermometers and motion.
    const give = { tot: 0, responding: 0, read: 0, opened: 0, latest: 0, silent: [], all: { tot: 0, responding: 0, silent: [] } }, again = (this.again ||= () => this.update(this.k._hass, true)); let known = true;
    for (const id of L.of(WATCHED)) {
      const s = S[id], dom = id.split(".")[0], dc = s.attributes.device_class || "";
      const kind = kindOf(id, s), isWatched = kind === "lock" ? !twin.has(id) : dom === "alarm_control_panel" || (dom === "cover" && gate(id, dc)) ||
        dom === "binary_sensor" || (dom === "sensor" && !!k._entRoom(id));
      if (!isWatched || !visible(id) || (R[id] || {}).platform === "mobile_app") continue;
      give.all.tot++; if (s.state !== "unavailable" && s.state !== "unknown") give.all.responding++; else { give.all.silent.push(id); if (kind === "alarm") give.silent.push(id); }
    }
    const house = houseDoors(h, { ids: L.of(DOORS), indoor: { has: (id) => doorType(k, id, S[id].attributes.device_class) === "indoor" }, gate: (id) => !!E.garageDoor[id] });
    for (const [l, what] of [[house.locks, "read"], [house.openings, "opened"]]) for (const id of l) {
      give.tot++; if (S[id].state === "unavailable" || S[id].state === "unknown") { give.silent.push(id); continue; }
      give.responding++; give[what]++; const at = movedAt(h, id, again); if (!at) known = false; give.latest = Math.max(give.latest, at);
    }
    // A restart may bring back only part of the house: a door seen before, and now without a state, does not answer. One that is set to
    // indoor, hidden or removed on purpose is no longer counted. Only the number is told. A different user starts afresh.
    const user = h.user?.id, running = !h.config?.state || h.config.state === "RUNNING";
    if (!this.doorsSeen || this.doorUser !== user) { this.doorUser = user; this.doorsSeen = new Set(); }
    for (const id of this.doorsSeen) if (S[id] || (running && Object.keys(R).length && !R[id] && ![...house.locks, ...house.openings].some((e) => !R[e] && e.split(".")[0] === id.split(".")[0])) || !visible(id)) this.doorsSeen.delete(id);
    give.absent = h.timeTravel != null ? 0 : this.doorsSeen.size;   // the history may lack a door that is there today
    for (const id of [...house.locks, ...house.openings]) this.doorsSeen.add(id);
    give.tot += give.absent;
    if (!known || give.absent) give.latest = 0;   // the one that is not known could be the latest
    this.give = give;
    const twice = summed(h, L.of(OPENINGS).filter((id) => S[id].state === "on" && visible(id) && !other.has(id) && doorType(k, id, S[id].attributes.device_class) !== "indoor"));

    const news = openNews(h, house.openings.filter((id) => !twice.has(id) && amiss(id, S[id], 0, "opening")), { weather: atPos, now: clock(), shape: (id) => openingShape(h, id, k) });
    const when = (id) => { const at = sinceWhen(h, id, again); return at ? new Date(at).toISOString() : ""; };   // from the history: a restart is not when the window was opened
    const flat = new Set(flatOnes(h, L.of(BATTERIES).filter(active), g.battery));
    for (const id of L.of(LISTED)) { let ot;
      const s = S[id], dc = s.attributes.device_class || "";
      if (!(dc === "battery" ? active(id) : visible(id)) || s.state === "unavailable" || s.state === "unknown") continue;
      if (!mayMatter(id, s, dc, g)) continue;   // the room of a thing is looked up in the model, so only for what can be on the list
      const dom = id.split(".")[0], kind = kindOf(id, s), what = amiss(id, s, g.battery), fresh = k.getAttribute && k.getAttribute("data-design") === "2", F = fresh ? items(k, id) : null, n = (F && F.thing) || nameOn(h, id);
      const room = F && F.room, rk = (t) => room ? [room.nameLabel, t].filter(Boolean).join(" · ") : t;
      if (twin.has(id)) continue;
      if (kind === "lock")
        { const nl = lockLabel(n), l = T(what === "jammed" ? "Lock jammed" : "Unlocked"); add({ keyName: id, ent: id, text: `${l}: ${nl}`, heading: nl, modeKey: l, cat: rk(sinceKl(when(id))), other: other.has(id), important: !other.has(id), order: other.has(id) ? 4 : id === E.lock ? 1 : 2, type: "read", nameLabel: nl, roomG: room && room.id, t: when(id) }); }
      else if (dom === "cover" && (dc !== "window" || E.garageDoor[id])) { if (gate(id, dc))
        add({ keyName: id, ent: id, text: `${T("Open")}: ${n}`, heading: n, modeKey: T("Open"), cat: rk(sinceKl(when(id))), important: true, order: 1, type: "port", nameLabel: n, roomG: room && room.id, t: when(id) }); }
      else if (kind === "opening") { if (twice.has(id) || (ot = doorType(k, id, dc)) === "indoor") continue;
        const coldly = outdoorT != null && outdoorT < 5, nw = news.get(id), v = nw === "rain" || (!other.has(id) && ot === "outdoor" && (coldly || rain));
        const l = openWord(h, s);
        add({ keyName: id, ent: id, other: other.has(id), text: `${l}: ${n}`, heading: n, modeKey: l, roomG: room && room.id, cat: [room && room.nameLabel, sinceKl(when(id)), F || dom === "cover" ? "" : T(SENSOR[dc] || ""), ot === "unknown" && k.isAdmin() ? T("where is the sensor? answer in Sensors") : "", coldly ? T("outside {v}°", { v: number(fromC(h, outdoorT)) }) : "", rain || nw === "rain" ? T("precipitation") : "", nw === "heat" ? T("the heating is on") : ""].filter(Boolean).join(" · "), important: v, news: nw, order: v ? 1 : nw ? 3 : 4, type: dc === "window" ? "windowPane" : "door", nameLabel: n, t: when(id) });
      } else if (what === "waits")
        add({ keyName: id, ent: id, text: T("The alarm waits for the code") + (L.of(LISTED).filter((e) => e.startsWith("alarm_control_panel.")).length > 1 ? `: ${n}` : ""), heading: n, modeKey: T("The alarm waits for the code"), cat: sinceKl(s.last_changed), important: true, order: 0 });
      else if (what === "alarm" && !SENSOR[dc])   // the alarm of the house, a siren, heat and danger: in the same words as on the quick card
        add({ keyName: id, ent: id, text: T("Alarm: {a}", { a: n }), heading: n, modeKey: T("Alarm"), roomG: room && room.id, cat: rk(sinceKl(s.last_changed)), important: true, order: 0 });
      else if (what === "cold") { if (!other.has(id)) add({ keyName: id, ent: id, text: `${T("Cold")}: ${n}`, heading: n, modeKey: T("Cold"), roomG: room && room.id, cat: rk(sinceKl(when(id))), important: true, order: 2, icon: "thermometer" }); }
      else if (what === "alarm")
        { const l = T(dc === "moisture" ? "Leak" : dc === "smoke" ? "Smoke" : "Gas"); add({ keyName: id, ent: id, text: `${l}: ${n}`, heading: n, modeKey: l, roomG: room && room.id, cat: rk(sinceKl(s.last_changed) + " · " + T(SENSOR[dc])), important: true, order: 0 }); }
      else if (dom === "sensor" && flat.has(id)) {
        const v = parseFloat(s.state);
        const l = T("Battery {v} %", { v: number(v, 0) }), bn = F ? F.kind || n : batteryLabel(n);
        add({ keyName: id, ent: id, text: `${l}: ${bn}`, heading: bn, modeKey: l, card: F && F.kind ? `${l} · ${F.kind}` : null, roomG: room && room.id, cat: F ? (room ? rk(T("replace or charge")) : F.kind && F.thing ? `${F.thing} · ${T("replace or charge")}` : T("replace or charge")) : T("replace or charge"), important: v < 5, order: 5 });
      } else if (dom === "binary_sensor" && flat.has(id))
        { const l = T("Low battery"), bn = F ? F.kind || n : batteryLabel(n); add({ keyName: id, ent: id, text: `${l}: ${bn}`, heading: bn, modeKey: l, card: F && F.kind ? `${l} · ${F.kind}` : null, roomG: room && room.id, cat: F ? (room ? rk(T("replace or charge")) : F.kind && F.thing ? `${F.thing} · ${T("replace or charge")}` : T("replace or charge")) : T("replace or charge"), order: 5 }); }
    }

    const motion = {};
    for (const id of L.of(MOTION)) {
      if (!seesPeople(h, id)) continue;
      const s = S[id], room = k._entRoom(id), gr = room && k._roomGroup && k._roomGroup[room]; if (!gr) continue;
      const x = motion[gr.id] || (motion[gr.id] = { turnedOn: false, latest: 0, ok: false });
      if (s.state === "on") x.turnedOn = true;
      if (s.state === "on" || s.state === "off") { x.ok = true; x.latest = Math.max(x.latest, Date.parse(s.last_changed || 0)); }
    }
    const A = new Set(k._touchAlways || []), nm = (e) => (S[e].attributes.friendly_name || e).trim();
    touchRead(k);
    for (const { l, t } of touchLit(k, S, g.minutes, clock()))
      add({ keyName: "tant:" + l, turnOff: [l], nameLabel: nm(l), ent: l, text: `${T("On without motion")}: ${nm(l)}`, heading: nm(l), modeKey: T("On without motion"), cat: [T("no motion for {d}", { d: since(new Date(t).toISOString()) }), k._touchBy && k._touchBy[l] ? T("controlled by {a}", { a: k._touchBy[l].join(", ") }) : ""].filter(Boolean).join(" · "), order: 3, roomG: (k._entRoom(l) && k._roomGroup && (k._roomGroup[k._entRoom(l)] || {}).id) || undefined });
    // in a home where motion lights some lamps, the others are on because somebody wants them to be: only a home without that is told about a whole room
    const byMotion = Object.keys(k._touchControl || {}).length > 0;
    for (const gr of byMotion ? [] : d.roomGroups) {
      const r = motion[gr.id]; if (!r || !r.ok || r.turnedOn) continue;
      const lit = gr.light.filter((e) => S[e] && S[e].state === "on" && !A.has(e) && !nightLight(S[e])); if (!lit.length) continue;
      const min = Math.round((clock() - r.latest) / 60000);
      if (min >= g.minutes) add({ keyName: "tant:" + gr.id, turnOff: lit, nameLabel: gr.nameLabel, ent: lit[0], text: `${T("On without motion")}: ${gr.nameLabel}`, heading: gr.nameLabel, modeKey: T("On without motion"), cat: T("no motion for {d}", { d: since(new Date(r.latest).toISOString()) }) + " · " + T(lit.length === 1 ? "{n} light" : "{n} lights", { n: lit.length }), order: 3, always: lit.map((e) => [e, nm(e)]) });
    }

    chooseCoolRooms(d, map((map(g.coolRooms) || {})[houseId()]));
    const not = climateNot(d, about), cool = coolRooms(d);
    for (const gr of d.roomGroups) {
      if (not.has(gr.id) || !gr.temp || !S[gr.temp]) continue;
      const v = tempC(h, S[gr.temp]), shown = number(fromC(h, v)); if (!Number.isFinite(v)) continue;   // the limits are in °C here
      const low = Math.min(g.tmin, cool[gr.id] ?? g.tmin);
      if (v < low) add({ keyName: "kallt:" + gr.id, ent: gr.temp, text: `${T("Cold")}: ${gr.nameLabel} ${shown}°`, heading: gr.nameLabel, modeKey: `${T("Cold")} ${shown}°`, cat: T("below {g}°", { g: limitShown(h, low, low === g.tmin ? 0 : 1) }), order: 6 });
      if (v > g.tmax) add({ keyName: "varmt:" + gr.id, ent: gr.temp, text: `${T("Warm")}: ${gr.nameLabel} ${shown}°`, heading: gr.nameLabel, modeKey: `${T("Warm")} ${shown}°`, cat: T("above {g}°", { g: limitShown(h, g.tmax) }), order: 6 });
    }
    for (const id of L.of(HUMIDITY)) {
      if (!visible(id)) continue; const s = S[id], room = k._entRoom(id), gr = room && k._roomGroup && k._roomGroup[room]; if (!gr || not.has(gr.id)) continue;
      const v = parseFloat(s.state);
      if (Number.isFinite(v) && v > g.moisture) add({ keyName: id, ent: id, text: `${T("Humid")}: ${gr.nameLabel} ${number(v, 0)} %`, heading: gr.nameLabel, modeKey: `${T("Humid")} ${number(v, 0)} %`, cat: T("above {g} %", { g: g.moisture }), order: 6 });
    }

    // A robot that is stuck, as on the quick card and on Home. In the winter of the mower its error is no news.
    const robots = Object.fromEntries(L.of(ROBOTS_IN).map((id) => [id, S[id]])), stuck = k._config.noRobot ? null : robotState(robots, k._config, h);
    if (stuck && stuck.error && !(stuck.lawn && winterNow)) { const n = nameOn(h, stuck.ent); add({ keyName: stuck.ent, ent: stuck.ent, text: T("{a} needs help", { a: n }), heading: n, modeKey: T("Needs attention"), cat: sinceKl(when(stuck.ent)), order: 3 }); }

    // A washing machine, another machine or a car charger that says that somebody is needed, and what it is about, as on the quick card and on Home.
    if (h.timeTravel == null) for (const m of amissList(h, clock())) add({ keyName: "machine:" + m.id, ent: m.id, text: T("{a} needs help", { a: m.name }), heading: m.name, modeKey: m.why ? T(m.why) : T("Needs attention"), cat: sinceKl(when(m.id)), order: 3, icon: m.kind === "charger" ? "car" : "laundry" });

    for (const p of this.baths(h, visible, outdoorT, again)) add(p);

    const per = new Map();
    for (const id of L.of(SILENT)) {
      if (!visible(id)) continue; const s = S[id];

      const reg = R[id] || {};
      if (s.attributes.restored || !reg.device_id || reg.platform === "mobile_app") continue;
      if (id.startsWith("lawn_mower.") && winterNow) continue;
      const dv = (R[id] || {}).device_id || id, x = per.get(dv) || { ids: [], latest: s.last_changed };
      x.ids.push(id); if (Date.parse(s.last_changed || 0) < Date.parse(x.latest || 0)) x.latest = s.last_changed;
      per.set(dv, x);
    }
    for (const [dv, x] of per) {
      const dev = D[dv], n = dev ? dev.name_by_user || dev.name || nameOn(h, x.ids[0]) : nameOn(h, x.ids[0]);
      add({ keyName: "svarar:" + dv, ent: x.ids[0], text: `${T("Not responding")}: ${n}`, heading: n, modeKey: T("Not responding"), cat: `${x.ids.length > 1 ? T("{n} parts", { n: x.ids.length }) + " · " : ""}${T("for {d}", { d: since(x.latest) })}`, order: 7 });
    }
    for (const row of thirstyRooms(k, h)) add(row);
    return out.sort((a, b) => (b.important - a.important) || (b.news === "rain") - (a.news === "rain") || a.order - b.order || byName(a.text, b.text));
  },
  /** The baths that get colder although they are on, and those that are off and could freeze. The rule is in bath-cools.js, fetched when the home has something that could be a bath. */
  baths(h, visible, outC, again) {
    const k = this.k; if (h.timeTravel != null || !listsOf(h).of(BATHS).length) return [];
    if (!this.B) { this.askedB ||= import("./bath-cools.js").then((B) => { this.B = B; again(); }, () => { this.askedB = null; }); return []; }
    const now = clock(), deg = (v) => number(tempHome(h, null, v)), out = [];
    for (const b of this.B.bathsOf(h, Object.values({ ...k._data.planItems, ...k._fmStorage }), visible)) {
      const a = h.states[b.id].attributes, row = { ent: b.id, heading: b.name, nameLabel: b.name, order: 3, icon: "spa" };
      if (this.B.freezes(h, b.id, outC)) { out.push({ ...row, keyName: "frost:" + b.id, text: `${T("Frost risk")}: ${b.name}`, modeKey: T("Frost risk"), cat: `${T("switched off, water {a}°", { a: deg(a.current_temperature) })} · ${T("outside {v}°", { v: number(fromC(h, outC)) })}` }); continue; }
      const c = this.B.coolingNow(h, b, again, now); if (!c) continue;
      out.push({ ...row, keyName: "bath:" + b.id, daily: true, text: T("{a} is getting colder", { a: b.name }), modeKey: T("Getting colder"),
        cat: `${T("water {a}°, set to {b}°", { a: deg(a.current_temperature), b: deg(a.temperature) })} · ${T(c.more ? "for more than {d}" : "for {d}", { d: since(new Date(c.since).toISOString()) })}` });
    }
    return out;
  },
  draw() {
    const admin = this.k.isAdmin(), p = this.poster, n = p.length, keyItems = p.filter((x) => x.important).length, need = p.filter(needsYou).length, wait = n - need;

    const G0 = (this.give && this.give.all) || this.give || { tot: 0, responding: 0 }, modeKey = offline(this.h) ? "lost" : n ? "fynd" : !G0.tot ? "none" : !G0.responding ? "silent" : "ok";
    // Who does not answer is told in every state, and what it is. With rows in the list the others have rows of their own.
    const dead = silentWords(this.h, n ? this.give?.silent : G0.silent), deadTxt = dead ? ` <span class="ovs">· ${esc(dead)}</span>` : "";
    const sam = modeKey === "fynd" ? `<b>${need ? T(need === 1 ? "1 thing needs you" : "{n} things need you", { n: need }) : T("{n} can wait", { n: wait })}</b>${need && wait ? ` <span class="ovs">· ${T("{n} can wait", { n: wait })}</span>` : ""}${deadTxt}` :
      modeKey === "lost" ? `<b>${T("Connection lost. Reconnect to Home Assistant to use the controls.")}</b>` :
      modeKey === "none" ? `<b>No sensors connected</b> <span class="ovs">· add locks, door and window sensors or smoke alarms in Home Assistant to monitor them here</span>` :
      modeKey === "silent" ? `<b>${T("No sensor is responding")}</b> <span class="ovs">· ${T("Sensors without a position: {n} – check the connection in Home Assistant", { n: G0.tot })}</span>` :
      `<b>Everything looks good</b> <span class="ovs">· ${T("Sensors responding: {n}", { n: G0.responding })}</span>${deadTxt}`;
    const hiddenOnesTxt = this.hiddenOnes.length ? ` <span class="ovs">· ${T(this.hiddenOnes.length === 1 ? "{n} hidden item" : "{n} hidden items", { n: this.hiddenOnes.length })}</span>` : "";
    const act = (name, x, word, aria) => `<button type="button" data-act="${name}" data-n="${esc(x.keyName)}" aria-label="${esc(aria || `${T(word)}: ${x.text}`)}">${esc(T(word))}</button>`;
    const entry = (x, hidden) => {
      const id = (hidden ? "h:" : "") + x.keyName, isOpen = this.openEntry === id;
      return `<li><button type="button" class="ovpost${x.important ? " viktig" : ""}" data-act="entry" data-n="${esc(id)}" data-ent="${esc(x.ent)}" aria-expanded="${isOpen}">${icon(x.icon || itemsIcon(this.k, x) || (x.important ? "warning" : "info"))}<span class="okt"><b>${esc(x.text)}</b><span class="kat">${x.important ? `<span class="niva">${esc(T("Important"))}</span>${x.cat ? " · " : ""}` : ""}${esc(x.cat || "")}</span></span>${icon("pil-h", { cls: "okp" })}</button>` +
        (!hidden && x.turnOff ? `<button type="button" class="atg" data-act="turnOff" data-n="${esc(x.keyName)}" aria-label="${esc(T("Turn off {a}", { a: x.nameLabel }))}">Turn off</button>` : "") +
        (!isOpen ? "" : `<div class="okval" role="group" aria-label="${esc(x.text)}">` + (this.k._entPoint(x.ent) ? act("visa1", x, "Show in 3D") : "") + act("info", x, "More info", T("More information: {a}", { a: x.text })) +
          (admin && !hidden && x.always ? x.always.map(([e, m]) => `<button type="button" data-act="always" data-e="${esc(e)}" aria-label="${esc(T("{a} always lit – do not warn", { a: m }))}">${esc(x.always.length > 1 ? T("{a} always on", { a: m }) : T("Always on"))}</button>`).join("") : "") +
          (admin && (hidden || x.order > 0) ? act(hidden ? "show" : "hide", x, dt(hidden)) : "") + "</div>") + "</li>";
    };
    const first = n ? `<ul class="okl">${p.slice(0, 2).map((x) => entry(x)).join("")}</ul>` : "", rest = p.slice(2);
    let itemList = "";
    if (modeKey !== "lost" && (rest.length || admin)) {
      itemList = `<details class="ovlista"${this.open ? " open" : ""}><summary>${rest.length ? T("{n} more", { n: rest.length }) : T("Details")}</summary><ul class="okl">${rest.map((x) => entry(x)).join("")}</ul>`;
      if (admin && this.hiddenOnes.length) itemList += `<button type="button" data-act="hiddenOnes" aria-expanded="${this.showHiddenOnes}">${this.showHiddenOnes ? T("Hide hidden") : T(this.hiddenOnes.length === 1 ? "{n} hidden item · show" : "{n} hidden items · show", { n: this.hiddenOnes.length })}</button>` + (this.showHiddenOnes ? `<ul class="okl">${this.hiddenOnes.map((x) => entry(x, true)).join("")}</ul>` : "");
      const LA = (this.k._touchAlways || []).filter((e) => this.h.states[e]);
      if (admin && LA.length) itemList += `<ul class="okl">${LA.map((e) => `<li><span class="ovs">${esc(T("{a} always on", { a: this.h.states[e].attributes.friendly_name || e }))}</span><button type="button" data-act="alltid0" data-e="${esc(e)}">Warn again</button></li>`).join("")}</ul>`;
      if (admin) itemList += ` <button type="button" data-act="granser" aria-expanded="${this.form}">Limits…</button>` + (this.form ? this.formHtml() : "");
      itemList += `</details>`;
    }
    const G = this.timesL, gx = G && G[this.timesI], roundOff = gx ? `<div class="okgang" role="group" aria-label="House check"><p tabindex="-1"><b>${T("{n} of {m}:", { n: this.timesI + 1, m: G.length })}</b> ${esc(gx.text)} <span class="ovs">${esc(gx.cat || "")}</span>${this.k._entPoint(gx.ent) ? "" : ' <span class="ovs">(has no place in 3D)</span>'}</p>
      <button type="button" data-act="gangF"${this.timesI ? "" : " disabled"}>Previous</button><button type="button" data-act="gangN">${this.timesI + 1 < G.length ? "Next" : "Done"}</button><button type="button" data-act="gangS">Finish</button></div>` : "";
    const absent = modeKey === "ok" && this.give?.absent;
    const checked = absent || modeKey !== "ok" ? "" : ` <span class="ovs">· ${tr(HS, "checked {k}", { k: hhmm(HS, clock()) })}</span>`;
    const html = (need ? ICON.warn : !absent && modeKey === "ok" ? ICON.ok : ICON.info) + `<span class="ovt">${T("Is everything OK?")} ${absent ? esc(T("{n} sensors not responding", { n: this.give.absent })) : sam}${checked}${hiddenOnesTxt}</span>` +
      (n ? `<span class="ovk">${n > 1 && !gx ? '<button type="button" data-act="times">Go through</button>' : ""}<button type="button" data-act="3d" aria-pressed="${this.show3d}">Show all in 3D</button></span>` : "") + roundOff + (gx ? "" : first) + itemList;

    if (html === this.html) return;
    const current = this.k.shadowRoot.activeElement, focus = current && this.indoor.contains(current) ? (current.dataset.act || current.tagName) + "|" + (current.dataset.n || current.dataset.ent || current.name || "") : null;
    const formValues = this.form ? Object.fromEntries([...this.rad.querySelectorAll(".ovform input")].map((i) => [i.name, i.value])) : null;
    this.indoor.innerHTML = html; this.html = html;
    if (formValues) for (const [k, v] of Object.entries(formValues)) { const i = this.rad.querySelector(`.ovform input[name="${k}"]`); if (i) i.value = v; }
    if (focus) { const [a, b] = focus.split("|"); const el = [...this.rad.querySelectorAll("button,input,summary")].find((x) => (x.dataset.act || x.tagName) === a && (x.dataset.n || x.dataset.ent || x.name || "") === b); if (el) el.focus(); }
    this.rad.classList.toggle("varn", keyItems > 0);

    const km = this.k.shadowRoot.querySelector('.sglr [data-lage="koll"] .mrk'), kt = km && km.querySelector(".mrkt"), ktxt = tr(this.k._hass, keyItems === 1 ? "1 important" : "{n} important", { n: keyItems });
    if (km) { km.hidden = !keyItems; if (kt.textContent !== ktxt) kt.textContent = ktxt; km.lastChild.textContent = keyItems; }
    if (modeKey !== "lost" && this.count != null && this.count !== n) this.notify(tr(this.k._hass, n ? (n === 1 ? "1 thing to check." : "{n} things to check.") : modeKey === "ok" ? "Everything looks fine now." : modeKey === "silent" ? "No sensor is responding." : "No sensors connected.", { n }));
    this.count = n;
    if (this.show3d) this.cursors();
    if (!n && this.show3d) this.assign3d(false);
  },

  showEntry(x) { const k = this.k; if (k._card && k._frame_el.getBoundingClientRect().bottom < 80) k._card.scrollIntoView({ block: "start" }); if (!k._flyToEnt(x.ent)) k._moreInfo(x.ent); },

  async x() { return (this.X ||= await import("./all-ok-extra.js")); },
  async times(i) { (await this.x()).times(this, i); },

  async link(id) {
    const k = this.k, x = (this.poster || []).find((p) => p.ent === id || (p.turnOff || []).includes(id)); if (!x) return;
    if (k._statusRow && k._statusRow.active && k._mode.modeKey !== "koll" && !(await k._mode.swap("koll"))) return;
    const d = this.rad.querySelector("details.ovlista"), i = this.poster.indexOf(x); if (i > 1 && d) { d.open = true; this.open = true; } this.openEntry = x.keyName; this.draw();
    setTimeout(() => { const b = [...this.rad.querySelectorAll('[data-act="entry"]')].find((q) => q.dataset.n === x.keyName); if (b) b.focus(); }, 150);
  },

  notify(t) {
    clearTimeout(this.stm); this.statusEl.textContent = t || this.error || "";
    if (t) this.stm = setTimeout(() => { this.statusEl.textContent = this.error || ""; }, 8000);
  },
  formHtml() { return this.X.formHtml(this); },
  async click(e) {
    const b = button(e, this.rad); if (!b) return;
    const a = b.dataset.act || "";
    const x = [...(this.poster || []), ...(this.hiddenOnes || [])].find((p) => p.keyName === b.dataset.n);
    if (a === "entry") { this.openEntry = this.openEntry === b.dataset.n ? null : b.dataset.n; this.draw(); }
    else if (a === "info") { if (x) this.k._moreInfo(x.ent); }
    else if (a === "turnOff") { if (x && x.turnOff) this.k._control.assign(x.turnOff, false, { nameLabel: x.nameLabel, undo: true }); }
    else if (a === "visa1") { if (x) this.showEntry(x); }
    else if (a === "times" || a.startsWith("gang")) this.times(a === "times" ? 0 : a === "gangS" ? -1 : this.timesI + (a === "gangN" ? 1 : -1));
    else if (a === "3d") this.assign3d(!this.show3d);
    else if (a === "always" || a === "alltid0") { try { await touchAlways(this.k, b.dataset.e, a === "always"); this.notify(a === "always" ? "No warning for the light – undo under Details." : "Warning for the light again."); } catch (e) { this.notify("Only an administrator can change this."); } this.html = null; this.update(this.h, true); }
    else if (a === "hiddenOnes") { this.showHiddenOnes = !this.showHiddenOnes; this.html = null; this.draw(); }
    else if (a === "granser") { await this.x(); this.form = !this.form; this.html = null; this.draw(); if (this.form) { const i = this.rad.querySelector(".ovform input"); if (i) i.focus(); } }
    else if (a === "standard") { this.std = STANDARD; this.X.standard(this, STANDARD); }
    else if (a === "hide" || a === "show") await this.save((v) => { const s = new Set(v.hiddenOnes || []); const T = Object.assign({}, v.hiddenOnesTo); if (a === "hide") { const p = this.poster.find((q) => q.keyName === b.dataset.n); if (p) T[p.keyName] = this.stamp(p, this.h); } else { s.delete(b.dataset.n); delete T[b.dataset.n]; } v.hiddenOnes = [...s]; v.hiddenOnesTo = T; }, a === "hide" ? "Hidden on all screens until it is changed." : "Shown again.");
  },

  async save(others, done) {
    try {
      const form = Object.assign((v) => Object.assign({}, STANDARD, limitsC(v)), { persist: (v) => limitsHome(this.k._hassLive || this.k._hass, v) });
      this.g = form(await this.k._others(KEY, (v) => { others(v); }, form)); this.notify(done);
    } catch (e) { this.notify(/unauthor/i.test(String(e && (e.code || e.message))) ? "Only an administrator can change this." : "Could not save in HA. Try again."); }
    this.html = null; this.update(this.k._hass, true);
  },
  assign3d(turnedOn) {
    this.show3d = turnedOn; this.k._darken(turnedOn);
    if (turnedOn) this.cursors(); else this.takeAwayCursors();
    this.html = null; this.draw();
  },
  cursors() {
    const k = this.k; if (!k._scen) return;
    this.takeAwayCursors();
    this.grp = new THREE.Group(); this.grp.name = "allt_ok";
    const usr = new Map();
    for (const p of this.poster) {
      const v = k._entPoint(p.ent); if (!v) continue;
      const keyName = v.toArray().map((x) => x.toFixed(1)).join(), n = usr.get(keyName) || 0; usr.set(keyName, n + 1);
      const sp = errorSprite(); sp.position.copy(v); sp.position.y += 0.6 + n * 1.0; sp.name = "ok_" + p.keyName;
      this.grp.add(sp);
    }
    k._scen.add(this.grp); k._drawNow();
  },
  takeAwayCursors() {
    if (!this.grp) return;
    this.grp.traverse((o) => { if (o.material) { o.material.map && o.material.map.dispose(); o.material.dispose(); } });
    this.grp.parent && this.grp.parent.remove(this.grp); this.grp = null;
  },
  stop() {
    clearInterval(this.t); clearTimeout(this.tm); clearTimeout(this.stm);
    const k = this.k; if (!k) return;
    this.takeAwayCursors(); if (this.show3d) k._darken(false);
    k._ovTakeAway("everythingOk"); k._drawNow();
  },
};
