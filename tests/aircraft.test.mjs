// The layer "Aircraft" (fn/aircraft-data.js, fn/aircraft.js): where an aircraft is in the sky of the home, what the list of a sensor can hold, and what is drawn. Every flight is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class El {
  constructor(tag = "") { this.tag = tag; this.kids = []; this.dataset = {}; this.attr = {}; this.hidden = false; this.textContent = ""; this.parentNode = null; this.offsetWidth = 120; this.offsetHeight = 60; this.on = {}; const c = new Set(); this.classes = c;
    this.classList = { add: (...x) => x.forEach((v) => c.add(v)), remove: (...x) => x.forEach((v) => c.delete(v)), contains: (v) => c.has(v), toggle: (v, on = !c.has(v)) => { on ? c.add(v) : c.delete(v); return on; } }; this.style = { setProperty(k, v) { this[k] = v; } }; }
  set className(v) { this.classes.clear(); for (const x of v.split(" ")) this.classes.add(x); } get isConnected() { return true; }
  setAttribute(k, v) { this.attr[k] = v; } append(...x) { for (const e of x) { e.remove?.(); e.parentNode = this; this.kids.push(e); } } appendChild(x) { this.append(x); return x; } prepend(x) { x.remove(); x.parentNode = this; this.kids.unshift(x); } after(x) { this.parentNode.append(x); }
  remove() { if (this.parentNode) this.parentNode.kids = this.parentNode.kids.filter((e) => e !== this); this.parentNode = null; } addEventListener(n, f) { this.on[n] = f; } focus() {} getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0 }; } querySelector() { return null; } querySelectorAll() { return []; }
}
globalThis.document = { createElement: (n) => new El(n), hidden: false };
const web = "../custom_components/windowlit/www/windowlit/", { THREE } = await import(web + "overview.js"), D = await import(web + "fn/aircraft-data.js"), { default: Layer, dome, point } = await import(web + "fn/aircraft.js");
const { Aircraft, SOURCES, facts, homeAt, listIn, madeUp, moved, readOne, route, seen, sentence, title } = D, near = (a, b, by, why) => assert.ok(Math.abs(a - b) <= by, `${why || ""} ${a} is not ${b} ± ${by}`);
const HOME = { lat: 59, lon: 18, up: 0 }, T = Date.parse("2026-12-27T12:00:00Z"), KM = 1000;
// The clock stands still, so that a computer that is busy gives the same sky: it only goes when a test says so.
let clock = T; Date.now = () => clock; performance.now = () => 1000 + clock - T;
const later = (ms) => { clock += ms; return new Promise((r) => setTimeout(r, 1)); };
const flight = (o = {}) => ({ id: "f1", callsign: "EXA214", flight_number: "EX214", airline: "Example Air", aircraft_model: "Airbus A320", aircraft_registration: "XX-ABC", latitude: 59.2, longitude: 18, altitude: 33000, ground_speed: 450, heading: 90, on_ground: 0, airport_origin_city: "Paris", airport_destination_city: "Oslo", ...o });
const sensor = (flights, at = T, id = "sensor.whatever") => ({ entity_id: id, state: String(flights?.length ?? 0), attributes: { flights }, last_updated: new Date(at).toISOString() });
const sky = (flights, o = {}, now = T) => { const a = new Aircraft(); a.read([sensor(flights)], T); return a.sky(o.home || HOME, now, o); };

test("bearing: a known place in each direction", () => {
  for (const [lat, lon, az] of [[59.1, 18, 0], [59, 18.1, 90], [58.9, 18, 180], [59, 17.9, 270]]) { const v = seen(HOME, { lat, lon }, 10 * KM); near(Math.min(v.az, Math.abs(v.az - 360) + (az ? 999 : 0)), az, 0.06, `${lat} ${lon}`); }
  near(seen({ lat: 0, lon: 0, up: 0 }, { lat: 1, lon: 1 }, 0).az, 44.996, 0.001); near(seen({ lat: 51.507, lon: -0.128, up: 0 }, { lat: 40.713, lon: -74.006 }, 0).az, 288.33, 0.05, "from London to New York");
});
test("height above the horizon: straight up, 45 degrees, and behind the curve of the earth", () => {
  near(seen(HOME, HOME, 10 * KM).elev, 90, 1e-6); near(seen(HOME, HOME, 10 * KM).far, 10 * KM, 1e-3);
  const one = 180 / Math.PI / 6371008.8, v = seen(HOME, { lat: 59 + 10 * KM * one, lon: 18 }, 10 * KM); near(v.elev, 45, 0.1); near(v.far, 14142, 15);
  // the horizon of something h high is acos(R / (R + h)) away: 357 km at 10 km
  const edge = Math.acos(6371008.8 / (6371008.8 + 10 * KM)) * 180 / Math.PI; near(edge * 111.195, 356.8, 0.5); assert.ok(seen(HOME, { lat: 59 - edge + 0.02, lon: 18 }, 10 * KM).elev > 0); assert.ok(seen(HOME, { lat: 59 - edge - 0.02, lon: 18 }, 10 * KM).elev < 0);
  assert.ok(seen({ ...HOME, up: 2000 }, { lat: 59.1, lon: 18 }, 1500).elev < 0, "it flies lower than a home on a mountain");
});
test("on both sides of the date line", () => {
  const west = { lat: -17, lon: 179.95, up: 0 }, east = { lat: -17, lon: -179.95, up: 0 }, a = seen(west, east, 10 * KM), b = seen(east, west, 10 * KM);
  near(a.az, 90, 0.1); near(b.az, 270, 0.1); near(a.far, b.far, 1e-3); near(a.far, 14585, 60); near(a.elev, 43.2, 0.4);
  const over = moved({ lat: -17, lon: 179.99, course: 90 }, 5 * KM); assert.ok(over.lon < -179.9 && over.lon > -180, String(over.lon)); assert.ok(moved({ lat: -17, lon: -179.99, course: 270 }, 5 * KM).lon > 179.9);
  const l = sky([flight({ latitude: -17, longitude: 179.98, heading: 90 })], { home: east }, T + 20e3); near(l[0].az, 270, 1); near(l[0].far, Math.hypot(10058, 7443 - 4630), 60, "it has come 4.6 km nearer in 20 s");
});
test("between two reports it goes on along its course, and the line lies behind it", () => {
  const p = moved({ lat: 59, lon: 18, course: 0 }, 111.195 * KM); near(p.lat, 60, 1e-4); near(p.lon, 18, 1e-9);
  const [now] = sky([flight()]), [later] = sky([flight()], {}, T + 20e3); near(now.az, 0, 1e-6); const metres = 450 * 1852 / 3600 * 20, side = later.far * Math.cos(later.elev * Math.PI / 180) * Math.sin(later.az * Math.PI / 180); near(side, metres, 15);
  assert.equal(now.trail.length, 12); assert.ok(now.trail.every((v, i) => v.az > 180 && (!i || v.az < now.trail[i - 1].az)), "west of it, and further and further away");
  const [still] = sky([flight()], { still: true }, T + 20e3); near(still.az, 0, 1e-6);
});
test("not on the ground, not under the horizon, not without a course", () => {
  for (const o of [{ on_ground: 1 }, { on_ground: true }, { on_ground: "1" }, { altitude: 0 }, { latitude: 50 }, { heading: null }, { altitude: null }]) assert.equal(sky([flight(o)]).length, 0, JSON.stringify(o));
  assert.equal(sky([flight()]).length, 1); const a = new Aircraft(); a.read([sensor([flight()])], T); a.read([sensor([flight({ on_ground: 1 })], T + 20e3)], T + 20e3); assert.equal(a.known.size, 0, "it has landed: away at once");
});
test("an old place fades and goes, and a home that asks seldom has longer time", () => {
  const at = (s) => sky([flight()], {}, T + s * 1000)[0]?.strength; assert.deepEqual([at(0), at(45), at(60), at(75)], [1, 1, 0.5, undefined]);
  const a = new Aircraft(); for (let i = 0; i < 4; i++) a.read([sensor([flight({ longitude: 18 + i / 10 })], T + i * 60e3)], T + i * 60e3); assert.equal(a.strength(a.known.get("f1"), T + 180e3 + 100e3), 1); assert.equal(a.strength(a.known.get("f1"), T + 180e3 + 170e3), 0);
  const b = new Aircraft(); b.read([sensor([flight()])], T); b.read([sensor([flight()], T + 40e3)], T + 40e3); assert.equal(b.known.get("f1").at, T, "the same place once more is as old as it was");
  const c = new Aircraft(); c.read([sensor([flight()], T - 60e3)], T); assert.equal(c.strength(c.known.get("f1"), T), 0.5, "a list that was old when the card opened"); assert.equal(sky([flight()], {}, T - 5e3).length, 1);
});
test("a clock in Home Assistant that is wrong does not make them old", () => {
  for (const wrong of [-90e3, 90e3]) { const a = new Aircraft(); for (let i = 0; i < 3; i++) a.read([sensor([flight({ longitude: 18 + i / 50 })], T + i * 20e3 + wrong)], T + i * 20e3); assert.equal(a.known.get("f1").at, T + 40e3, String(wrong)); }
});
test("several lists: the newest place counts, also when the aircraft is in the list of the ones that have left", () => {
  const a = new Aircraft(), left = sensor([flight({ longitude: 17 })], T - 40e3, "sensor.b"); a.read([sensor([flight()]), left], T); assert.equal(a.known.size, 1); assert.equal(a.known.get("f1").lon, 18); a.read([sensor([flight({ longitude: 18.1 })], T + 20e3), left], T + 20e3); assert.equal(a.known.get("f1").lon, 18.1);
});
test("the source is known by what is in it, whatever it is called", () => {
  const s = (attributes) => ({ state: "1", attributes }); assert.ok(listIn(s({ flights: [flight()] }))); assert.ok(listIn(s({ traffic: [flight()] }))); assert.ok(SOURCES.state(s({ flights: [] })));
  for (const a of [undefined, {}, { flights: null }, { flights: "x" }, { flights: [{ callsign: "A", airport_city: "Oslo" }] }, { quakes: [{ latitude: 1, longitude: 2, magnitude: 3 }] }, { places: [{ latitude: 1, longitude: 2 }] }]) assert.equal(listIn(s(a)), null, JSON.stringify(a)); assert.equal(listIn(undefined), null);
});
test("empty, broken and a hundred", () => {
  assert.deepEqual(sky([]), []); assert.deepEqual(new Aircraft().sky(HOME), []); assert.deepEqual(sky([flight()], { home: undefined }).length, 1); const none = new Aircraft(); none.read([sensor([flight()])], T); assert.deepEqual(none.sky(null, T), []);
  const broken = [null, 7, "x", {}, [], flight({ id: null, callsign: "", flight_number: null, aircraft_registration: "N/A" }), flight({ id: "a", latitude: 91 }), flight({ id: "b", longitude: "east" }), flight({ id: "c", latitude: 0, longitude: 0 }), flight({ id: "d", altitude: "high" }), flight({ id: "e", altitude: Infinity }), flight({ id: "g", latitude: undefined })];
  assert.deepEqual(sky(broken), []); assert.equal(sky([...broken, flight()]).length, 1);
  const odd = sky([flight({ ground_speed: null })], {}, T + 20e3)[0]; near(odd.az, 0, 1e-6, "no speed: it stays where it was"); assert.deepEqual(odd.trail, []); assert.equal(readOne(flight({ heading: 360 })).course, 0);
  const many = sky(Array.from({ length: 100 }, (_, i) => flight({ id: "f" + i, latitude: 59 + (100 - i) / 100 }))); assert.deepEqual(many.map((x) => x.o.key), ["f99", "f98", "f97", "f96", "f95"]);
});
test("the place of the home: the drawing first, then Home Assistant, and none when nobody has said it", () => {
  const h = (latitude, longitude, elevation) => ({ config: { latitude, longitude, elevation } }); assert.deepEqual(homeAt(h(59, 18, 30)), { lat: 59, lon: 18, up: 30 }); assert.deepEqual(homeAt(h(59, 18), { surroundings: { geo: { lat: 1, lon: 2 } } }), { lat: 1, lon: 2, up: 0 });
  for (const x of [undefined, {}, h(0, 0), h(null, 18), h("x", 1)]) assert.equal(homeAt(x), null);
});
test("in words, in the units of the home, and what is unknown is left out", () => {
  const km = { language: "en", config: { unit_system: { length: "km" } } }, mi = { language: "en", config: { unit_system: { length: "mi" } } }, [x] = sky([flight()]);
  assert.equal(sentence(km, x), "Example Air, Paris to Oslo, altitude 10,100 m, 830 km/h, 24 km away to the north"); assert.equal(sentence(mi, x), "Example Air, Paris to Oslo, altitude 33,000 ft, 520 mph, 15 mi away to the north");
  assert.deepEqual(facts(km, x).map(([a]) => a), ["Route", "Flight", "Aircraft type", "Registration", "Altitude", "Speed", "Flies towards", "Distance"]); assert.equal(facts(km, x)[6][1], "east");
  const [y] = sky([{ id: "q", latitude: 59.2, longitude: 18, altitude: 33000, heading: 90, ground_speed: null, airline: null, callsign: "N/A", airport_origin_city: null, airport_destination_code_iata: "OSL" }]);
  assert.equal(title(km, y.o), "Aircraft"); assert.equal(route(km, y.o), "to OSL"); assert.deepEqual(facts(km, y).map(([a]) => a), ["Route", "Altitude", "Flies towards", "Distance"]); assert.doesNotMatch(sentence(km, y), /null|undefined|NaN|N\/A/);
});
test("the two of the example home are up at every hour, and come back as new ones", () => {
  const TWO = [{ airline: "Example Air", callsign: "EXA 214", from: "Paris", to: "Oslo", model: "Airbus A320", altitude: 34000, speed: 450, course: 25, beside: 9000, reach: 55000 }, { airline: "Sample Airways", callsign: "SMP 68", from: "Rome", to: "Dublin", model: "Boeing 737-800", altitude: 9000, speed: 260, course: 300, beside: -5000, reach: 24000 }];
  const ids = new Set(); for (let i = 0; i < 400; i++) { const now = T + i * 7e3, l = madeUp(TWO, { lat: 58.6, lon: 20.5 }, now), a = new Aircraft(); a.read([sensor(l, now)], now); assert.equal(a.sky({ lat: 58.6, lon: 20.5, up: 0 }, now).length, 2, String(i)); l.forEach((f) => ids.add(f.id)); } assert.ok(ids.size > 4);
});

// ---------- drawn ----------
function card(o = {}) {
  const frame = Object.assign(new El(), { clientWidth: 1200, clientHeight: 800 }), canvas = new El(), panel = Object.assign(new El(), { hidden: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1.5, 0.1, 320); frame.append(canvas); cam.position.set(4, 1.6, 40); cam.lookAt(4, 8, 0);
  const k = { drawn: 0, asked: [], _scen: scene, _cam: cam, _frame_el: frame, _canvas: canvas, _panel: panel, _q: "medium", _visible: true, _night: 0, _data: { room: [{ box: [0, 0, 8, 6], y: 0 }] }, shadowRoot: Object.assign(new El(), { activeElement: null }), _control: { timeTravel: () => false }, _mode: { activeOnes: () => [] }, _fn: { type: () => "computer" }, _withoutMotion: () => false, _drawNow() { this.drawn++; },
    _closePanel() { panel.hidden = true; }, _hassLive: { language: "en", connected: true, connection: {}, config: { latitude: 59, longitude: 18, unit_system: { length: "km" } }, states: { "sensor.other": { state: "1", attributes: {} } }, callWS(m) { k.asked.push(m.type); }, callApi() { k.asked.push("api"); } }, ...o };
  const layer = new Layer(); Object.assign(k, { layer, mesh: () => scene.getObjectByName("vilo_aircraft"), on() { layer.start({ card: k, rotation: k.shadowRoot }); return k; }, tell(flights, ago = 0) { k._hassLive = { ...k._hassLive, states: { ...k._hassLive.states, "sensor.x": sensor(flights, Date.now() - ago, "sensor.x") } }; layer.update(k._hassLive); return k; }, signs: () => layer.signs.el.kids.map((li) => li.kids[0]) });
  return k;
}
const using = async (o, f) => { const k = card(o).on(); try { await f(k); } finally { k.layer.stop(); } };

test("in the picture: the right direction and height from the house, whatever way the drawing is turned", () => {
  for (const north of [[0, -1], [1, 0], [0.6, 0.8]]) { const k = { _data: { room: [{ box: [0, 0, 8, 6] }], surroundings: { geo: { north } } } }, Q = dome(k), p = point(k, Q, { az: 90, elev: 30 }).sub(Q.at); near(p.y / p.length(), 0.5, 1e-6); near((p.x * north[0] + p.z * north[1]) / p.length(), 0, 1e-6, "east is square to north"); near((p.x * -north[1] + p.z * north[0]) / p.length(), Math.cos(Math.PI / 6), 1e-6); }
  assert.ok(dome({ _data: null }).r > 0);
});
test("a hundred aircraft are five, in one mesh and one draw call, with five signs", () => using({}, (k) => {
  k.tell(Array.from({ length: 100 }, (_, i) => flight({ id: "f" + i, latitude: 59.1 + i / 100 }))); const l = []; k._scen.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) l.push(o); });
  assert.equal(l.length, 1); assert.equal(l[0].name, "vilo_aircraft"); assert.equal(k.signs().length, 5); assert.equal(l[0].material.depthTest, true, "a house in front of it hides it"); const n = l[0].geometry.drawRange.count, P = l[0].geometry.getAttribute("position"); assert.ok(n > 0 && n <= P.count); assert.ok(P.array.every(Number.isFinite)); assert.ok(l[0].geometry.getAttribute("color").array.every((v) => v >= 0 && v <= 1));
  k.tell([]); assert.equal(k.signs().length, 5, "what has left the list goes on and fades"); assert.equal(k.drawn > 0, true);
}));
test("the nose points along the course", () => using({}, (k) => {
  k.tell([flight({ heading: 90, ground_speed: 0 })]); const P = k.mesh().geometry.getAttribute("position"), n = k.mesh().geometry.drawRange.count, at = k.layer.list[0].at, xs = Array.from({ length: n }, (_, i) => [P.getX(i) - at.x, P.getZ(i) - at.z]); const nose = Math.max(...xs.map((p) => p[0])), wing = Math.max(...xs.map((p) => Math.abs(p[1])));
  assert.ok(nose > 0.4, String(nose)); near(xs.find((p) => p[0] === nose)[1], 0, 0.15); assert.ok(wing > 0.4);
}));
test("the same in words: a list of buttons, also for the one outside the picture", () => using({}, (k) => {
  k._cam.position.set(4, 1.6, 10); k._cam.lookAt(4, 8, -10);
  k.tell([flight(), flight({ id: "f2", airline: "Sample Airways", latitude: 58.79 })]); const [a, b] = k.signs(); assert.match(a.attr["aria-label"], /^Example Air, Paris to Oslo, altitude 10,100 m, 830 km\/h, \d+ km away to the north$/); assert.match(b.attr["aria-label"], /to the south$/);
  const is = (s) => ["edge", "away"].map((c) => s.classList.contains(c)); assert.deepEqual([is(a), is(b)], [[false, false], [true, false]], "the one behind the camera has an arrow at the edge"); assert.equal(k.layer.signs.el.attr["aria-label"], "Aircraft above the home"); assert.equal(k.layer.signs.el.hidden, false); assert.equal(a.kids[0].attr["aria-hidden"], "true");
}));
test("outside the picture: an arrow at the edge for the two nearest, the way to turn, and none in the screensaver", () => using({}, (k) => {
  const way = (s) => +/-?\d+/.exec(s.style["--way"])[0], at = (s) => s.style.transform.match(/-?\d+/g).map(Number), edges = () => k.signs().filter((s) => s.classList.contains("edge"));
  k._cam.position.set(4, 1.6, 10); k._cam.lookAt(4, 1.6, -10); k.tell([flight({ latitude: 59.001, longitude: 18.001 })]); assert.equal(edges().length, 1); assert.ok(Math.abs(way(edges()[0])) < 45, "up"); assert.ok(at(edges()[0])[1] < 60);
  k.tell([1, 2, 3, 4].map((i) => flight({ id: "s" + i, latitude: 59 - i / 10 }))); const l = edges(); assert.equal(l.length <= 2, true); for (const s of l) { const [x, y] = at(s); assert.ok(x >= 0 && x <= 1200 - 48 && y >= 0 && y <= 800 - 48, `${x}, ${y}`); }
  k._rest = { idling: true, el: new El(), drawing: () => true }; k.layer.instant(); assert.equal(edges().length, 0);
}));
test("Low, time travel and a flat plan: nothing is drawn and nothing is waited for", async () => {
  for (const o of [{ _q: "low" }, { _control: { timeTravel: () => true } }, { _view2d: true }]) await using(o, (k) => { k.tell([flight()]); assert.deepEqual([k.mesh(), k.signs().length, k.layer.timer, k.drawn], [undefined, 0, 0, 0]); });
  await using({}, (k) => { k.tell([flight()]); assert.ok(k.mesh()); k._q = "low"; k.layer.instant(); assert.deepEqual([k.mesh(), k.signs().length, k.layer.timer], [undefined, 0, 0]); });
});
test("reduced motion: it only moves when the sensor says something new", () => using({ _withoutMotion: () => true }, async (k) => {
  k.tell([flight()]); const at = k.layer.list[0].at.clone(), n = k.drawn; await later(30); k.layer.step(); assert.ok(k.layer.list[0].at.equals(at)); assert.equal(k.drawn, n, "and is not drawn again"); k.tell([flight({ longitude: 18.05 })]); assert.ok(!k.layer.list[0].at.equals(at)); assert.ok(k.drawn > n);
}));
test("with motion it goes on by itself", () => using({}, async (k) => { k.tell([flight({ latitude: 59.02 })]); const at = k.layer.list[0].at.clone(); await later(60); k.layer.step(); assert.ok(k.layer.list[0].at.distanceTo(at) > 1e-4); assert.ok(k.layer.timer); }));
test("in the screensaver the signs lie in its layer, and it is drawn along with the pictures of the screensaver", () => using({}, (k) => {
  k.tell([flight()]); assert.equal(k.layer.signs.el.parentNode, k._frame_el); const n = k.drawn, el = new El(); k._rest = { idling: true, el, drawing: () => true }; k.layer.instant(); assert.equal(k.layer.signs.el.parentNode, el); assert.equal(k.signs()[0].tabIndex, -1); k._night = 1; k.layer.step(); assert.equal(k.drawn, n);
  k._rest.idling = false; k.layer.instant(); assert.equal(k.layer.signs.el.parentNode, k._frame_el); assert.equal(k.signs()[0].tabIndex, 0);
}));
test("a tap tells the rest, in safe text, and says when it is gone", () => using({}, async (k) => {
  k.tell([flight({ airline: "<b>Air</b>" })]); await k.layer.open("f1"); assert.equal(k._panel.hidden, false); assert.match(k._panel.innerHTML, /&lt;b&gt;Air/); assert.doesNotMatch(k._panel.innerHTML, /<b>Air/); assert.match(k._panel.innerHTML, /Paris to Oslo/); assert.match(k._panel.innerHTML, /data-e="sensor\.x"/); assert.equal(k.layer.shown, "f1");
  k._panel.hidden = true; k.layer.shown = null; await k.layer.open("nobody"); assert.equal(k._panel.hidden, true);
}));
test("the sensor stops answering, or Home Assistant does: they stay for a while and fade", () => using({}, (k) => {
  k.tell([flight()]); k._hassLive = { ...k._hassLive, states: { "sensor.x": { entity_id: "sensor.x", state: "unavailable", attributes: {} } } }; k.layer.update(); assert.equal(k.signs().length, 1); k._hassLive = { ...k._hassLive, connected: false }; k.layer.update(); assert.equal(k.signs().length, 1);
  k.layer.data.known.get("f1").at -= 200e3; k.layer.step(); assert.deepEqual([k.mesh(), k.signs().length, k.layer.timer], [undefined, 0, 0]);
}));
test("the example home: the layer asks for its aircraft, not on a weak screen, and again when the screen is better", () => using({ _q: "low" }, async (k) => {
  let asked = 0; k._sourceObj = { aircraft(of) { asked++; assert.equal(of([]).length, 0); } }; k._hassLive = { ...k._hassLive, demo: true }; const soon = () => new Promise((r) => setTimeout(r, 10));
  k.layer.update(); await soon(); assert.equal(asked, 0); k._q = "high"; k.layer.instant(); await soon(); assert.equal(asked, 1); k.layer.update(); await soon(); assert.equal(asked, 1, "every 20 s");
}));
test("off: nothing is left, nothing is asked for, and nothing fetches the files before it is chosen", () => {
  const k = card().on(); k.tell([flight()]); k.layer.stop(); assert.deepEqual([k.mesh(), k.layer.timer, k._frame_el.kids.length, k.asked.filter((x) => !/^windowlit\/options/.test(x))], [undefined, 0, 1, []], "only the language is asked for, by fn/lang.js"); k.layer.step(); k.layer.update(); k.layer.instant(); assert.equal(k.mesh(), undefined);
  const file = (f) => readFileSync(new URL(web + f, import.meta.url), "utf8"); for (const f of ["fn/aircraft.js", "fn/aircraft-data.js"]) assert.doesNotMatch(file(f), /fetch\(|https?:|callService|callWS|callApi|subscribe|setInterval|XMLHttp|sensor\.\w/, f);
  for (const f of ["windowlit-card.js", "functions.js", "fn/idle-card.js", "fn/idle-board.js", "datasource/demo.js"]) assert.doesNotMatch(file(f), /(import|from)\b[^\n;]*aircraft(-data)?\.js/, f);
});
