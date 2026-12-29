import test from "node:test";
import assert from "node:assert/strict";
const at = "../custom_components/windowlit/www/windowlit/fn/";
const { areaRows, planOf, lampsByArea } = await import(at + "plan-from-areas.js"), { check } = await import(at + "plan-check.js"), { surface } = await import(at + "planbuild.js");

const home = (names, floors = {}) => {
  const h = { areas: {}, floors: {}, devices: {}, entities: {}, states: {} };
  for (const [f, level] of Object.entries(floors)) h.floors[f] = { floor_id: f, name: f, level };
  for (const [name, floor, lamps = 1] of names) { const id = name.toLowerCase().replace(/\W+/g, "_"); h.areas[id] = { area_id: id, name, floor_id: floor || null };
    for (let i = 0; i < lamps; i++) { const e = `light.${id}_${i}`; h.entities[e] = { entity_id: e, area_id: id }; h.states[e] = { state: "off", attributes: {} }; } }
  return h;
};
const drawn = (h) => { const A = areaRows(h), d = planOf(A.rows, A); return { A, d, c: check(structuredClone(d), { areas: h.areas, states: h.states }) }; };
const HOUSE = [["Hall", "g"], ["Living room", "g", 5], ["Kitchen", "g", 3], ["Bathroom", "g"], ["Garage", "g", 2], ["Office", "g"], ["Landing", "u"], ["Bedroom", "u"], ["Leo", "u"], ["Ada", "u", 0], ["Bathroom upstairs", "u"], ["Garden", null, 4], ["Balcony", "u"]];

test("a house with two floors becomes a drawing that needs no correction", () => {
  const h = home(HOUSE, { g: 0, u: 1 }), { d, c } = drawn(h);
  assert.deepEqual([c.error, c.wrong, c.fixed], [undefined, [], []]);
  assert.deepEqual([c.count.rooms, c.plan.storeys], [11, 2]);
  assert.equal(c.lights.length, 17, "every lamp indoors has a place, those of the garden none");
  assert.ok(c.plan.room.every((r) => r.area_id));
  const of = (n) => Math.abs(surface(c.plan.room.find((r) => r.nameLabel === n).p));
  assert.ok(of("Living room") > of("Office") && of("Office") > of("Bathroom"));
  assert.equal(d.openings.filter((o) => o.type === "garage_door").length, 1);
});
test("every room is reached through doors, and every floor fills the same outline", () => {
  for (const n of [1, 2, 3, 4, 5, 7, 9, 14, 25]) for (const hall of [false, true]) {
    const { d, c } = drawn(home(Array.from({ length: n }, (_, i) => [i || !hall ? `Room ${i}` : "Hall", "g", 1]), { g: 0 }));
    assert.deepEqual([c.wrong, c.fixed], [[], []], `${n} ${hall}`);
    const near = (r, w) => r.p.some((p, i) => { const q = r.p[(i + 1) % 4], on = (s) => Math.abs((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0])) < 1e-6 && s[0] >= Math.min(p[0], q[0]) && s[0] <= Math.max(p[0], q[0]) && s[1] >= Math.min(p[1], q[1]) && s[1] <= Math.max(p[1], q[1]); return on(w.a) && on(w.b); });
    const links = d.openings.filter((o) => o.type === "door").map((o) => d.walls.find((w) => w.id === o.wall)).map((w) => d.rooms.filter((r) => near(r, w)));
    const seen = new Set([d.rooms[0]]); for (let i = 0; i < n; i++) for (const l of links) if (l.some((r) => seen.has(r))) l.forEach((r) => seen.add(r));
    assert.equal(seen.size, n, `${n} rooms, hall ${hall}`);
    assert.equal(links.filter((l) => l.length === 1).length, 1, "one front door");
    const area = d.rooms.reduce((s, r) => s + Math.abs(surface(r.p)), 0), xs = d.rooms.flatMap((r) => r.p.map((p) => p[0])), ys = d.rooms.flatMap((r) => r.p.map((p) => p[1]));
    assert.ok(Math.abs(area - Math.max(...xs) * Math.max(...ys)) < 0.01, "no gap and no overlap");
    assert.ok(d.rooms.every((r) => r.p[1][0] - r.p[0][0] >= 1.4 && r.p[2][1] - r.p[1][1] >= 1.4), "no room is a crack");
  }
});
test("a cellar lies below the ground, and an area without a floor is on the ground floor", () => {
  const { A, d } = drawn(home([["Boiler room", "c"], ["Kitchen", "g"], ["Hall", null]], { c: -1, g: 0 }));
  assert.equal(A.rows.find((r) => r.name === "Hall").floor, 1); assert.equal(d.bodies[0].base, -2.4);
  assert.ok(d.openings.some((o) => o.type === "door" && d.walls.find((w) => w.id === o.wall).t === 0.3 && d.walls.find((w) => w.id === o.wall).floor === 1), "the front door is on the ground floor");
});
test("no floors in Home Assistant: everything on one, and others can be chosen", () => {
  const A = areaRows(home([["Kök"], ["Sovrum"], ["Uteplats"]])); assert.deepEqual([A.rows.map((r) => r.floor), A.floors], [[0, 0, null], 2]);
  assert.equal(planOf(A.rows.map((r) => ({ ...r, floor: null }))), null);
  A.rows[1].floor = 1; assert.equal(planOf(A.rows).bodies[0].floors, 2);
});
test("lamps: the area of the device counts, a group is not drawn on top of its lamps, a hidden lamp is not drawn", () => {
  const h = home([["Kitchen", null, 2]]); h.devices.d = { id: "d", area_id: "kitchen" };
  h.entities["light.x"] = { entity_id: "light.x", device_id: "d" }; h.entities["light.all"] = { entity_id: "light.all", area_id: "kitchen" }; h.entities["light.gone"] = { entity_id: "light.gone", area_id: "kitchen", hidden: true };
  for (const e of ["light.x", "light.gone"]) h.states[e] = { attributes: {} }; h.states["light.all"] = { attributes: { entity_id: ["light.kitchen_0", "light.x"] } };
  assert.deepEqual(lampsByArea(h), { kitchen: ["light.kitchen_0", "light.kitchen_1", "light.x"] });
});
test("an area nobody uses and that says nothing is left out, but can be chosen", () => {
  const A = areaRows(home([["Kitchen"], ["Virtual", null, 0]])); assert.deepEqual(A.rows.map((r) => r.floor), [0, null]);
});

const { drawingOfAreas } = await import(at + "quick-plan.js");
test("a home nobody has drawn shows the rooms of its areas in the 2D card, marked as a guess", async () => {
  const h = home(HOUSE, { g: 0, u: 1 }), before = JSON.stringify(h), p = await drawingOfAreas(h); assert.equal(p.guess, true); assert.equal(JSON.stringify(h), before, "nothing is changed");
  assert.deepEqual(p.groups.map((g) => g.nameLabel).sort(), ["Bathroom", "Garage", "Hall", "Kitchen", "Living room", "Office"]); assert.ok(p.elsewhere.some((g) => g.nameLabel === "Bedroom"), "upstairs is still a part of the home");
  const L = p.groups.find((g) => g.area_id === "living_room"); assert.equal(L.light.length, 5); assert.ok(p.groups.every((g) => g.pp[0].length >= 3));
});
test("floors are not needed, but two rooms and a lamp are", async () => {
  assert.equal((await drawingOfAreas(home([["Kitchen"], ["Bedroom"]]))).groups.length, 2);
  for (const h of [home([]), home([["Kitchen"]]), home([["Kitchen", null, 0], ["Bedroom", null, 0]]), home([["Kitchen"], ["Garden", null, 3]]), {}]) assert.equal(await drawingOfAreas(h), null);
});
