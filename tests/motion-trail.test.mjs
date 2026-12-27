// The layer "The way through the house" (fn/motion-trail.js): the order in which the motion sensors reacted, through doors and stairs, and the same in words. Only for administrators, never in the screensaver, nothing is asked for while it is off, and nobody is ever named.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
class El {
  constructor() { this.html = ""; this.dataset = {}; this.style = {}; this.on = {}; }
  set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
  setAttribute() {} append() {} addEventListener(n, f) { this.on[n] = f; } contains() { return true; } querySelectorAll() { return []; } getContext() { return null; }
}
globalThis.document = { createElement: () => new El(), hidden: false, addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", at = (f) => import(web + f), { THREE } = await at("overview.js"), { demoSource } = await at("datasource/demo.js"), { buildHouseEverything, readPlan } = await at("fn/planbuild.js"), W = await at("fn/walk.js");
const { default: MotionTrail, ID, LATEST, REACH, WALK, along, lookOf, may, reactions, rowsOf, sensorsOf, stepOf, tracksOf, waysOf } = await at("fn/motion-trail.js"), { MOST } = await at("fn/trail-picture.js"), { FLOW_MS } = await at("fn/network-visual.js"), { roomAt } = await at("fn/room-at.js");
const raw = readFileSync(new URL(web + "demo_homes/show-home.json", import.meta.url), "utf8"), kit = await at("fn/kit.js"), items = await (await demoSource({ plan: JSON.parse(raw), planName: "show-home", language: "en", permanent: false })).readOut("sg_foremal"); await kit.templates(items);
const house = kit.layerOn(await buildHouseEverything(await readPlan(JSON.parse(raw)), {}), items).d, wait = (n = 5) => new Promise((r) => setTimeout(r, n)), MIN = 60e3;
const WHERE = Object.fromEntries(Object.values(items).filter((x) => x.type === "motionSensor").map((x) => [x.entity.match(/demo_(\w+)_motion/)[1], [x.x, x.y, x.z]]));   // the four of the show home: the hall, the kitchen and the laundry, and the landing upstairs

const nets = new Map(), quickly = { ...W, networkFor: (d, ...a) => { if (!nets.has(d)) nets.set(d, W.networkFor(d, ...a)); return nets.get(d); } };   // the squares of the show home are counted once

/** A home with these motion sensors: { name: { at: [x, y, z] | null, on: [[minutes ago, minutes long]], state, cls, dev, entry, rows } }. rows: what the history says instead, [[minutes ago, state]]. */
function home(sensors, more = {}) {
  const now = Date.now(), S = { "sun.sun": { state: "above_horizon", attributes: {}, last_changed: new Date(now - 864e5).toISOString() } }, entities = {}, tied = {}, rows = {}, asked = [], msgs = [], made = [];
  for (const [n, x] of Object.entries(sensors)) {
    const id = x.ent || `binary_sensor.${n}`, l = x.rows ? x.rows.map(([m, s]) => [now - m * MIN, s]) : [[now - 90 * MIN, "off"], ...(x.on || []).flatMap(([m, long = 0.5]) => [[now - m * MIN, "on"], ...(m - long > 0 ? [[now - (m - long) * MIN, "off"]] : [])])], last = l[l.length - 1] || [now - 90 * MIN, "off"];
    rows[id] = l; S[id] = { entity_id: id, state: x.state || last[1], attributes: { friendly_name: x.name || n, device_class: x.cls || "motion" }, last_changed: new Date(last[0]).toISOString() };
    entities[id] = { entity_id: id, device_id: x.dev || "dev_" + n, ...x.entry }; const p = x.at === undefined ? WHERE[n] : x.at; if (p) tied[id] = new THREE.Vector3(...p);
  }
  const history = (m) => Object.fromEntries(m.entity_ids.map((id) => { const from = Date.parse(m.start_time), before = rows[id].filter(([t]) => t <= from).pop(); return [id, [...(before ? [{ s: before[1], lu: from / 1000 }] : []), ...rows[id].filter(([t]) => t > from).map(([t, s]) => ({ s, lu: t / 1000 }))]]; }).filter(([, l]) => l.length));
  const h = { language: "en", locale: { language: "en", time_format: "24" }, config: { time_zone: "Europe/Stockholm", state: "RUNNING", unit_system: {} }, states: S, entities, devices: {}, areas: {}, user: { id: "u", is_admin: true }, connected: true, callWS: async (m) => { asked.push(m); return history(m); } };
  const taken = new Map(), did = [], k = { _data: house, _fmStorage: items, _hass: h, _hassLive: h, _config: {}, _scen: new THREE.Scene(), _q: "high", _displayMode: 1, _storey: null, _entConn: {}, _entAnchor: () => tied, _withoutMotion: () => false, _drawNow() {}, isAdmin() { return this._hassLive.user.is_admin; }, _message: (t) => t && msgs.push(t),
    _ovRow: (id) => { made.push(id); const e = new El(); taken.set(id, e); return e; }, _ovTakeAway: (id) => taken.delete(id), show: (m) => did.push(m), shadowRoot: { activeElement: null }, _control: { timeTravel: () => false }, _readOut: async () => ({}), _fn: { limited: () => false, only: () => false, activeOnes: new Map(), assign: async (id, on) => did.push([id, on]) }, ...more };
  return { k, h, asked, msgs, did, made, rows: taken, now };
}
async function layer(sensors, more, before, real) {
  const x = home(sensors, more); if (before) before(x); const l = new MotionTrail(); let asked = 0; if (!real) Object.defineProperty(l, "W", { get: () => (asked++, quickly) }); l.start({ card: x.k }); for (let i = 0; i < 100 && !l.halted && !(l.ready && !l.reading && !l.loading && l.beats === undefined && i > 4 && (!l.tracks.length || l.ways || l.noWays)); i++) await wait();
  const get = (n) => x.k._scen.getObjectByName(n), count = (n) => { const m = get(n); if (!m) return 0; m.onBeforeRender({ getSize: (v) => v.set(800, 600), getPixelRatio: () => 1 }); return m.geometry.drawRange.count; };
  return { ...x, l, get, count, ways: () => asked, html: () => l.indoor.html, text: () => l.indoor.html.replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), draws: () => { let n = 0; x.k._scen.traverseVisible((o) => { if (o.isMesh || o.isPoints) n++; }); return n; },
    turn(change) { const h = { ...x.k._hassLive, states: { ...x.k._hassLive.states } }; change(h.states, h); x.k._hass = x.k._hassLive = h; l.update(h, true); }, order: () => l.tracks.map((t) => t.visits.map((v) => v.sensor.id.slice(14))), click: (act, i) => l.row.on.click({ target: { closest: () => ({ dataset: { act, i } }) } }) };
}
const see = async (sensors, f, more, before) => { const x = await layer(sensors, more, before); try { return await f(x); } finally { x.l.stop(); } };
const walk = { hall: { on: [[9]] }, kitchen: { on: [[8]] }, laundry: { on: [[6]] } };   // one person, a minute or two between the rooms

// ---------- who may see it ----------
const ROLES = [
  ["an administrator", {}, true], ["somebody who is no administrator", { user: { id: "u", is_admin: false } }, false], ["nobody that is known", { user: null }, false],
  ["a child", { fn: { limited: () => true, profile: () => "barn" } }, false], ["a babysitter", { fn: { limited: () => true, profile: () => "barnvakt" } }, false], ["a screen that only shows", { fn: { only: () => true } }, false],
  ["a guest is at home and the account is of nobody in the home", { guest: true }, false], ["a guest is at home and the account is of somebody in the home", { guest: true, person: true }, true], ["a fixed panel on the wall", { config: { panel: "wall" } }, false],
  ["the screensaver", { rest: { idling: true } }, false], ["the screen that has gone back to its start view", { idle: true }, false],
];
const as = (o) => (x) => {
  if ("user" in o) x.h.user = o.user; if (o.user === null) x.k.isAdmin = () => false; Object.assign(x.k._fn, o.fn); if (o.config) x.k._config = o.config; if (o.rest) x.k._rest = o.rest; if (o.idle) x.k._fn.activeOnes.set("idle", { idling: true });
  if (o.guest) x.h.states["input_boolean.guest_mode"] = { entity_id: "input_boolean.guest_mode", state: "on", attributes: { friendly_name: "Guest mode" } }; if (o.person) x.h.states["person.a"] = { state: "home", attributes: { user_id: "u" } };
};
for (const [who, o, want] of ROLES) test(`${who}: ${want ? "has it" : "never has it, and nothing is asked for"}`, () => see(walk, (x) => {
  assert.equal(may(x.k), want); assert.deepEqual([x.asked.length > 0, x.rows.size, x.draws() > 0], [want, want ? 1 : 0, want]); assert.deepEqual([x.did, x.made.length], [want ? [] : [[ID, false]], want ? 1 : 0]);
}, {}, as(o)));
for (const [who, o, want] of ROLES) if (!want) test(`it is on when it becomes ${who}: gone at once, and it has to be chosen again`, () => see(walk, (x) => {
  assert.ok(x.draws()); as(o)({ ...x, h: x.k._hassLive }); x.l.update(x.k._hass); assert.deepEqual([x.k._scen.children.length, x.rows.size, x.l.log, x.l.tracks.length, x.did], [0, 0, null, 0, [[ID, false]]]);
  x.k._rest = null; x.l.update(x.k._hass, true); x.l.look(); x.l.displayMode(); assert.deepEqual([x.k._scen.children.length, x.did.length], [0, 1]);
}));
test("the screensaver over the page, and a screen where no message comes: it is seen within seconds", () => see(walk, (x) => { globalThis.__windowlitSaver = { showing: true }; try { x.l.look(); assert.deepEqual([x.l.halted, x.rows.size], [true, 0]); } finally { delete globalThis.__windowlitSaver; } }));
test("an administrator on such a screen is told why it goes off, and nobody else is", async () => { await see(walk, (x) => assert.match(x.msgs.join(), /not shown on this screen/), {}, as({ config: { panel: "wall" } })); await see(walk, (x) => assert.deepEqual(x.msgs, []), {}, as({ user: { is_admin: false } })); await see(walk, (x) => assert.deepEqual(x.msgs, []), {}, as({ rest: { idling: true } })); });
test("the file with the ways is fetched when there is something to find a way between", async () => { const x = await layer(walk, {}, null, true); assert.equal(x.l.W.road, W.road); assert.ok(x.count("motion_arrows") > 0); x.l.stop(); });
test("off: nothing is asked for, nothing listens and nothing is left, also when the answer comes after it", async () => {
  const x = home(walk), l = new MotionTrail(); let give; x.h.callWS = (m) => { x.asked.push(m); return new Promise((r) => (give = r)); }; assert.equal(x.asked.length, 0); l.start({ card: x.k }); await wait(); assert.equal(x.asked.length, 1); l.stop(); give({ "binary_sensor.hall": [{ s: "on", lu: Date.now() / 1000 - 60 }] }); await wait();
  l.update(x.h, true); l.displayMode(); l.look(); assert.deepEqual([x.k._scen.children.length, x.rows.size, l.log, x.asked.length, l.arrows.timer, l.beat._destroyed], [0, 0, null, 1, 0, true]); l.stop();
});
test("the history is asked for once, for an hour, only for the sensors with a place, and is saved nowhere", async () => {
  const kept = []; const was = globalThis.localStorage; globalThis.localStorage = { ...was, setItem: (...a) => kept.push(a) };
  try { await see({ ...walk, lost: { at: null, on: [[3]] } }, async (x) => { x.click("back", "60"); x.click("back", "5"); x.turn(() => {}); await wait(); assert.equal(x.asked.length, 1); const m = x.asked[0]; assert.deepEqual(m.entity_ids.toSorted(), ["binary_sensor.hall", "binary_sensor.kitchen", "binary_sensor.laundry"]); assert.ok(Math.abs(Date.parse(m.end_time) - Date.parse(m.start_time) - 61 * MIN) < 1000); }); } finally { globalThis.localStorage = was; }
  assert.deepEqual(kept, []);
});

// ---------- the order, and how far back ----------
test("one trail in the order the sensors reacted, and the same in words with the clock of the home", () => see(walk, (x) => {
  assert.deepEqual(x.order(), [["hall", "kitchen", "laundry"]]); const t = (m) => new Date(x.now - m * MIN).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Stockholm" });
  assert.match(x.text(), new RegExp(`Latest motion: Laundry · ${t(6)}.*In which order ${t(9)} Hall ${t(8)} Kitchen ${t(6)} Laundry`)); assert.doesNotMatch(x.text(), /several people|Trail 1/); assert.match(x.text(), /cannot tell people apart. Nothing is saved/);
  x.k._hass = { ...x.k._hass, config: { ...x.k._hass.config, time_zone: "America/New_York" } }; x.l.write(); assert.match(x.text(), new RegExp(new Date(x.now - 6 * MIN).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit", timeZone: "America/New_York" })));
}));
test("5, 15 or 60 minutes", () => see({ hall: { on: [[50], [9]] }, kitchen: { on: [[30], [3]] } }, (x) => {
  assert.deepEqual(x.order(), [["hall", "kitchen"]]); assert.match(x.html(), /data-i="15" aria-pressed="true"/); x.click("back", "60"); assert.deepEqual(x.order(), [["hall", "kitchen", "hall", "kitchen"]]); assert.match(x.html(), /data-i="60" aria-pressed="true"/); assert.match(x.html(), /data-i="15" aria-pressed="false"/);
  x.click("back", "5"); assert.deepEqual(x.order(), [["kitchen"]]); x.click("back", "7"); assert.equal(x.l.back, 5);
}));
test("two sensors in one room are one row, and a point that is passed again is as new as the last time", () => see({ hall: { on: [[14.5]] }, other: { at: [WHERE.hall[0], 2.1, WHERE.hall[2] + 1], on: [[14]] }, kitchen: { on: [[8]] }, laundry: { on: [[4]] } }, (x) => {
  assert.deepEqual(x.order(), [["hall", "other", "kitchen", "laundry"]]); assert.deepEqual(rowsOf(x.l.tracks[0]).map((r) => r.name), ["Hall", "Kitchen", "Laundry"]); x.turn((S) => { S["binary_sensor.hall"] = { ...S["binary_sensor.hall"], state: "on", last_changed: new Date().toISOString() }; });
  const spots = x.l.arrows.part().list.filter((q) => q.spot), of = (n) => spots.find((q) => q.key.endsWith(n)); assert.equal(spots.length, 4); assert.deepEqual([of("hall").step, of("hall").first, of("other").step], [0, true, 3]);
}));
test("many rooms in turn: every part of the way is in the picture", () => see({ hall: { on: [[14, 0.2], [12, 0.2], [10, 0.2], [8, 0.2], [6, 0.2]] }, kitchen: { on: [[13, 0.2], [11, 0.2], [9, 0.2], [7, 0.2], [5, 0.2]] } }, (x) => { assert.equal(x.order()[0].length, 10); assert.equal(x.l.arrows.part().list.filter((q) => !q.spot).length, 9); }));
test("a room again and again is one row from the first to the last", () => see({ hall: { on: [[9], [7], [5]] }, kitchen: { on: [[2]] } }, (x) => { const r = rowsOf(x.l.tracks[0]); assert.deepEqual(r.map((q) => [q.name, Math.round((x.now - q.from) / MIN), Math.round((x.now - q.to) / MIN)]), [["Hall", 9, 5], ["Kitchen", 2, 2]]); assert.match(x.text(), /\d\d:\d\d–\d\d:\d\d Hall/); }));
test("what happens while it is on goes on from there, and a dot runs along the new part", () => see(walk, (x) => {
  x.l.arrows.since -= FLOW_MS; x.l.arrows.step(); assert.equal(x.l.arrows.runs(), false); x.turn((S) => { S["binary_sensor.hall"] = { ...S["binary_sensor.hall"], state: "on", last_changed: new Date().toISOString() }; });
  assert.deepEqual(x.order(), [["hall", "kitchen", "laundry", "hall"]]); assert.equal(x.l.arrows.runs(), true); assert.equal(x.asked.length, 1); x.turn((S) => { S["binary_sensor.hall"] = { ...S["binary_sensor.hall"], attributes: { ...S["binary_sensor.hall"].attributes, battery: 4 } }; }); assert.equal(x.order()[0].length, 4);
}));
test("a change that comes and goes between two redraws is not missed", () => see(walk, (x) => {
  const say = (s, ago) => { const h = x.k._hassLive, id = "binary_sensor.hall", n = { ...h, states: { ...h.states, [id]: { ...h.states[id], state: s, last_changed: new Date(Date.now() - ago).toISOString() } } }; x.k._hass = x.k._hassLive = n; x.l.update(n); }; say("on", 40); say("off", 20); x.l.update(null, true); assert.equal(x.order()[0].at(-1), "hall");
}));

// ---------- what is no motion ----------
test("a restart, a sensor that did not answer, and one that is on all the time are no motion", async () => {
  const none = async (o, more, before) => see({ hall: o }, (x) => { x.click("back", "60"); assert.deepEqual(x.order(), []); assert.match(x.text(), /No motion in the latest 60 minutes/); }, more, before);
  await none({ rows: [[90, "off"], [10, "unavailable"], [9, "on"]] }); await none({ rows: [[90, "off"], [40, "unknown"], [20, "on"], [19, "off"]] }); await none({ rows: [[90, "on"]] }); await none({ rows: [[90, "on"], [30, "unavailable"], [29, "on"]] }); await none({ rows: [], state: "on" });
  await none({ rows: [[90, "off"], [20, "on"], [19, "off"]] }, {}, (x) => { for (let i = 0; i < 9; i++) x.h.states["sensor.s" + i] = { state: "1", attributes: {}, last_changed: new Date(x.now - 20.5 * MIN).toISOString() }; x.h.states["sun.sun"].last_changed = new Date(x.now - 20.5 * MIN).toISOString(); });   // Home Assistant started just before: the sensor only says how it is
  await see({ hall: { rows: [[90, "off"], [30, "unavailable"], [29, "off"], [10, "on"], [9, "off"]] } }, (x) => assert.deepEqual(x.order(), [["hall"]]));   // it answered again, and then somebody came
});
test("Home Assistant goes away while the layer is on: it is said, and the history is asked for again", () => see(walk, async (x) => {
  const h = x.k._hassLive; x.k._hass = x.k._hassLive = { ...h, connected: false }; x.l.update(null, true); assert.match(x.text(), /Home Assistant is not responding/); assert.equal(x.draws(), 0); x.k._hass = x.k._hassLive = h; x.l.update(null, true); await wait(20); assert.equal(x.asked.length, 2); assert.deepEqual(x.order(), [["hall", "kitchen", "laundry"]]);
}));
test("the history cannot be read: it is said, and what happens from now on is shown", () => see(walk, (x) => {
  assert.deepEqual(x.order(), []); assert.match(x.text(), /history could not be read/); x.turn((S) => { S["binary_sensor.kitchen"] = { ...S["binary_sensor.kitchen"], state: "on", last_changed: new Date().toISOString() }; }); assert.deepEqual(x.order(), [["kitchen"]]);
}, {}, (x) => { x.h.callWS = async (m) => { x.asked.push(m); throw new Error("no"); }; }));
test("back in time it shows nothing, for it is only about now", () => see(walk, (x) => { x.k._control.timeTravel = () => true; x.l.update(null, true); assert.equal(x.draws(), 0); assert.match(x.text(), /only for now, not back in time/); }));

test("on since before the hour is nothing, and what came before a restart still counts", () => {
  const now = Date.now(), of = (l, start) => reactions({ states: { "binary_sensor.a": { state: l.at(-1)[1], last_changed: new Date(now - l.at(-1)[0] * MIN).toISOString() } } }, { ents: ["binary_sensor.a"] }, new Map([["binary_sensor.a", l.map(([m, s]) => ({ t: now - m * MIN, s }))]]), now, start === undefined ? undefined : now - start * MIN).map((t) => Math.round((now - t) / MIN));
  assert.deepEqual(of([[90, "on"], [2, "off"]]), []); assert.deepEqual(of([[90, "off"], [40, "on"], [39, "off"], [20, "on"], [19, "off"], [5, "on"]]), [40, 20, 5]); assert.deepEqual(of([[90, "off"], [40, "on"], [39, "off"], [20, "on"], [19, "off"], [5, "on"]], 19), [40, 5]); assert.deepEqual(of([[90, "off"], [0, "on"]]), [0]);
});

// ---------- the sensors ----------
test("only sensors with a place: a thing in the drawing or a symbol somebody has put there, and the panel counts the others", async () => {
  const x = home({ hall: {}, own: { at: null }, region: { at: null, entry: { area_id: "hall" } } }), r = sensorsOf(x.k, x.h, { "binary_sensor.own": [WHERE.kitchen[0], WHERE.kitchen[2], { h: 2, modeKey: "own" }] }); assert.deepEqual([r.list.map((s) => [s.id.slice(14), s.name, s.storey]), r.homeless], [[["hall", "Hall", 0], ["own", "Kitchen", 0]], 1]);
  await see({ hall: { on: [[3]] }, lost: { at: null, on: [[2]] } }, (y) => { assert.deepEqual(y.order(), [["hall"]]); assert.match(y.text(), /without a place in the house: 1/); });
});
test("a hidden one, a phone, and the parts of one device", () => {
  const r = (s, more) => { const x = home(s, more), q = sensorsOf(x.k, x.h, {}); return [q.list.map((y) => y.ents.map((e) => e.slice(14)).join("+")), q.homeless]; };
  assert.deepEqual(r({ hall: { entry: { hidden: true } } }), [[], 0]); assert.deepEqual(r({ hall: {} }, { _isHidden: (kind, id) => kind === "ent" && id === "binary_sensor.hall" }), [[], 0]); assert.deepEqual(r({ hall: { dev: "p" }, x: { ent: "device_tracker.phone", dev: "p", at: null } }), [[], 0]); assert.deepEqual(r({ hall: { cls: "door" } }), [[], 0]);
  assert.deepEqual(r({ hall: { dev: "a" }, there: { dev: "a", cls: "presence", at: null } }), [["hall+there"], 0]); assert.deepEqual(r({ hall: { dev: "a" }, zone: { dev: "a", at: null } }), [["hall"], 0]); assert.deepEqual(r({ hall: { dev: "a" }, kitchen: { dev: "a" } }), [["hall", "kitchen"], 0]);
  assert.deepEqual(r({ hall: { entry: { entity_category: "diagnostic" } } }), [[], 0]); assert.deepEqual(r({ hall: { dev: "v", cls: "moving" }, v: { ent: "vacuum.v", dev: "v", at: null } }), [[], 0]); assert.deepEqual(r({ hall: { dev: "a" }, twin: { dev: "a", at: WHERE.hall } }), [["hall+twin"], 0]);
  assert.deepEqual(r({ hall: { dev: "a" }, kitchen: { dev: "a", cls: "presence" }, third: { dev: "a", cls: "occupancy", at: null } }), [["hall", "kitchen"], 0]);
  assert.deepEqual(r({ yard: { dev: "c", at: null }, cam: { ent: "camera.yard", dev: "c", at: null } }), [[], 0]);
});
test("a home without a motion sensor, one without a place, and one where nothing moved", async () => {
  for (const [s, want, asked] of [[{}, /This home has no motion sensor/, 0], [{ hall: { at: null, on: [[2]] } }, /No motion sensor has a place in the house/, 0], [{ hall: {} }, /No motion in the latest 15 minutes/, 1]]) await see(s, (x) => { assert.match(x.text(), want); assert.deepEqual([x.draws(), x.asked.length, x.ways()], [0, asked, 0]); assert.equal(/How far back/.test(x.html()), asked === 1); });
});

// ---------- the way ----------
const ways = waysOf(quickly, { _data: house, _fmStorage: items }), sensor = (id, p = WHERE[id]) => { const v = new THREE.Vector3(...p), room = roomAt(house.room, v.x, v.z, { y: v.y }) || null; return { id, ents: [id], at: v, room, storey: room ? room.storey || 0 : 0, name: room ? room.nameLabel : id }; }, A = Object.fromEntries(Object.keys(WHERE).map((n) => [n, sensor(n)]));
test("the way goes through the doors and never through a wall", () => {
  const { N } = W.networkFor(house, W.limits(house), { ...house.planItems, ...items }), free = (q, s) => !N.interlock[s * N.P + N.iz(q.z) * N.W + N.ix(q.x)];
  for (const [a, b] of [["hall", "kitchen"], ["kitchen", "laundry"], ["hall", "laundry"]]) {
    const w = ways.get(A[a], A[b]), [part] = w.parts; assert.equal(w.parts.length, 1); assert.ok(w.m >= Math.hypot(part.p.at(-1).x - part.p[0].x, part.p.at(-1).z - part.p[0].z) - 1e-6); assert.deepEqual([roomAt(house.room, part.p[0].x, part.p[0].z, { storey: 0 }).id, roomAt(house.room, part.p.at(-1).x, part.p.at(-1).z, { storey: 0 }).id], [A[a].room.id, A[b].room.id]);
    assert.ok(part.p[0].y < 0.5 && part.p.at(-1).y < 0.5, 'on the floor and not up on the stair');
    let blocked = 0; for (let m = 0; m <= w.m; m += 0.05) if (!free(along(part.p, m), 0)) blocked++; assert.ok(blocked / (w.m / 0.05) < 0.03, `${a} ${b}: ${blocked}`);   // a corner may touch the edge of a square
    const back = ways.get(A[b], A[a]); assert.equal(back.m, w.m); assert.ok(back.parts[0].p[0].equals(part.p.at(-1)));
  }
  assert.ok(ways.get(A.kitchen, A.laundry).m > A.kitchen.at.distanceTo(A.laundry.at) * 0.9);
});
test("a sensor by the stair has its point on the floor, one in the wall has it in its own room, and one in a closed corner has it where one can walk", () => {
  const by = sensor("by", [8.4, 2.1, -3]); assert.equal(by.room.id, "hall"); assert.ok(ways.spot(by).y < 0.5, ways.spot(by).y); assert.ok(ways.spot(A.landing).y > 2);
  const N = { W: 9, H: 1, P: 9, levels: 1, gx0: 0, gz0: 0, floor: new Float32Array(9), interlock: Uint8Array.from([0, 0, 0, 1, 0, 0, 0, 0, 0]), ground0: 0, up: new Uint8Array(9), ix: (x) => Math.floor(x * 10 + 1e-6), iz: () => 0 }, one = { id: "one", box: [0, 0, 0.6, 0.1], poly: [[0, 0], [0.4, 0], [0.4, 0.1], [0, 0.1]] }, two = { id: "two", box: [0.4, 0, 0.9, 0.1], poly: [[0.4, 0], [0.9, 0], [0.9, 0.1], [0.4, 0.1]] };
  const at = (main) => waysOf({ ...W, networkFor: () => ({ N, main: Uint8Array.from(main) }), layerOf: () => 0 }, { _data: { room: [one, two] } }).spot({ id: "s", room: one, storey: 0, at: new THREE.Vector3(0.39, 0, 0.05) }).x.toFixed(2); assert.equal(at([1, 1, 1, 1, 1, 1, 1, 1, 1]), "0.25"); assert.equal(at([1, 0, 0, 0, 1, 1, 1, 1, 1]), "0.05");
});
test("a way that hops between the floors on a stair stays on its own, and one that goes up does not", () => {
  const N = { W: 6, H: 1, P: 6, levels: 2, gx0: 0, gz0: 0, floor: new Float32Array(12), interlock: new Uint8Array(12), up: Uint8Array.from([0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]), ground0: 0, ix: (x) => Math.floor(x * 10 + 1e-6), iz: () => 0 }, rooms = [{ id: "a", box: [0, 0, 0.1, 0.1] }, { id: "b", box: [0.5, 0, 0.6, 0.1] }, { id: "c", storey: 1, box: [0.5, 0, 0.6, 0.1] }];
  const go = (l, to) => waysOf({ ...W, networkFor: () => ({ N, main: new Uint8Array(12).fill(1) }), layerOf: (n, r) => r.storey || 0, road: () => l }, { _data: { room: rooms } }).get({ id: "1", room: rooms[0], storey: 0, at: new THREE.Vector3(0.05, 0, 0.05) }, { id: "2", room: rooms[to], storey: rooms[to].storey || 0, at: new THREE.Vector3(0.55, 0, 0.05) }).parts.map((p) => p.storey);
  assert.deepEqual(go([0, 1, 8, 9, 4, 5], 1), [0]); assert.deepEqual(go([0, 1, 2, 9, 10, 11], 2), [0, 1]); assert.deepEqual(go([0, 1, 8, 9], 2), [0, 1]); assert.deepEqual(go([0, 1, 7, 8, 9, 4, 5], 1), [0, 1, 0]);
});
test("a floor without a stair: the points and no line, and two floors at the same moment are two trails", () => {
  const no = waysOf({ ...W, networkFor: (...a) => { const r = quickly.networkFor(...a), up = new Uint8Array(r.N.up.length); return { N: { ...r.N, up, out: new Uint8Array(up.length) }, main: W.reachable({ ...r.N, up, out: new Uint8Array(up.length) }, r.main.indexOf(1)) }; } }, { _data: house, _fmStorage: items }), w = no.get(A.hall, A.landing), go = (s) => tracksOf([{ sensor: A.hall, t: 0 }, { sensor: A.landing, t: s * 1000 }], no.get).length;
  assert.equal(w.parts, null); assert.ok(w.m > REACH); assert.deepEqual([go(0.5), go(60)], [2, 1]);
});
test("two floors: the way takes the stairs, each floor has its own part, and they meet", () => {
  const w = ways.get(A.hall, A.landing); assert.deepEqual(w.parts.map((p) => p.storey), [0, 1]); const [a, b] = w.parts, up = b.p[0], from = a.p.at(-1); assert.ok(Math.hypot(up.x - from.x, up.z - from.z) < 0.2 && Math.abs(up.y - from.y) < 0.6, `${from.toArray()} ${up.toArray()}`); assert.ok(b.p.at(-1).y > 2 && a.p[0].y < 0.5); assert.deepEqual(ways.get(A.landing, A.hall).parts.map((p) => p.storey), [1, 0]);
});
test("in the picture of two floors each shows its own part and its own points", () => see({ hall: { on: [[9]] }, kitchen: { on: [[8]] }, landing: { on: [[5]] } }, (x) => {
  assert.deepEqual(x.order(), [["hall", "kitchen", "landing"]]); const down = x.count("motion_arrows"), spots = x.count("motion_spots"); x.k._storey = 1; const up = x.count("motion_arrows"); assert.ok(down > up && up > 0); assert.deepEqual([spots, x.count("motion_spots"), x.get("motion_spots").geometry.drawRange.start], [2, 1, 2]); assert.match(x.text(), /Landing/);
}));
test("no way between the rooms: the points are there and no line, and the words say it", () => {
  const far = [-30, 1, -30];   // outside what one can walk on
  return see({ hall: { on: [[9]] }, shed: { at: far, on: [[5]], name: "Shed" } }, (x) => { assert.deepEqual(x.order(), [["hall", "shed"]]); assert.equal(x.l.tracks[0].visits[1].way.parts, null); assert.deepEqual([x.get("motion_arrows"), x.count("motion_spots")], [undefined, 2]); assert.match(x.text(), /Shed no known way from the one before/); });
});
test("a room that is closed all round has no way out", () => {
  const rooms = [{ id: 'one', box: [0, 0, 0.41, 0.1] }, { id: 'two', box: [0.5, 0, 0.9, 0.1] }], N = { W: 9, H: 1, P: 9, levels: 1, gx0: 0, gz0: 0, floor: new Float32Array(9), interlock: Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]), ground0: 0, ix: (x) => Math.floor(x * 10), iz: (z) => Math.floor(z * 10) }, main = Uint8Array.from([1, 1, 1, 1, 0, 0, 0, 0, 0]);
  const F = { ...W, networkFor: () => ({ N, main }), nearestReachable: (n, m, x) => (m[Math.floor(x * 10)] ? Math.floor(x * 10) : -1), nearestFree: (n, x) => Math.floor(x * 10), layerOf: () => 0 }, s = (id, x) => ({ id, at: new THREE.Vector3(x, 0, 0.05), room: rooms[x < 0.45 ? 0 : 1], storey: 0 }), w = waysOf(F, { _data: { room: rooms } });
  assert.equal(w.get(s("a", 0.05), s("b", 0.65)).parts, null); assert.equal(w.get(s("c", 0.55), s("d", 0.85)).parts.length, 1); assert.equal(w.get(s("a", 0.05), s("e", 0.35)).parts.length, 1); assert.equal(w.spot(s("a", 0.05)).x.toFixed(2), "0.05");
});

// ---------- more than one ----------
test("two rooms far apart at almost the same time: a trail of its own, and the panel says that it can be several or an animal", () => see({ kitchen: { on: [[8, 0.2], [6, 0.2]] }, landing: { on: [[7.98, 0.2], [5.98, 0.2]] } }, (x) => {
  assert.deepEqual(x.order().map((t) => [...new Set(t)]), [["landing"], ["kitchen"]]); assert.match(x.text(), /can be several people, or an animal/); assert.match(x.text(), /Trail 1 .*Landing.*Trail 2 .*Kitchen/); assert.deepEqual([x.get("motion_arrows"), x.count("motion_spots")], [undefined, 1]);
}));
test("near each other, or with time to walk, it is one trail; the nearest goes on", () => {
  const S = (id, x) => ({ id, at: new THREE.Vector3(x, 0, 0) }), a = S("a", 0), b = S("b", REACH - 0.1), c = S("c", 30), way = (p, q) => ({ m: p.at.distanceTo(q.at), parts: [] }), go = (...l) => tracksOf(l.map(([s, t]) => ({ sensor: s, t: t * 1000 })), way).map((x) => x.visits.map((v) => v.sensor.id).join(""));
  assert.deepEqual(go([a, 0], [b, 0]), ["ab"]); assert.deepEqual(go([a, 0], [c, 1]), ["c", "a"]); const s = (30 - REACH) / WALK; assert.deepEqual(go([a, 0], [c, s + 0.01]), ["ac"]); assert.deepEqual(go([a, 0], [c, s - 0.01]), ["c", "a"]);
  assert.deepEqual(go([a, 0], [c, 1], [b, 60]), ["ab", "c"]); assert.deepEqual(go([c, 0], [a, 1], [b, 60]), ["ab", "c"]); assert.deepEqual(go([a, 0], [c, 1], [a, 2], [c, 3]), ["c", "a"]); assert.deepEqual(go([c, 3], [a, 0], [b, 1]), ["c", "ab"]);
  const round = (p, q) => ({ m: 25, parts: [] }); assert.equal(tracksOf([{ sensor: a, t: 0 }, { sensor: b, t: 1000 }], round).length, 2);   // near as the crow flies, but far to walk
});
test("nobody is ever named: not who is home, and not who is signed in", () => see(walk, (x) => { assert.doesNotMatch(x.html(), /Elsa/); }, {}, (x) => { x.h.user.name = "Elsa"; x.h.states["person.elsa"] = { state: "home", attributes: { friendly_name: "Elsa", user_id: "u" } }; }));

// ---------- the picture ----------
test("one draw call for the lines, one for the points and one for the dot, which stops after half a minute", () => see(walk, (x) => { assert.equal(x.draws(), 3); assert.equal(x.count("motion_spots"), 3); assert.ok(x.count("motion_arrows") > 0); x.l.arrows.since -= FLOW_MS; x.l.arrows.step(); assert.deepEqual([x.draws(), x.l.arrows.timer], [2, 0]); }));
test("only the latest part of a trail has a dot, and it runs along the way", () => see(walk, (x) => { const A = x.l.arrows, r = A.runners(A.part()); assert.deepEqual(r.map((q) => q.key.split("|")[1]), ["binary_sensor.kitchen>binary_sensor.laundry"]); assert.ok(A.at(r[0], 0).equals(r[0].p[0])); assert.ok(A.at(r[0], 1).distanceTo(r[0].p.at(-1)) < 1e-6); }));
test("reduced motion: a still line with an arrow", () => see(walk, (x) => { assert.deepEqual([x.draws(), x.l.arrows.timer], [2, 0]); const l = x.l.arrows.lines(x.l.arrows.part().list[0], false); assert.deepEqual([l.length, l.slice(1).every((q) => q.p.length === 2 && q.p[0].equals(l[1].p[0]))], [5, true]); }, { _withoutMotion: () => true }));
test("low picture quality: only the list", () => see(walk, (x) => { assert.deepEqual([x.draws(), x.l.arrows.timer], [0, 0]); assert.match(x.text(), /Hall.*Kitchen.*Laundry.*only the words/); }, { _q: "low" }));
test("from the outside there is a button that opens the house", () => see(walk, (x) => { assert.equal(x.draws(), 0); assert.match(x.html(), /Show the way indoors/); x.click("open"); assert.deepEqual(x.did, ["inomhus"]); x.k._displayMode = 1; x.l.displayMode(); assert.equal(x.draws(), 3); assert.doesNotMatch(x.html(), /Show the way/); }, { _displayMode: 0 }));
test("older parts are paler and thinner, and can still be seen", () => {
  const lum = (c) => { const [r, g, b] = new THREE.Color(c).toArray(); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, against = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05), l = [0, 1, 2, 3].map(lookOf);
  for (let i = 1; i < 4; i++) assert.ok(lum(l[i].color) < lum(l[i - 1].color) && l[i].px < l[i - 1].px); assert.ok(against(l[3].color, "#1c160c") >= 3, against(l[3].color, "#1c160c")); assert.ok(l[3].px >= 2); assert.deepEqual([0, 3, 4, 14.9, 99].map((m) => stepOf(0, m * MIN, 15)), [0, 0, 1, 3, 3]);
});
test("it fades as time goes without a word from Home Assistant, and the same again builds nothing anew", () => see(walk, (x) => {
  const m = x.get("motion_arrows"); x.l.update(null, true); assert.equal(x.get("motion_arrows"), m); const now = Date.now; Date.now = () => now() + 4 * MIN; try { for (let i = 0; i < 3; i++) x.l.look(); assert.notEqual(x.get("motion_arrows"), m); Date.now = () => now() + 7.5 * MIN; for (let i = 0; i < 3; i++) x.l.look(); assert.deepEqual(x.order(), [["laundry"]]); } finally { Date.now = now; }
}));
test("not more than six trails in the picture, and not more than sixty reactions", async () => {
  const S = Object.fromEntries(Array.from({ length: 8 }, (_, i) => ["s" + i, { at: [i * 40, 1, 200], on: [[5 + i * 0.001, 0.2]] }])); await see(S, (x) => { assert.equal(x.l.tracks.length, 8); assert.equal(x.count("motion_spots"), MOST); assert.match(x.text(), /at most 6 trails/); assert.match(x.text(), /Trail 8/); });
  await see({ hall: { on: Array.from({ length: 70 }, (_, i) => [58 - i * 0.8, 0.2]) }, kitchen: { on: [[58.5, 0.2]] } }, (x) => { x.click("back", "60"); assert.match(x.text(), new RegExp(`Only the latest ${LATEST} reactions`)); assert.deepEqual(x.order(), [["hall"]]); });
});
test("the words are safe", () => see({ hall: { at: [-30, 1, -30], name: "<b>x", on: [[2]] } }, (x) => { assert.doesNotMatch(x.html(), /<b>x/); assert.match(x.html(), /&lt;b&gt;x/); }));
test("the example home walks a round while somebody looks, and no longer", async () => { const asked = [], x = await layer(walk, { _sourceObj: { walk: (l) => asked.push(l && l.length) } }); assert.deepEqual(asked, [3]); x.l.stop(); x.l.stop(); assert.deepEqual(asked, [3, null]); });
