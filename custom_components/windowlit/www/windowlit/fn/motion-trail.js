/* The layer "The way through the house": in which order the motion sensors reacted the latest minutes, as a trail through the doors and the stairs, and the same in words.
   It shows how people move at home. So it is for administrators, never on a screen for a child, a babysitter or a guest and never in the screensaver: may() is asked when it starts and all the time, and when the answer is no the layer turns itself off.
   The file is fetched when the layer is chosen. The history is asked for then, stays in this object, and is gone with it: nothing is saved. Sensors cannot tell people apart, so nobody is ever named. */
import { esc, nameOn, strypt, THREE } from "../overview.js";
import { offline } from "./control.js";
import { ENT_HEIGHT } from "./devices3d.js";
import { listsOf, MOTION, seesPeople } from "./home-lists.js";
import { icon } from "./icons.js";
import { hhmm, t as tr } from "./lang.js";
import { points } from "./network-visual.js";
import { readPos } from "./placement.js";
import { restarted } from "./restart-time.js";
import { roomAt } from "./room-at.js";
import { roomDay } from "./room-day.js";
import { putAt } from "./sensor-places.js";
import { groundStorey } from "./storey-name.js";
import { EDGE, MOST, tipLines, TrailLayer, Trails } from "./trail-picture.js";
import { ownScreen } from "./who-may.js";

export const ID = "motion-trail", BACK = [5, 15, 60], LATEST = 60;   // how far back in minutes, and how many reactions are shown at most
/** Metres that two sensors can lie apart and still see the same person at once, and how fast somebody walks through a home, in metres a second. */
export const REACH = 6, WALK = 2;
const MIN = 60e3, HOUR = 60 * MIN, RESTART_MS = 2 * MIN, LOOK_MS = 5000, REPLY_MS = 15e3, NEAR = 0.3, LIFT = 0.12, STEP_M = 0.25, CELL = 0.1;   // CELL: a square of the network in fn/walk.js
const POSITIONS = "sg_enheter_pos", COLOR = "#7fe3c4", STEPS = 4;   // not yellow, which is lit, not coral, which needs you, and not the colours of the music and of warmth and air
const ms = (x) => Date.parse(x || "") || 0;

// ---------- who may see it ----------
/** The screensaver, or the screen that has gone back to its start view because nobody is there. */
const asleep = (k) => !!(k._rest?.idling || k._fn?.activeOnes?.get("idle")?.idling || globalThis.__windowlitSaver?.showing);
export const may = (k) => !!k.isAdmin() && ownScreen(k) && !asleep(k);

// ---------- the sensors ----------
/** { list: [{ id, ents, at, room, storey, name }], homeless: how many have no place }. A place is the thing in the drawing that the sensor is connected to, or where somebody has put its symbol. That Home Assistant knows its room is not a place.
    One device is one sensor, also when it says both motion and presence, unless its parts have places of their own. */
export function sensorsOf(k, h, saved) {
  const R = h.entities || {}, S = h.states, d = k._data, tied = (k._entAnchor && k._entAnchor()) || {}, by = new Map(), phones = new Set(), cameras = new Set();
  for (const id in R) { const dev = R[id].device_id; if (dev && id.startsWith("device_tracker.")) phones.add(dev); else if (dev && id.startsWith("camera.")) cameras.add(dev); }
  for (const id of listsOf(h).of(MOTION)) {
    const e = R[id] || {}; if (!seesPeople(h, id) || e.hidden || e.entity_category || phones.has(e.device_id) || (k._isHidden && k._isHidden("ent", id))) continue;   // a phone that is "present" is a person, not motion in a room
    const g = e.device_id || id; if (!by.has(g)) by.set(g, []); by.get(g).push(id);
  }
  const placeOf = (id) => {
    if (tied[id]) return new THREE.Vector3(tied[id].x, tied[id].y, tied[id].z);
    const p = readPos((saved || {})[id]); if (!p) return null; if (Number.isFinite(p.h)) return new THREE.Vector3(p.x, p.h, p.z);
    const r = putAt(k, "motion", { ...p, modeKey: p.modeKey || "wall" }, p.x, p.z, false, ENT_HEIGHT.motion); return new THREE.Vector3(r.x, r.y, r.z);
  };
  const out = []; let homeless = 0;
  for (const [g, ids] of by) {
    const own = [], rest = [], kinds = new Set(ids.map((id) => S[id].attributes.device_class));
    for (const id of ids) { const at = placeOf(id), same = at && own.find((x) => x.at.distanceTo(at) < NEAR); if (same) same.ents.push(id); else if (at) own.push({ ents: [id], at }); else rest.push(id); }
    if (!own.length) { if (!cameras.has(g)) homeless++; continue; }   // a camera sees far, and where it hangs says nothing about where somebody moved
    if (own.length === 1 && kinds.size === ids.length) own[0].ents.push(...rest);   // two of a kind on one device can look at different places
    for (const x of own) { const room = roomAt(d.room, x.at.x, x.at.z, { y: x.at.y, hangs: true }) || null; out.push({ ...x, id: x.ents[0], room, storey: room ? room.storey || 0 : groundStorey(d), name: room ? room.nameLabel || room.id : nameOn(h, x.ents[0]) }); }
  }
  return { list: out, homeless };
}

// ---------- when they reacted ----------
/** When a sensor began to see motion, in ms. The rules for what the history says are those of fn/room-day.js: on since before the hour is not motion now, and neither is one that comes back from not responding.
    start: until when every time is only that of a restart of Home Assistant (fn/restart-time.js). log: entity -> [{ t, s }]. */
export function reactions(h, sensor, log, now, start = -Infinity) {
  const out = [], from = now - HOUR;
  for (const entity of sensor.ents) {
    const s = h.states[entity] || {}, x = { entity, on: s.state === "on" ? true : s.state === "off" ? false : null, changed: ms(s.last_changed) || null };
    const day = roomDay(log, { motion: [x], openings: [x] }, from, now + 1, now + 1), gaps = day.used.gaps;   // one that came on this very moment counts too; as motion it says when nothing was known, and as an opening every time it began: motion is told as visits there
    for (const p of day.openings[0].periods) if (!p.before && !gaps.some((g) => g.to === p.from) && !(p.from <= start && p.from >= start - RESTART_MS)) out.push(p.from);
  }
  return out;
}

// ---------- in which order ----------
/** The trails, the latest first: [{ visits: [{ sensor, t, last, way }] }]. A reaction goes on from the nearest trail that somebody could have walked from; when there is none it begins a new one. way(a, b): { m, parts } where parts is null without a way. */
export function tracksOf(events, way) {
  const out = [], lastOf = (x) => x.visits[x.visits.length - 1];
  for (const { t, sensor } of [...events].sort((a, b) => a.t - b.t || (a.sensor.id < b.sensor.id ? -1 : 1))) {
    let best = null;
    for (const x of out) {
      const v = lastOf(x); if (v.sensor === sensor) { best = { x, m: 0 }; break; }   // the same room again
      const able = REACH + (WALK * (t - v.last)) / 1000; if (v.sensor.at.distanceTo(sensor.at) > able) continue;   // the straight line is never longer than the way
      const w = way(v.sensor, sensor); if (w.m <= able && (!best || w.m < best.m)) best = { x, m: w.m, w };
    }
    if (!best) out.push({ visits: [{ sensor, t, last: t, way: null }] });
    else if (best.m === 0 && !best.w) lastOf(best.x).last = t;
    else best.x.visits.push({ sensor, t, last: t, way: best.w });
  }
  return out.sort((a, b) => lastOf(b).last - lastOf(a).last);
}

// ---------- the way between two sensors ----------
/** The way as one walks in fn/walk.js, through doors and stairs. W: that module. get(a, b): { m: metres, parts: [{ storey, p: [points] }] | null }, spot(a): the point on the floor by a sensor. */
export function waysOf(W, k) {
  const d = k._data, { N, main } = W.networkFor(d, W.limits(d), { ...d.planItems, ...k._fmStorage }), cells = new Map(), kept = new Map(), from = new Map();
  const middle = (c) => [((c % N.W) + 0.5) * CELL + N.gx0, (Math.floor((c % N.P) / N.W) + 0.5) * CELL + N.gz0, Math.floor(c / N.P)];
  /** The free square nearest to a sensor, on the floor of its own room: not on the other side of the wall it hangs on, and not up on a stair. One that hangs together with the rest of the home goes first. */
  const find = (s) => {
    const level = W.layerOf(N, s.room), b = s.room && s.room.box; if (!b) { const c = W.nearestReachable(N, main, s.at.x, s.at.z, undefined, undefined, level); return c < 0 ? W.nearestFree(N, s.at.x, s.at.z, undefined, level) : c; }
    const at = (v, n) => Math.max(0, Math.min(n - 1, v)), floor = s.room.y || 0; let best = -1, near = Infinity;
    for (let j = at(N.iz(b[1]), N.H); j <= at(N.iz(b[3]), N.H); j++) for (let i = at(N.ix(b[0]), N.W); i <= at(N.ix(b[2]), N.W); i++) {
      const c = level * N.P + j * N.W + i; if (N.interlock[c] || Math.abs(N.floor[c] - floor) > 0.4) continue;
      const [x, z] = middle(c), far = Math.hypot(x - s.at.x, z - s.at.z) + (main[c] ? 0 : 1e3); if (far < near && roomAt(d.room, x, z, { storey: s.room.storey || 0 }) === s.room) { near = far; best = c; }
    }
    return best;
  };
  const cellOf = (s) => { if (!cells.has(s.id)) cells.set(s.id, find(s)); return cells.get(s.id); };
  const reaches = (a, b) => { if (main[a] && main[b]) return true; if (main[a] || main[b]) return false; if (!from.has(a)) from.set(a, W.reachable(N, a)); return !!from.get(a)[b]; };
  const on = (x, z, s) => new THREE.Vector3(x, N.floor[s * N.P + Math.max(0, Math.min(N.H - 1, N.iz(z))) * N.W + Math.max(0, Math.min(N.W - 1, N.ix(x)))] + LIFT, z);
  /** On a stair one is on both floors at once, and the way can hop to the other floor and back again on it. Such a hop is taken away. */
  const calm = (l) => {
    const floorOf = (c) => Math.floor(c / N.P);
    for (let i = 0, j; i < l.length; i = j) { const s = floorOf(l[i]), was = i ? floorOf(l[i - 1]) : s; for (j = i; j < l.length && floorOf(l[j]) === s; j++); if (was !== s && j < l.length && floorOf(l[j]) === was && l.slice(i, j).every((c) => N.up[Math.min(s, was) * N.P + (c % N.P)])) for (let n = i; n < j; n++) l[n] = was * N.P + (l[n] % N.P); }
    return l;
  };
  const build = (a, b) => {
    const start = cellOf(a), goal = cellOf(b); if (start < 0 || goal < 0 || !reaches(start, goal)) return null; const l = W.road(N, start, goal); if (!l) return null; calm(l);
    const parts = []; let was = middle(start), part = { storey: was[2], p: [on(...was)] }; parts.push(part);
    for (const [x, z, s = 0] of W.even(N, l)) {
      if (s !== was[2]) parts.push((part = { storey: s, p: [on(was[0], was[1], s)] }));   // the stair goes on where it left the floor below
      const n = Math.max(1, Math.ceil(Math.hypot(x - was[0], z - was[1]) / STEP_M)); for (let i = 1; i <= n; i++) put(part.p, on(was[0] + ((x - was[0]) * i) / n, was[1] + ((z - was[1]) * i) / n, s)); was = [x, z, s];
    }
    return parts.filter((x) => x.p.length > 1);
  };
  return {
    get(a, b) {
      const turned = a.id > b.id, key = turned ? b.id + ">" + a.id : a.id + ">" + b.id;
      if (!kept.has(key)) {
        const parts = turned ? build(b, a) : build(a, b), m = parts ? parts.reduce((n, x) => n + lengthOf(x.p), 0) : beeline(a, b); kept.set(key, { m, parts });
        kept.set(turned ? a.id + ">" + b.id : b.id + ">" + a.id, { m, parts: parts && parts.map((x) => ({ storey: x.storey, p: x.p.slice().reverse() })).reverse() });
      }
      return kept.get(a.id + ">" + b.id);
    },
    spot(a) { const c = cellOf(a); return c < 0 ? null : on(...middle(c)); },
  };
}
/** Metres when no way is known. No sensor sees through a floor. */
const beeline = (a, b) => a.at.distanceTo(b.at) + (a.storey === b.storey ? 0 : REACH);
/** A point more, or the last one moved on when the line goes straight ahead. */
function put(p, q) { const a = p[p.length - 2], b = p[p.length - 1]; if (a && b.clone().sub(a).normalize().distanceTo(q.clone().sub(b).normalize()) < 1e-3) p[p.length - 1] = q; else p.push(q); }
const lengthOf = (p) => p.reduce((n, q, i) => (i ? n + q.distanceTo(p[i - 1]) : 0), 0);
/** The point so far along a line, in metres. */
export function along(p, far) { for (let i = 1; i < p.length; i++) { const l = p[i].distanceTo(p[i - 1]); if (far <= l && l > 0) return p[i - 1].clone().lerp(p[i], Math.max(0, far) / l); far -= l; } return p[p.length - 1].clone(); }

// ---------- the picture ----------
/** 0 for the newest quarter of the time that is shown, 3 for the oldest. */
export const stepOf = (t, now, back) => Math.max(0, Math.min(STEPS - 1, Math.floor(((now - t) / (back * MIN)) * STEPS)));
/** An older part is both paler and thinner, so that the colour alone does not say it. It never fades so far that it cannot be seen. */
export const lookOf = (step) => ({ color: "#" + new THREE.Color(COLOR).lerp(new THREE.Color(EDGE), step * 0.16).getHexString(), px: 4.4 - step * 0.7 });
class Way extends Trails {
  constructor(k) { super(k, "motion"); this.newest = ""; }
  /** spot(sensor): the point on the floor. Only the six latest trails are drawn. */
  showWay(tracks, spot, now, back) {
    const legs = [], spots = new Map(), drawn = tracks.slice(0, MOST);
    drawn.forEach((x, n) => x.visits.forEach((v, i) => {
      const last = i === x.visits.length - 1, step = stepOf(v.last, now, back), old = spots.get(v.sensor.id), at = spot(v.sensor); if (!old || old.t < v.last) spots.set(v.sensor.id, { t: v.last, spot: true, step, first: last, key: v.sensor.id, sure: false, storey: v.sensor.storey, from: at, to: at });
      ((v.way && v.way.parts) || []).forEach((q, j) => legs.push({ t: v.t, key: `${n}|${x.visits[i - 1].sensor.id}>${v.sensor.id}|${v.t}|${j}`, step: stepOf(v.t, now, back), sure: last, storey: q.storey, p: q.p, from: q.p[0], to: q.p[q.p.length - 1] }));
    }));
    const key = drawn.map((x) => { const v = x.visits[x.visits.length - 1]; return v.sensor.id + v.t; }).join("|"); if (key !== this.newest) this.since = 0; this.newest = key;   // somebody moved: a dot runs along the latest part for half a minute
    this.show([...legs.sort((a, b) => a.t - b.t), ...spots.values()]); if (!this.since) this.mode();   // the newest last, so that it lies on top
  }
  pick(l) { return l; }
  mark(x) { return super.mark(x) + "," + x.step + (x.first ? "f" : ""); }
  runners(p) { return super.runners(p).slice(-MOST); }
  at(x, t) { return along(x.p, t * lengthOf(x.p)); }
  lines(x, edge) {
    if (x.spot) return []; const look = lookOf(x.step), m = lengthOf(x.p), line = { color: edge ? EDGE : look.color, px: look.px + (edge ? 3.5 : 0), base: 0, dash: null, halo: false }, tip = along(x.p, Math.max(m - 0.3, m * 0.6));   // the arrow stops before the point it goes to
    return [{ ...line, p: x.p }, ...tipLines(along(x.p, Math.max(m - 0.5, m * 0.4)), tip, { ...line, straight: true }, Math.min(0.35, m * 0.3))];
  }
  more() {
    const all = this.parts.map((p) => p.list.filter((x) => x.spot)), order = all.flat(); if (!order.length) return;
    const m = points(this.k, order.map((x) => ({ p: x.from, px: x.first ? 17 : 13 - x.step * 1.5 })), 22.6, true), before = m.onBeforeRender; m.name = "motion_spots";
    m.onBeforeRender = (r) => { before(r); const i = this.parts.indexOf(this.part()); m.geometry.setDrawRange(all.slice(0, Math.max(0, i)).reduce((n, l) => n + l.length, 0), i < 0 ? 0 : all[i].length); }; this.group.add(m);
  }
}

// ---------- the words ----------
/** One row for each place in turn: [{ name, from, to, lost }]. lost: no way is known from the one before. */
export function rowsOf(track) {
  const out = [];
  for (const v of track.visits) { const was = out[out.length - 1], lost = !!(v.way && !v.way.parts); if (was && was.name === v.sensor.name && !lost) was.to = v.last; else out.push({ name: v.sensor.name, from: v.t, to: v.last, lost }); }
  return out;
}
/** By the clock of the home, also on a screen in another time zone. */
const clock = (h, t) => hhmm({ ...h, locale: { ...h.locale, time_zone: "server" } }, t);
/** "15.33", or "15.33–15.36". */
export const timeOf = (h, r) => { const a = clock(h, r.from), b = clock(h, r.to); return a === b ? a : a + "–" + b; };

// ---------- the layer ----------
export default class MotionTrail extends TrailLayer {
  start(ctx) {
    const k = ctx.card; if (!may(k)) { this.card = k; this.leave(); return; }   // here and not only in the menu: before anything is asked for or drawn
    this.begin(ctx, ID, new Way(k)); this.back = 15; this.log = new Map(); this.was = new Map(); this.sensors = { list: [], homeless: 0 }; this.tracks = []; this.ways = null; this.example = (k._sourceObj && k._sourceObj.walk && k._sourceObj) || null;
    this.beat = setInterval(() => this.look(), LOOK_MS); this.write();
    return Promise.all([k._readOut ? k._readOut(POSITIONS) : null, k._entConn || !k._entConnRead ? null : k._entConnRead()]).then(([p]) => { this.saved = p || {}; }, () => { this.saved = {}; }).then(() => { this.ready = true; this.update(null, true); });
  }
  stop() {
    if (this.halted || !this.k) return; clearInterval(this.beat); if (this.example) this.example.walk(null); super.stop();
    this.log = this.was = this.ways = this.waysFor = null; this.tracks = []; this.sensors = { list: [], homeless: 0 };   // nothing of it is left
  }
  /** Turned off by the layer itself: somebody else can be at the screen now. It has to be chosen again. */
  leave() {
    const k = this.k || this.card, F = k._fn; this.stop(); this.halted = true;
    if (k.isAdmin() && !asleep(k) && k._message) { k._message(tr(k._hass, "The way through the house is not shown on this screen.")); clearTimeout(k._entWithT); k._entWithT = setTimeout(() => k._message(""), 6000); }
    if (F && F.assign) Promise.resolve(F.assign(ID, false)).catch((e) => console.error("sg-hus-3d: motion-trail", e));
  }
  /** What is true now, also when the picture is of another time. */
  get h() { return this.k._hassLive || this.k._hass; }
  now() { let t = Date.now(); for (const l of this.log.values()) if (l.length) t = Math.max(t, l[l.length - 1].t); return t; }   // the clock of the screen can be behind that of Home Assistant

  /** Every few seconds: may it still be seen, and has anything become older? */
  look() { if (this.halted) return; if (!may(this.k)) return this.leave(); this.beats = (this.beats || 0) + 1; if (this.beats % 3 === 0) this.update(null, true); }
  displayMode() { if (!this.halted) super.displayMode(); }
  update(_, force) {
    if (this.halted || !this.k) return; if (!may(this.k)) return this.leave();
    const h = this.h; if (!h || !h.states || !this.k._scen || !this.ready) return; this.silent = offline(h);
    if (this.silent) this.lost = true; else { if (this.lost) { this.lost = false; this.log.clear(); this.was.clear(); } this.find(h); this.follow(h); this.read(); }   // what happened during a break is in the history
    if (strypt(this, h, force)) return; this.draw();
  }
  /** The sensors, looked for again only when something they come from is new. */
  find(h) {
    const k = this.k, by = [h.entities, listsOf(h).of(MOTION), k._data, k._fmStorage, k._entConn, k._entPos, k._hiddenOnes]; if (this.by && by.every((x, i) => x === this.by[i])) return;
    this.by = by; this.sensors = sensorsOf(k, h, k._entPos || this.saved); if (this.ways && (this.waysFor[0] !== k._data || this.waysFor[1] !== k._fmStorage)) this.ways = null; else if (this.ways) this.ways = waysOf(this.W, k);
  }
  /** Every change of the sensors from now on. */
  follow(h) {
    for (const x of this.sensors.list) for (const id of x.ents) {
      const s = h.states[id], was = this.was.get(id); if (!s || s === was) continue; this.was.set(id, s); const l = this.log.get(id); if (!l) continue;
      const t = ms(s.last_changed), last = l[l.length - 1]; if (!last || t > last.t) l.push({ t, s: s.state }); while (l.length > 1 && l[1].t < this.now() - HOUR - MIN) l.shift();
    }
  }
  /** The latest hour, asked for once when the layer is opened, and again for a sensor that has got a place since then. */
  async read() {
    const ids = this.sensors.list.flatMap((x) => x.ents).filter((id) => !this.log.has(id)); if (!ids.length || this.reading) return;
    this.reading = true; const h = this.h, log = this.log, now = Date.now(), from = now - HOUR - MIN; let late = 0;
    if (this.example) this.example.walk(ids);
    try {
      const r = (await Promise.race([h.callWS({ type: "history/history_during_period", start_time: new Date(from).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false }), new Promise((_, no) => { late = setTimeout(() => no("late"), REPLY_MS); })])) || {};
      if (this.halted || log !== this.log) return; this.failed = false;
      for (const id of ids) {
        const l = (r[id] || []).map((x) => ({ t: (x.lc != null ? x.lc : x.lu) * 1000, s: x.s })), s = this.h.states[id], t = s ? ms(s.last_changed) : 0;
        if (s && (!l.length || (l[l.length - 1].s !== s.state && t > l[l.length - 1].t))) l.push({ t, s: s.state }); this.was.set(id, s); log.set(id, l);   // what happened while it was asked for
      }
    } catch (e) {
      if (this.halted || log !== this.log) return; this.failed = true; for (const id of ids) { const s = this.h.states[id]; this.was.set(id, s); log.set(id, s ? [{ t: ms(s.last_changed), s: s.state }] : []); }   // it begins with how they are now
      console.warn("windowlit: motion-trail.js could not read the history", e);
    } finally { clearTimeout(late); this.reading = false; }
    this.update(null, true);
  }
  /** The file with the ways, when there is something to find a way between. */
  async load() {
    if (this.loading || this.noWays) return; this.loading = true;
    try { const W = this.W || (this.W = await import("./walk.js")); if (this.halted) return; this.waysFor = [this.k._data, this.k._fmStorage]; this.ways = waysOf(W, this.k); } catch (e) { this.noWays = true; console.error("sg-hus-3d: motion-trail, the ways", e); } finally { this.loading = false; }
    if (!this.halted) this.draw();
  }
  draw() {
    const h = this.h, k = this.k, now = this.now(), start = this.example ? -Infinity : restarted(h.states), past = !!(k._control && k._control.timeTravel()); let events = [];
    if (!this.silent && !past) for (const sensor of this.sensors.list) if (sensor.ents.some((id) => this.log.has(id))) for (const t of reactions(h, sensor, this.log, now, start)) if (t > now - this.back * MIN) events.push({ t, sensor });
    this.more = events.length > LATEST; events = events.sort((a, b) => a.t - b.t).slice(-LATEST); this.past = past;
    if (events.length && !this.ways && !this.noWays) this.load();
    const ways = this.ways, spots = new Map(), spot = (s) => { if (!spots.has(s.id)) spots.set(s.id, (ways && ways.spot(s)) || s.at); return spots.get(s.id); };
    this.tracks = tracksOf(events, ways ? ways.get : (a, b) => ({ m: beeline(a, b), parts: null })); if (events.length && !ways && !this.noWays) return this.write();   // the way is found in a moment: until then only the words
    this.arrows.showWay(k._q === "low" ? [] : this.tracks, spot, now, this.back); this.write();
  }
  write() {
    if (this.halted) return; const h = this.k._hass, T = (s, x) => esc(tr(h, s, x)), { list, homeless } = this.sensors, tracks = this.tracks, low = this.k._q === "low", several = tracks.length > 1, waits = !this.ready || (this.reading && !tracks.length), known = !!this.ways || this.noWays;
    const last = tracks[0] && tracks[0].visits[tracks[0].visits.length - 1], note = (s, more = "") => `<p class="ovs${more}">${s}</p>`;
    const first = this.silent ? T("Home Assistant is not responding") : this.past ? T("The way is shown only for now, not back in time.") : last ? T("Latest motion: {a}", { a: last.sensor.name }) : waits ? T("Reading the history …") : list.length ? T("No motion in the latest {n} minutes.", { n: this.back }) : homeless ? T("No motion sensor has a place in the house.") : T("This home has no motion sensor.");
    const trail = (x, i) => (several ? `<p class="ovs"><b>${T("Trail {n}", { n: i + 1 })}</b></p>` : "") + `<ul>${rowsOf(x).map((r) => `<li><b>${esc(timeOf(h, r))}</b> ${esc(r.name)}${r.lost && known ? ` <span class="kat">${T("no known way from the one before")}</span>` : ""}</li>`).join("")}</ul>`;
    this.paint(icon("motion") + `<span class="ovt"><b>${first}</b>${last ? " · " + esc(clock(h, last.last)) : ""}</span>` +
      (list.length ? `<span class="ovk" role="group" aria-label="${T("How far back")}">${BACK.map((n) => `<button type="button" data-act="back" data-i="${n}" aria-pressed="${n === this.back}">${T("{n} min", { n })}</button>`).join("")}</span>` : "") +
      (tracks.length && !low && this.k._displayMode !== 1 ? `<span class="ovk"><button type="button" data-act="open">${T("Show the way indoors")}</button></span>` : "") +
      (several ? note(T("Sensors far apart reacted at almost the same time. It can be several people, or an animal.")) : "") +
      (tracks.length ? `<details class="ovlista"${this.unfolded ? " open" : ""}><summary>${T("In which order")}</summary>${tracks.map(trail).join("")}${this.more ? note(T("Only the latest {n} reactions are shown.", { n: LATEST })) : ""}${low ? note(T("With low picture quality there are only the words.")) : tracks.length > MOST ? note(T("The picture shows at most {n} trails.", { n: MOST })) : ""}</details>` : "") +
      (this.failed ? note(T("The history could not be read. What happens from now on is shown.")) : "") + (homeless ? note(T("Motion sensors without a place in the house: {n}. Place their symbols under Devices.", { n: homeless })) : "") +
      note(T("The sensors cannot tell people apart. Nothing is saved, and the layer is off the next time you open the page."), " ovmer"));
  }
  tap(b) { const { act, i } = b.dataset; if (act === "open") this.k.show("inomhus"); else if (act === "back" && BACK.includes(+i)) { this.back = +i; this.draw(); } }
}
