import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
// The work of a review is counted, not timed: every sum with these four, wherever it is made. The modules take them when they are read, so they are changed before that.
let sums = 0; for (const k of ["abs", "hypot", "min", "max"]) { const f = Math[k]; Math[k] = (...a) => { sums++; return f(...a); }; }
const W = "../custom_components/windowlit/www/windowlit/", F = W + "fn/", { review, mend } = await import(F + "plan-review.js"), { splitWall, closedTo } = await import(F + "wall-split.js"), { lengthOf, nearest, openingAt, pointAt } = await import(F + "round-wall.js");
const { asNow, ready } = await import(F + "old-words.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { normPlan } = await import(F + "planbuild.js"), { demoSource, houseOutOfPlan } = await import(W + "datasource/demo.js");

/* A house of 8 × 5 m with a kitchen and a hall. */
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), room = (id, nameLabel, p, x = {}) => ({ id, nameLabel, area_id: null, p, storey: 0, ...x }), box = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], door = (id, w, pos, x = {}) => ({ id, wall: w, type: "door", pos, width: 0.9, height: 2.1, sill: 0, hingeSide: "side", out: 1, ent: null, ...x });
const house = (x = {}) => normPlan({ v: 1, use: true, wallList: [wall("n", [0, 0], [8, 0]), wall("e", [8, 0], [8, 5]), wall("s", [8, 5], [0, 5]), wall("w", [0, 5], [0, 0]), wall("m", [4, 0], [4, 5])], room: [room("r1", "Kitchen", box(0, 0, 4, 5)), room("r2", "Hall", box(4, 0, 4, 5))], openings: [door("o1", "m", 2), door("o2", "s", 2)], ...x });
/** The house with other walls, by id: null takes one away. As it is while somebody draws, before it is saved and looked through. */
const changed = (walls, x = {}) => { const p = house(), own = new Set(p.wallList.map((w) => w.id)); return { ...p, wallList: [...p.wallList.flatMap((w) => (walls[w.id] === null ? [] : [{ ...w, ...walls[w.id] }])), ...Object.entries(walls).filter(([id, w]) => w && !own.has(id)).map(([id, w]) => wall(id, w.a, w.b, w))], openings: p.openings.filter((o) => walls[o.wall] !== null), ...x }; };
const sorts = (p, home) => review(p, home).map((r) => r.sort), only = (p, home) => { const l = review(p, home); assert.equal(l.length, 1, l.map((r) => r.text).join("\n")); return l[0]; }, none = (p, home) => assert.deepEqual(review(p, home).map((r) => r.text), []);
await ready({ vaggar: [{ van: 0 }] });   // the names in a file from before the English ones
/** The drawing as it is when it has been saved and opened again. */
const stored = (p) => planForm(asNow(JSON.parse(JSON.stringify(planToStorage(p)))));
/** Does it, and sees that the drawing that was is untouched, that the row is gone and that the new drawing can be saved as it is. */
function does(p, home, row, choice) {
  const was = JSON.stringify(p), x = mend(p, home, row.key, choice); assert.equal(JSON.stringify(p), was, "the drawing that was given is changed"); assert.ok(x.ok, `${row.text} ${choice || row.fix?.id}: ${x.why}`); assert.ok(!review(x.plan, home).some((r) => r.key === row.key));
  const saved = stored(x.plan); for (const k of ["wallList", "room", "openings"]) assert.deepEqual(saved[k].map((q) => q.id), x.plan[k].map((q) => q.id)); return x.plan;
}
const hass = (x = {}) => ({ areas: { kitchen: { area_id: "kitchen", name: "Kitchen" }, hall: { area_id: "hall", name: "Hall" } }, entities: {}, devices: {}, states: { "sun.sun": { state: "above_horizon", attributes: {} } }, config: { state: "RUNNING" }, ...x }), state = (friendly_name, more = {}) => ({ state: "off", attributes: { friendly_name, ...more } });

const HOMES = ["show-home", "villa-1-storey", "flat-2-rooms", "flat-two-levels", "studio-stairs"], REAL = ["cover.garageport", "binary_sensor.demo_bedroom_window_contact"];
test("a house that is right gives no rows, and nor do the five example homes with their devices", async () => {
  none(house()); none(house(), { hass: hass() });
  for (const name of HOMES) {
    const raw = JSON.parse(fs.readFileSync(new URL(`../demo_homes/${name}.json`, import.meta.url))), { hass: h } = await demoSource({ plan: raw, planName: name, language: "en", permanent: false }), plan = planForm(houseOutOfPlan(raw, "en").plan);
    assert.ok(plan.wallList.length); const rows = review(plan, { hass: h }); assert.ok(name === "studio-stairs" || Object.keys(h.areas).length);
    // Two real faults that this list found in the homes: the garage door of the villa is linked to a cover that the demo does not have, and the sensor on the bedroom window of the flat is not linked to it. No row but those, and none when they are mended.
    assert.deepEqual(rows.filter((r) => !REAL.includes(r.entity)).map((r) => r.text), [], name); none(plan, { hass: undefined });
  }
});

test("a gap between two walls is found and closed along the wall, and a doorway or a short wall by itself is no gap", () => {
  const p = changed({ m: { b: [4, 4.96] } }, { room: house().room.map((r) => ({ ...r, p: r.p.map((q) => (q[0] === 4 && q[1] === 5 ? [4, 4.96] : q)) })) }), r = only(p);
  assert.deepEqual([r.sort, r.sure, r.storey, r.walls], ["gap", "sure", 0, ["m", "s"]]); assert.equal(r.text, "There is a gap of 4 cm between wall 5 and wall 3."); assert.ok(Math.hypot(r.at[0] - 4, r.at[1] - 4.98) < 0.01); assert.equal(r.fix.id, "join");
  const q = does(p, {}, r); assert.deepEqual(q.wallList.find((w) => w.id === "m").b, [4, 5]); assert.ok(q.room.every((x) => x.p.some((c) => c[0] === 4 && c[1] === 5))); assert.equal(q.openings[0].pos, 2);
  // The other end: the door stays where it is in the house.
  const a = changed({ m: { a: [4, 0.2] } }), s = does(a, {}, only(a)); assert.deepEqual([s.wallList[4].a, s.openings.find((o) => o.id === "o1").pos], [[4, 0], 2.2]);
  // A corner that both walls stop short of.
  const k = changed({ n: { b: [7.9, 0] }, e: { a: [8, 0.1] } }), c = does(k, {}, review(k)[0]); assert.deepEqual([c.wallList[0].b, c.wallList[1].a], [[8, 0], [8, 0]]);
  none(changed({ m: { b: [4, 4.2] } })); none(changed({ x: { a: [4, 3], b: [4.2, 3] } })); none(changed({ x: { a: [2, 1], b: [2, 2] } }));
});

test("any wall of the example homes that is pulled back 6 cm at one end is found, and is put back where it was", () => {
  let n = 0; for (const name of HOMES) {
    const plan = planForm(houseOutOfPlan(JSON.parse(fs.readFileSync(new URL(`../demo_homes/${name}.json`, import.meta.url))), "en").plan);
    for (const w of plan.wallList) for (const end of ["a", "b"]) {
      const L = lengthOf(w), s = end === "a" ? 0.06 : L - 0.06, meets = plan.wallList.some((v) => v !== w && v.storey === w.storey && nearest(v, w[end]).d < 0.02); if (!meets) continue;
      const p = { ...plan, wallList: plan.wallList.map((v) => (v === w ? { ...w, [end]: pointAt(w, s).p } : v)), openings: plan.openings.map((o) => (o.wall === w.id && end === "a" ? { ...o, pos: o.pos - 0.06 } : o)) }, r = review(p).find((x) => x.sort === "gap" && x.walls.includes(w.id));
      assert.ok(r, `${name} ${w.id} ${end}: no gap in ${review(p).map((x) => x.text).join(" | ")}`); assert.equal(r.fix?.id, "join", `${name} ${w.id} ${end}: ${r.text}`); const x = mend(p, {}, r.key); assert.ok(x.ok, `${name} ${w.id} ${end}: ${x.why}`); n++;
      assert.deepEqual(x.plan.wallList.map((v) => [v.a, v.b]), plan.wallList.map((v) => [v.a, v.b]), `${name} ${w.id} ${end}`); x.plan.openings.forEach((o, i) => assert.ok(Math.abs(o.pos - plan.openings[i].pos) < 0.002)); none(x.plan);
    }
  }
  assert.ok(n > 80, `${n} ends`);
});

test("walls beside each other that nearly meet are a question, since either can be the one that is wrong", () => {
  const p = changed({ s: null, s1: { a: [8, 5], b: [4, 5] }, s2: { a: [4, 5.1], b: [0, 5.1] }, w: { a: [0, 5.1] } }, { room: [room("r1", "Kitchen", [[0, 0], [4, 0], [4, 5], [4, 5.1], [0, 5.1]]), room("r2", "Hall", box(4, 0, 4, 5))] }), r = review(p).find((x) => x.sort === "gap" && x.walls.includes("s2"));
  assert.ok(r); assert.equal(r.fix, null); assert.ok(r.choices.length >= 2); const q = does(p, {}, r, r.choices[0].id); assert.equal(review(q).filter((x) => x.sort === "gap").length, 0);
});

test("a round wall that stops short of a straight one", () => {
  const p = { ...house({ room: [], openings: [], wallList: [wall("a", [0, 0], [4, 0])] }) }; p.wallList = [...p.wallList, wall("b", [4.06, 0], [6, 2], { arc: 90 })]; const r = only(p); assert.equal(r.sort, "gap"); const q = does(p, {}, r); assert.deepEqual(q.wallList[0].b, [4.06, 0]); assert.equal(q.wallList[1], p.wallList[1]);
  none({ ...p, wallList: [p.wallList[0], { ...p.wallList[1], a: [4, 0] }] });
});

test("walls on top of each other are found, a door goes along, and a wall that goes on or a garage of its own is none", () => {
  const p = changed({ x: { a: [4, 1], b: [4, 4] } }, { openings: [door("o1", "x", 1, { ent: "binary_sensor.door" })] }), r = only(p); assert.deepEqual([r.sort, r.sure, r.fix.id, r.rooms], ["double", "sure", "first", []]); assert.match(r.text, /300 cm/);
  const q = does(p, {}, r); assert.deepEqual(q.openings.map((o) => [o.wall, o.pos, o.ent]), [["m", 2, "binary_sensor.door"]]); assert.ok(!q.wallList.some((w) => w.id === "x"));
  // Each goes on past the other.
  const two = changed({ n: { b: [5, 0] }, n2: { a: [3, 0], b: [8, 0] } }, { openings: [door("o1", "n", 1), door("o2", "n", 4)] }), t = does(two, {}, only(two)); assert.equal(t.wallList.length, 6); assert.deepEqual(t.openings.map((o) => pointAt(t.wallList.find((w) => w.id === o.wall), o.pos).p.map((v) => +v.toFixed(3))), [[1, 0], [4, 0]]);
  // Two doors with a sensor each in the same place, or two walls that look different: somebody has to say which.
  const both = changed({ x: { a: [4, 1], b: [4, 4] } }, { openings: [door("o1", "x", 1, { ent: "binary_sensor.a" }), door("o2", "m", 2, { ent: "binary_sensor.b" })] }); assert.equal(only(both).fix, null);
  const thick = changed({ x: { a: [4, 0], b: [4, 5], t: 0.3 } }, { openings: [] }), k = only(thick); assert.equal(k.fix, null); assert.deepEqual(k.choices.map((c) => c.id), ["first", "second", "fine"]); does(thick, {}, k, "second");
  none(changed({ m: { b: [4, 2.5] }, m2: { a: [4, 2.5], b: [4, 5] } })); none(house({ bodyList: [{ id: "k1", type: "house" }, { id: "k2", type: "garage" }], wallList: [...house().wallList, ...[[[8, 0], [11, 0]], [[11, 0], [11, 5]], [[11, 5], [8, 5]], [[8, 5], [8, 0]]].map(([a, b], i) => wall("g" + i, a, b, { body: "k2" }))] }));
});

test("rooms on top of each other are found, the one with a wall is right, and rooms side by side or over each other are none", () => {
  const p = { ...house(), room: [room("r1", "Kitchen", box(0, 0, 4.2, 5)), room("r2", "Hall", box(4, 0, 4, 5))] }, r = only(p); assert.deepEqual([r.sort, r.sure, r.rooms, r.fix.id], ["overlap", "sure", ["r1", "r2"], "first"]); assert.equal(r.fix.text, "Make Kitchen 20 cm smaller"); assert.deepEqual(does(p, {}, r).room[0].p, box(0, 0, 4, 5));
  // Without a wall between them nothing says who is right.
  const open = { ...p, wallList: p.wallList.filter((w) => w.id !== "m"), openings: [] }, q = only(open); assert.equal(q.fix, null); assert.deepEqual(q.choices.map((c) => c.id), ["first", "second", "fine"]); assert.deepEqual(does(open, {}, q, "second").room[1].p, box(4.2, 0, 3.8, 5));
  const all = only({ ...house(), room: [...house().room, room("r3", "Pantry", box(1, 1, 1, 1))] }); assert.deepEqual([all.sort, all.sure, all.fix], ["overlap", "likely", null]); assert.match(all.text, /Pantry lies inside Kitchen/);
  none(house()); none(house({ storeys: 2, wallList: [...house().wallList, ...house().wallList.map((w) => ({ ...w, id: w.id + "2", storey: 1 }))], room: [...house().room, room("r3", "Loft", box(0, 0, 8, 5), { storey: 1 })] }));
});

test("a side without a wall towards the outside is found, and an open plan, a balcony, a terrace or a loft is none", () => {
  const p = changed({ e: null }), r = only(p); assert.deepEqual([r.sort, r.sure, r.rooms, r.fix], ["open", "likely", ["r2"], null]); assert.match(r.text, /Hall has no wall towards the outside for 500 cm/); const q = does(p, {}, r, "wall"); assert.deepEqual([q.wallList.length, q.wallList[4].t], [5, 0.15]); none(q);
  // The room is drawn beside its wall.
  const beside = { ...house(), room: [house().room[0], room("r2", "Hall", box(4, 0, 3.85, 5))] }, b = only(beside); assert.deepEqual([b.sort, b.fix.id, b.walls], ["open", "side", ["e"]]); assert.deepEqual(does(beside, {}, b).room[1].p, box(4, 0, 4, 5));
  none(changed({ m: null })); const more = (x) => ({ ...house(), room: [...house().room, x] }); none(more(room("r3", "Balcony", box(8, 0, 2, 5), { type: "balcony" }))); none(more(room("r3", "Terrace", box(8, 0, 2, 5))));
  none(house({ storeys: 2, wallList: [...house().wallList, ...house().wallList.filter((w) => w.id !== "m").map((w) => ({ ...w, id: w.id + "2", storey: 1 }))], room: [...house().room, room("r3", "Loft", box(0, 0, 3, 5), { storey: 1 })] })); none({ ...house(), wallList: [], openings: [] });
});

test("a door that reaches out of its wall goes in again or to the wall where it is drawn, and one at the very end is right", () => {
  const p = { ...house(), openings: [door("o1", "m", 4.8)] }, r = only(p); assert.deepEqual([r.sort, r.sure, r.openings, r.fix.id, r.at], ["outside", "sure", ["o1"], "slide", [4, 4.8]]); assert.match(r.text, /reaches 25 cm out of wall 5/); assert.equal(does(p, {}, r).openings[0].pos, 4.5);
  // Two walls in one line, as when a house is split at a door: it stands between them, or whole in the other one.
  const line = (pos) => ({ ...changed({ s: null, s1: { a: [8, 5], b: [4, 5] }, s2: { a: [4, 5], b: [0, 5] } }), openings: [door("o1", "s1", pos)] }), whole = only(line(5)); assert.equal(whole.fix.id, "next"); assert.deepEqual(does(line(5), {}, whole).openings[0], { ...door("o1", "s2", 1) });
  const between = only(line(4)); assert.equal(between.fix, null); assert.deepEqual(between.choices.map((c) => c.id), ["slide", "over", "away"]); assert.equal(does(line(4), {}, between, "over").openings[0].wall, "s2");
  const wide = only({ ...house(), openings: [door("o1", "m", 2, { width: 6 })] }); assert.equal(wide.fix, null); const lost = { ...house(), openings: [door("o1", "gone", 2)] }; assert.deepEqual(only(lost).choices.map((c) => c.id), ["away"]); assert.equal(does(lost, {}, only(lost), "away").openings.length, 0);
  none({ ...house(), openings: [door("o1", "m", 4.5), door("o2", "m", 0.5)] });
  const round = (pos) => ({ ...house(), room: [], wallList: [wall("t", [0, 0], [4, 0], { arc: 180 })], openings: [door("o1", "t", pos)] }); assert.equal(only(round(6.2)).sort, "outside"); none(round(5.7));   // 6.28 m along the wall, 4 m straight across
});

test("a room without an area is found, linked when there is one answer, and one that is to have none is left alone", () => {
  const h = hass({ areas: { kitchen: { area_id: "kitchen", name: "Kitchen" }, down: { area_id: "down", name: "Hall downstairs" } } }), rows = review(house(), { hass: h }); assert.deepEqual(rows.map((r) => [r.sort, r.sure]), [["noarea", "likely"], ["noroom", "maybe"]]);
  assert.deepEqual([rows[0].fix, rows[0].at], [{ id: "area:down", text: "Hall downstairs" }, [6, 2.5]]); const q = does(house(), { hass: h }, rows[0]); assert.equal(q.room[1].area_id, "down"); none(q, { hass: h });
  const no = does(house(), { hass: h }, rows[0], "none"); assert.equal(no.room[1].noArea, true); assert.ok(!sorts(no, { hass: h }).includes("noarea"));
  const lost = { ...house(), room: house().room.map((r) => (r.id === "r2" ? { ...r, area_id: "old" } : r)) }, l = review(lost, { hass: h })[0]; assert.deepEqual([l.sort, l.sure, l.area], ["noarea", "sure", "old"]); none(lost, { hass: { ...h, areas: {} } });   // Home Assistant has not answered
  // Two halls and two areas for them: a question.
  const two = hass({ areas: { kitchen: { area_id: "kitchen", name: "Kitchen" }, a: { area_id: "a", name: "Hall up" }, b: { area_id: "b", name: "Hall down" } } }), t = review(house(), { hass: two })[0]; assert.equal(t.fix, null); assert.deepEqual(t.choices.map((c) => c.id), ["area:a", "area:b", "none"]);
});

test("an area without a room is found with its lights, and the garden is none", () => {
  const h = hass({ areas: { ...hass().areas, cellar: { area_id: "cellar", name: "Cellar" }, garden: { area_id: "garden", name: "Garden" } }, entities: { "light.cellar": { area_id: "cellar" } }, states: { "light.cellar": state("Cellar") } }), r = only(house(), { hass: h });
  assert.deepEqual([r.sort, r.sure, r.area, r.at, r.fix], ["noroom", "likely", "cellar", null, null]); assert.equal(r.text, "The area Cellar has no room, and one light waits for it."); const q = does(house(), { hass: h }, r, "fine"); none(q, { hass: h }); none(house(), { hass: hass() });
  const none0 = { ...house(), room: house().room.map((x) => (x.id === "r2" ? { ...x, noArea: true } : x)) }; none(none0, { hass: hass() });   // Hall is to have no area, so the area Hall is no mistake either
});

test("a light without an area and a sensor that fits one door only are not in the drawing, and what is placed by hand or a part of another lamp is", () => {
  const h = hass({ entities: { "light.a": {}, "light.b": { area_id: "hall" }, "light.c": {}, "light.group": {}, "light.strip_segment_1": {} }, states: { "light.a": state("Floor lamp"), "light.b": state("B"), "light.c": state("C"), "light.group": state("All", { entity_id: ["light.a"] }), "light.strip_segment_1": state("Part") } }), r = only(house(), { hass: h, placed: ["light.c"] });
  assert.deepEqual([r.sort, r.entity, r.text], ["unplaced", "light.a", "Floor lamp has no area in Home Assistant, so it is in no room."]); none({ ...house(), items: { q: { type: "floorLamp", m: [30, 30, 120], x: 1, z: 1, ent: "light.a" } } }, { hass: h, placed: ["light.c"] });
  const p = { ...house(), room: house().room.map((x, i) => ({ ...x, area_id: ["kitchen", "hall"][i] })), openings: [door("o2", "s", 2)] }, s = hass({ entities: { "binary_sensor.front": { area_id: "hall" } }, states: { "binary_sensor.front": state("Front door", { device_class: "door" }) } }), d = only(p, { hass: s });
  assert.deepEqual([d.sort, d.fix.id, d.openings], ["unplaced", "link", ["o2"]]); const q = does(p, { hass: s }, d); assert.equal(q.openings[0].ent, "binary_sensor.front"); none(q, { hass: s }); none({ ...p, openings: [door("o2", "s", 2), door("o3", "s", 1)] }, { hass: s });   // two doors: it may be either
});

test("a device that is gone from Home Assistant is found wherever the drawing names it, and nothing is said while it starts", () => {
  const p = { ...house(), openings: [door("o1", "m", 2, { ent: "binary_sensor.old" })], items: { tv: { type: "tv", nameLabel: "TV", m: [100, 10, 60], x: 1, z: 1, ent: "media_player.tv" } }, tree: [{ x: 1, z: 9, species: "birch", lamps: ["light.x", "light.y"] }] };
  const S = { "media_player.tv": state("TV"), "light.x": state("X"), "light.y": state("Y"), "binary_sensor.old": state("Door") }, less = (...l) => hass({ states: Object.fromEntries(Object.entries(S).filter(([k]) => !l.includes(k))) }); none(p, { hass: hass({ states: S }) });
  const r = only(p, { hass: less("binary_sensor.old") }); assert.deepEqual([r.sort, r.sure, r.entity, r.openings, r.at, r.fix], ["gone", "sure", "binary_sensor.old", ["o1"], [4, 2], null]); assert.equal(does(p, { hass: less("binary_sensor.old") }, r, "unlink").openings[0].ent, null);
  const t = only(p, { hass: less("light.y") }), q = does(p, { hass: less("light.y") }, t, "unlink"); assert.deepEqual(q.tree[0].lamps, ["light.x"]); const tv = only(p, { hass: less("media_player.tv") }); assert.deepEqual([tv.items, tv.storey], [["tv"], 0]); assert.ok(!("ent" in does(p, { hass: less("media_player.tv") }, tv, "unlink").items.tv));
  assert.equal(only(p, { hass: { ...less("light.y"), entities: { "light.y": { area_id: "hall" } } } }).sure, "likely");   // there, but turned off
  none(p, { hass: { ...less("light.y"), config: { state: "STARTING" } } }); none(p, { hass: { ...less("light.y"), states: {} } });
  // The new device in the same room is the first one that is offered.
  const L = { ...p, room: p.room.map((x, i) => ({ ...x, area_id: ["kitchen", "hall"][i] })), openings: [door("o2", "s", 2, { ent: "binary_sensor.old" })] }, h = less("binary_sensor.old"); h.states["binary_sensor.new"] = state("New", { device_class: "door" }); h.entities = { "binary_sensor.new": { area_id: "hall" } }; const n = only(L, { hass: h }); assert.equal(n.choices[0].id, "ent:binary_sensor.new"); assert.equal(does(L, { hass: h }, n, "ent:binary_sensor.new").openings[0].ent, "binary_sensor.new");
});

test("what is meant is not asked about again, also after the drawing is saved, until it is another gap or somebody asks", () => {
  const p = changed({ m: { b: [4, 4.9] } }), r = only(p), q = does(p, {}, r, "fine"); none(q); const saved = stored(q); none(saved); assert.equal(review(saved, {}, { all: true })[0].meant, true);
  assert.equal(review({ ...saved, wallList: saved.wallList.map((w) => (w.id === "m" ? { ...w, b: [4, 4.8] } : w)) }).length, 1); const again = mend(saved, {}, r.key, "ask").plan; assert.equal(review(again).length, 1); assert.ok(!again.kept);
  const clear = { walls: [], rooms: [], openings: [] }; assert.deepEqual(mend(p, {}, "gap:x", "join"), { ok: false, why: "gone", ...clear }); assert.deepEqual(mend(p, {}, r.key, "x"), { ok: false, why: "no", ...clear });
});

test("a wall is cut before and after a door and never through it, straight or round", () => {
  for (const arc of [0, 60, -180]) {
    const w = wall("v", [0, 0], [10, 0], arc ? { arc, locked: true } : { locked: true }), L = lengthOf(w), s = { walls: [w], openings: [door("o", "v", L / 2, { width: 1 }), door("p", "v", 1, { width: 0.8 })] }, was = JSON.stringify(s), o = s.openings[0], [from, to] = [openingAt(w, o).s0, openingAt(w, o).s1], places = s.openings.map((q) => pointAt(w, q.pos).p);
    for (const at of [L / 2 - 1.5, from - 0.05, to + 0.05, L / 2 + 1.5]) {
      const x = splitWall(s, "v", at, "new"); assert.ok(x.ok, `${arc} at ${at}: ${x.why}`); assert.equal(x.openings[0].wall, at < L / 2 ? "new" : "v"); assert.equal(x.openings[1].wall, "v"); assert.deepEqual(x.walls.map((q) => q.id), ["v", "new"]); assert.deepEqual(x.walls[0].b, x.walls[1].a); assert.ok(x.walls.every((q) => !("locked" in q)));
      assert.ok(Math.abs(lengthOf(x.walls[0]) + lengthOf(x.walls[1]) - L) < 0.02);
      x.openings.forEach((q, i) => { const v = x.walls.find((k) => k.id === q.wall), p = pointAt(v, q.pos).p; assert.ok(Math.hypot(p[0] - places[i][0], p[1] - places[i][1]) < 0.012, `${arc} at ${at}: the door moved`); const e = openingAt(v, q); assert.ok(e.s0 > 0.045 && e.s1 < lengthOf(v) - 0.045); });
    }
    for (const at of [from, from + 0.1, L / 2, to]) { const x = splitWall(s, "v", at, "new"); assert.deepEqual([x.ok, x.why, x.openings], [false, "opening", ["o"]]); assert.equal(x.near.length, 2); for (const v of x.near) assert.ok(splitWall(s, "v", v, "new").ok); }
    assert.equal(splitWall(s, "v", 0.02, "new").why, "short"); assert.equal(splitWall(s, "x", 1, "new").why, "none"); assert.equal(JSON.stringify(s), was);
  }
  assert.deepEqual(closedTo(wall("v", [0, 0], [10, 0]), [door("a", "v", 2), door("b", "v", 2.92), door("c", "v", 6)]).map((x) => x.openings), [["a", "b"], ["c"]]);
});

test("200 walls are looked through without more work than is needed", () => {
  const N = 9, walls = [], rooms = []; for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) { walls.push(wall(`h${i}_${j}`, [j * 3, i * 3], [j * 3 + 3, i * 3]), wall(`v${i}_${j}`, [i * 3, j * 3], [i * 3, j * 3 + 3])); if (i < N) rooms.push(room(`r${i}_${j}`, `Room ${i} ${j}`, box(j * 3, i * 3, 3, 3))); }
  walls.push(...Array.from({ length: 200 - walls.length }, (_, i) => wall("x" + i, [40 + i, 0], [40 + i, 4]))); const p = house({ wallList: walls, room: rooms, openings: walls.slice(0, 150).map((w, i) => door("o" + i, w.id, 1.5)) }); assert.deepEqual([p.wallList.length, p.room.length, p.openings.length], [200, 81, 150]);
  // Every wall 6 cm too short: as bad as it gets.
  const bad = { ...p, wallList: p.wallList.map((w, i) => (i % 2 ? { ...w, b: [w.b[0] - (w.b[0] > w.a[0] ? 0.06 : 0), w.b[1] - (w.b[1] > w.a[1] ? 0.06 : 0)] } : w)) };
  // A place that is compared is read: q[0], q[1]. Reads and sums are the work, and are the same on a computer that is busy with something else.
  let reads = 0; const seen = (q) => new Proxy(q, { get(o, k) { if (k === "0" || k === "1") reads++; return Reflect.get(o, k); } }), work = (q) => { const own = { ...q, wallList: q.wallList.map((w) => ({ ...w, a: seen(w.a), b: seen(w.b) })) }; reads = sums = 0; const n = review(own).length; return { n, work: reads + sums }; };
  none(p); const right = work(p), wrong = work(bad); console.log(`# 200 walls: ${right.work} steps, with ${wrong.n} faults ${wrong.work} steps`); assert.ok(right.work > 0 && right.work < 200000, `${right.work} steps`); assert.ok(wrong.n > 50 && wrong.work < 600000, `${wrong.work} steps`);
});

test("a row is put right with the same answer as every other change: the new drawing, what goes along, or why not", () => {
  const p = changed({ m: { b: [4, 4.9] } }), r = review(p).find((q) => q.sort === "gap"); assert.ok(r?.fix, "the wall in the middle has come loose");
  const x = mend(p, {}, r.key, r.fix.id); assert.equal(x.ok, true); assert.equal(x.walls, x.plan.wallList); assert.equal(x.rooms, x.plan.room); assert.equal(x.openings, x.plan.openings);
  for (const k of ["rooms", "openings"]) assert.ok(Array.isArray(x.follows[k])); for (const k of ["sizes", "breaks", "mends"]) assert.ok(Array.isArray(x[k]));
  // A wall whose length is locked is not made longer by a press in the list either.
  const held = { ...p, wallList: p.wallList.map((w) => (w.id === "m" ? { ...w, locked: true } : w)) }, no = mend(held, {}, r.key, r.fix.id);
  assert.deepEqual(no, { ok: false, why: "locked", walls: ["m"], rooms: [], openings: [] });
});

test("a door whose wall is gone can be taken away, and nothing goes along", () => {
  const p = { ...house(), openings: [door("o1", "lost", 2)] }, r = review(p).find((q) => q.sort === "outside"), x = mend(p, {}, r.key, "away"); assert.ok(x.ok); assert.deepEqual(x.follows, { rooms: [], openings: [] });
});
