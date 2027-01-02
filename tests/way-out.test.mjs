// The ways out at smoke or gas (fn/way-out.js): through what is drawn, never through the room of the alarm, and never a promise.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
class El { constructor() { this.dataset = {}; this.style = {}; } setAttribute() {} append() {} addEventListener() {} querySelectorAll() { return []; } getContext() { return null; } }
globalThis.document = { createElement: () => new El(), hidden: false, addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", at = (f) => import(web + f), { demoSource } = await at("datasource/demo.js"), { buildHouseEverything, readPlan } = await at("fn/planbuild.js"), kit = await at("fn/kit.js");
const { waysOut, wayOutWords } = await at("fn/way-out.js"), { roomAt } = await at("fn/room-at.js"), { Alarm } = await at("fn/alarm.js");
async function home(n, change = () => {}) {
  const raw = JSON.parse(readFileSync(new URL(`${web}demo_homes/${n}.json`, import.meta.url), "utf8")); change(raw);
  const s = await demoSource({ plan: structuredClone(raw), planName: n, language: "en", permanent: false }), items = (await s.readOut("sg_foremal")) || {}; await kit.templates(items);
  const d = kit.layerOn(await buildHouseEverything(await readPlan(raw), {}), items).d;
  return { _data: d, _fmStorage: items, _hass: s.hass, _objBox: () => new Map(), _entMesh: new Map(), _roomAt: (x, z, y) => roomAt(d.room, x, z, { y }), _entRoom: (id) => id.split(".")[1] in Object.fromEntries(d.room.map((r) => [r.id, 1])) ? id.split(".")[1] : null };
}
const room = (k, id) => k._data.room.find((r) => r.id === id), ways = (k, ...ids) => Object.fromEntries(waysOut(k, ids.map((id) => room(k, id))).map((x) => [x.room.id, `${x.way} ${x.rooms.map((r) => r.id).join(">")}`]));

test("every room of the show home has a way, and no way goes through the room of the alarm", async () => {
  const k = await home("show-home"), free = ways(k); for (const [id, w] of Object.entries(free)) assert.match(w, /^clear /, id);
  assert.equal(free.bedroom, "clear bedroom>landing>hall"); assert.equal(free.kitchen, "clear kitchen>living_room");
  const hall = ways(k, "hall"); assert.equal(hall.hall, "clear hall"); assert.equal(hall.living_room, "clear living_room"); assert.equal(hall.laundry, "clear laundry>garage");
  for (const id of ["bedroom", "landing", "office", "guest_bathroom"]) assert.match(hall[id], /^past .*hall/, id);
  for (const r of k._data.room) for (const x of waysOut(k, [r])) if (x.way === "clear" && x.room !== r) assert.ok(!x.rooms.includes(r), `${x.room.id} past ${r.id}`);
});
test("the one in the room of the alarm is led out of it, but not into another alarm", async () => {
  const k = await home("show-home"); assert.equal(ways(k, "landing").landing, "clear landing>hall"); assert.match(ways(k, "landing", "hall").landing, /^past /);
});
test("a garage door is taken last, and is told as one that may not open", async () => {
  const k = await home("show-home"); assert.equal(ways(k).laundry, "clear laundry>hall");
  const w = wayOutWords(k, ["x.hall"]); assert.ok(w.lines.some((l) => /Garage, if the garage door opens: .*Laundry/.test(l)), w.lines.join("\n")); assert.ok(w.each.some((x) => /Garage → Garage door$/.test(x.text)));
});
test("a balcony and a door upstairs are no ways out", async () => {
  const flat = await home("flat-2-rooms"); assert.match(ways(flat).living_room_kitchen, /^clear living_room_kitchen>hall$/); assert.match(ways(flat, "hall").living_room_kitchen, /^past /); assert.equal(ways(flat).balcony, undefined);
  const two = await home("flat-two-levels"); assert.equal(ways(two).bedroom, "none bedroom"); assert.equal(ways(two).living_room_kitchen, "clear living_room_kitchen");   // its stairs are drawn without a door
});
test("a room without a drawn door is told so, and is not sent anywhere", async () => {
  const k = await home("villa-1-storey", (p) => { p.openings = p.openings.filter((o) => o.id !== "dc"); }); assert.equal(ways(k).children_room, "none children_room");
  assert.ok(wayOutWords(k, ["x.kitchen"]).lines.some((l) => /^No way out is drawn: Children's room$/.test(l)));
});
test("the words say stairs, what is only past the alarm, and when the room of the alarm is unknown", async () => {
  const k = await home("show-home"), w = wayOutWords(k, ["x.kitchen"]); assert.ok(w.each.some((x) => x.text === "Bedroom → Landing → Stairs → Hall → Out"), w.each.map((x) => x.text).join("\n"));
  assert.match(wayOutWords(k, ["x.hall"]).lines.join("\n"), /Only past the alarm: .*Bedroom/); assert.match(wayOutWords(k, ["x.nowhere"]).lines.join("\n"), /not known in which room/); assert.doesNotMatch(w.lines.join("\n"), /not known/);
  const none = await home("villa-1-storey", (p) => { p.openings = []; }); assert.equal(wayOutWords(none, ["x.kitchen"]), null);
});
test("the alarm shows the ways to a guest too, and takes them away when it is over", async () => {
  const k = await home("show-home"), id = "binary_sensor.hall", parts = {}; k._fn = { profile: () => "gast" }; k._name = () => "Smoke"; k._card = { classList: { toggle() {} } };
  k._hassLive = { states: { [id]: { state: "on", last_changed: "2027-01-01T10:00:00Z", attributes: { device_class: "smoke" } } } };
  const a = new Alarm(k); a.el = { querySelector: (q) => (parts[q] ??= { innerHTML: "" }), querySelectorAll: () => [] }; const wait = async () => { for (let i = 0; i < 20 && !parts[".ways"].innerHTML; i++) await new Promise((ok) => setTimeout(ok, 5)); };
  a.update(); await wait(); assert.match(parts[".ways"].innerHTML, /Ways out, by the drawing.*Only past the alarm.*<details>/s);
  k._hassLive.states[id].state = "off"; a.update(); await new Promise((ok) => setTimeout(ok, 20)); assert.equal(parts[".ways"].innerHTML, "");
});
test("a door out beside a wide opening does not hide the opening", async () => {
  // one room in two halves: the outer door stands in the long wall, nearer the opening than half its width
  const k = await home("villa-1-storey"), plan = JSON.parse(readFileSync(new URL(`${web}demo_homes/villa-1-storey.json`, import.meta.url), "utf8")), hall = plan.room.find((r) => r.id === "hall"), xs = hall.p.map((p) => p[0]), zs = hall.p.map((p) => p[1]), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)], x = (x0 + x1) / 2 + 0.6;
  const cut = await home("villa-1-storey", (p) => { const r = p.room.find((q) => q.id === "hall"); r.p = [[x0, z0], [x, z0], [x, z1], [x0, z1]]; p.room.push({ ...r, id: "hall_east", nameLabel: "Hall east", p: [[x, z0], [x1, z0], [x1, z1], [x, z1]] }); });
  assert.match(ways(k).hall, /^clear hall$/); const w = ways(cut); assert.ok([w.hall, w.hall_east].every((v) => /^clear /.test(v)), JSON.stringify(w)); assert.ok([w.hall, w.hall_east].some((v) => />/.test(v)), JSON.stringify(w));
});

test("no directions past a fire or when even one alarm has no room", async () => {
  const k = await home("show-home");
  assert.deepEqual(wayOutWords(k, ["x.hall", "x.nowhere"]).each, []);
  assert.ok(!wayOutWords(k, ["x.hall"]).each.some(x => x.past || x.text.startsWith("Bedroom")));
});
test("an island and a second building do not share an exit", async () => {
  const k = await home("villa-1-storey", p => {
    p.openings = p.openings.filter(o => !p.wallList.some(w => w.id === o.wall && w.body === "k3"));
    for (const o of p.openings) delete o.ent;
  });
  assert.equal(ways(k).shed, "none shed");
  assert.equal(ways(k).hall, "clear hall");
});
test("a missing drawing says that no route was found", () => {
  const box = {}, a = new Alarm({}); a.el = { querySelector: () => box };
  a.waysOut([{}], 1); assert.equal(box.textContent, "No route found.");
});
