// The packages that came in together, in one home: a proposal of the house, a hole in the floor, a camera that shows when something happens and a surface that a valve waters. All of it goes out in the twin file and in again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ALL, EVENTS, P, T, at, copy, full, home } from "./twin-home.mjs";
const { planForm, planToStorage } = await at("fn/planbuild-format.js"), { holesOf } = await at("fn/floor-holes.js"), { valveAreas } = await at("fn/water-day.js"), { chosenEvents, MOST } = await at("fn/event-list.js"), HP = await at("fn/house-proposals.js");
const KEY = "sg_house_proposals", PLAN = "sg_planritning", sq = (x, z, a, b) => [[x, z], [x + a, z], [x + a, z + b], [x, z + b]];
/** A home on two floors. The room upstairs has a hole of w metres, and valve waters the lawn. */
function drawn(w, valve) {
  const p = planForm(JSON.parse(fs.readFileSync(new URL("../demo_homes/show-home.json", import.meta.url), "utf8"))), r = p.room.filter((q) => q.storey > 0).sort((a, b) => size(b) - size(a))[0], [x, z] = [0, 1].map((k) => Math.min(...r.p.map((q) => q[k])));
  r.holes = [{ p: sq(x + 0.5, z + 0.5, w, 0.8) }]; p.plot = { p: sq(-20, -20, 50, 50) }; p.mark = [{ id: "m1", sort: "grass", p: sq(-9, -9, 6, 4), ent: valve }, { id: "m2", sort: "gravel", p: sq(-19, -9, 3, 3) }]; return planForm(copy(planToStorage(p)));
}
const size = (r) => { const s = [0, 1].map((k) => { const v = r.p.map((q) => q[k]); return Math.max(...v) - Math.min(...v); }); return s[0] * s[1]; }, holes = (p) => p.room.flatMap((r) => holesOf(r).map((h) => h.p));
const GATE = { kind: "gate", id: "cover.garage", camera: "camera.drive" }, PARCEL = { kind: "parcel", id: "binary_sensor.parcel", camera: null }, SCREENS = { standard: { bus: false }, displays: { hall_tablet: { nameLabel: "The tablet in the hall", own: { bus: true } } } };
function everything() {
  const now = drawn(1.2, "valve.lawn"), next = drawn(0.9, "valve.other"), item = { type: "sofa", nameLabel: "Sofa", x: 1, z: 1, y: 0, aimDir: 0, m: [200, 90, 80], f: ["#ffffff", "#ffffff"] };
  const made = HP.make({}, "The new kitchen", { plan: next, things: { fm_sofa1: item }, lamps: { "light.kitchen": [2, 3] } }, { plan: now, things: {}, lamps: {} }, { now: 1767000000000 }); assert.ok(made.value, made.why);
  return { ...full(), [PLAN]: planToStorage(now), [KEY]: made.value, [EVENTS]: { ...SCREENS, events: [GATE, PARCEL] } };
}
/** What the rest of Windowlit reads out of a home. */
const seen = (data) => { const p = planForm(copy(data[PLAN])), [x] = HP.listOf(data[KEY]), q = planForm(copy(x.plan)); return { holes: holes(p), valves: Object.keys(valveAreas(p)), events: chosenEvents(data[EVENTS]), proposal: [x.name, Object.keys(x.things), x.lamps, holes(q), Object.keys(valveAreas(q))] }; };

test("a proposal, a hole in the floor, the chosen camera and a valve go out in the twin file and in again, and nothing is missing", async () => {
  const start = everything(), a = home(start), file = await a.download(), text = file.text ?? await file.blob.text(), b = home(), said = await b.load(text); assert.doesNotMatch(said, /skipped|Not loaded|in part|Could not/, said);
  for (const k of ALL) if (k !== EVENTS) assert.equal(JSON.stringify(b.data[k]), JSON.stringify(start[k]), k);
  const was = seen(start); assert.deepEqual(was.valves, ["valve.lawn"]); assert.deepEqual([was.holes.length, was.proposal[3].length], [1, 1]); assert.notDeepEqual(was.holes, was.proposal[3]); assert.deepEqual(was.proposal[4], ["valve.other"]); assert.deepEqual(was.events, [GATE, PARCEL]); assert.deepEqual(seen(b.data), was);
  assert.deepEqual(b.data[EVENTS], { events: [GATE, PARCEL] }); assert.match(file.html, /What shows the camera when something happens is in the file: 2\./); assert.match(await b.load(text), /Nothing to change/); const { created, ...one } = JSON.parse(text), { created: c2, ...two } = await b.out(); assert.deepEqual(two.storage, one.storage);
});
test("what is chosen for each screen is never in the file, and a file never touches it", async () => {
  const start = everything(), text = JSON.stringify(await home(start).out()); assert.doesNotMatch(text, /hall_tablet|The tablet in the hall/); assert.ok(!("standard" in JSON.parse(text).storage[EVENTS]));
  const mine = { standard: { bus: true }, displays: { mine: { nameLabel: "Phone" } } }, h = home({ [EVENTS]: { ...mine, events: [{ ...GATE, camera: "camera.old" }, { kind: "car", id: "device_tracker.car", camera: null }] } }), said = await h.load(text);
  assert.deepEqual(h.data[EVENTS], { ...mine, events: [GATE, { kind: "car", id: "device_tracker.car", camera: null }, PARCEL] }); assert.doesNotMatch(said, /camera when something happens is not in Undo changes/);
  const own = home({ [EVENTS]: mine }); await own.load(JSON.stringify({ format: "sg-twin", version: 3, storage: { [EVENTS]: { ...SCREENS, events: [GATE] } } })); assert.deepEqual(own.data[EVENTS], { ...mine, events: [GATE] }, "somebody has put the screens in the file by hand");
  const none = home({ [EVENTS]: mine }); assert.deepEqual((await none.out()).storage[EVENTS], {}); assert.doesNotMatch((await none.download()).html, /What shows the camera/);
});
test("a damaged choice is skipped and said, there is room for so many, and devices that are not here are named", async () => {
  const load = async (events, had = [], states) => { const h = home(had.length ? { [EVENTS]: { events: had } } : {}, { states }), said = await h.load(JSON.stringify({ format: "sg-twin", version: 3, storage: { [EVENTS]: { events } } })); return [h.data[EVENTS]?.events, said]; };
  let [l, said] = await load([GATE, { kind: "gate", id: "light.x" }, null, { kind: "__proto__", id: "cover.a" }]); assert.deepEqual(l, [GATE]); assert.match(said, /Not loaded:[^]*not valid, skipped: 3 \(a choice of what shows the camera cannot be read\)/);
  [l, said] = await load([{ ...GATE, camera: "light.no" }], [GATE]); assert.deepEqual(l, [GATE], "the one here stays"); [l, said] = await load([{ ...GATE, camera: "light.no" }]); assert.deepEqual(l, [{ ...GATE, camera: null }]);
  const many = Array.from({ length: MOST }, (_, i) => ({ kind: "gate", id: "cover.g" + i, camera: null })); [l, said] = await load([GATE, { ...many[0], camera: "camera.new" }], many); assert.equal(l.length, MOST); assert.equal(l[0].camera, "camera.new"); assert.match(said, /there is no room for more that shows the camera/);
  [, said] = await load([GATE], [], { "sun.sun": { state: "x", attributes: {} } }); assert.match(said, /not in this home now: 2 \(cover\.garage, camera\.drive\)/); assert.deepEqual(P.PARTS[EVENTS].only(null), {}); assert.deepEqual(P.PARTS[EVENTS].only({ events: [] }), {});
});
