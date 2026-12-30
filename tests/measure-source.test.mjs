/* Where a measure comes from: fn/measure-source.js. A house out of the areas in Home Assistant is a guess until somebody has measured it or written its measures, room by room. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const S = await import(F + "measure-source.js"), { withMeasure, drawnLength, checkHouse, checkRoom } = await import(F + "measure-check.js"), { areaRows, planOf } = await import(F + "plan-from-areas.js"), { check } = await import(F + "plan-check.js"), { lineOf, slide } = await import(F + "wall-slide.js"), { wallOn, insideSize } = await import(F + "room-inside.js"), { readFeet } = await import(F + "feet.js"), { choices } = await import(F + "measure-choice.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), guess = (id, p, x = {}) => ({ id, nameLabel: id, p, storey: 0, size_from: "guess", ...x });
const freeze = (x) => { if (x && typeof x === "object") { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
/** Kitchen and hall side by side above a living room that goes across both. */
const HOUSE = freeze({ openings: [], wallList: [wall("n1", [0, 0], [4, 0]), wall("n2", [4, 0], [7, 0]), wall("e1", [7, 0], [7, 3]), wall("e2", [7, 3], [7, 8]), wall("s", [7, 8], [0, 8]), wall("w2", [0, 8], [0, 3]), wall("w1", [0, 3], [0, 0]), wall("m", [4, 0], [4, 3]), wall("h1", [0, 3], [4, 3]), wall("h2", [4, 3], [7, 3])],
  room: [guess("kitchen", box(0, 0, 4, 3)), guess("hall", box(4, 0, 7, 3)), guess("living", box(0, 3, 7, 8))] });
const R = (p, id) => p.room.find((r) => r.id === id), W = (p, r) => p.wallList.filter((w) => (w.storey || 0) === (r.storey || 0)), set = (p, r) => ({ ...p, room: p.room.map((x) => (x.id === r.id ? r : x)) });
const tape = (p, id, what, m) => { const r = R(p, id), l = withMeasure(r, what, m), { measured, ...rest } = r; return set(p, l ? { ...rest, measured: l } : rest); };
/** Pulls the wall to the right of a room, or below it, until the room has the measure. Nothing is noted. */
function pull(p, id, what, m) {
  const r = R(p, id), z = insideSize(r.p, W(p, r)), line = lineOf(W(p, r), wallOn(z.across[what][0], W(p, r), lineOf)), k = what === "width" ? 0 : 1, x = slide(line, (m - z[what]) * Math.sign(line.n[k]), W(p, r), p.room.filter((q) => (q.storey || 0) === (r.storey || 0)), []);
  const put = (l, f) => l.map((q) => f.find((y) => y.id === q.id) || q); return { ...p, wallList: put(p.wallList, x.walls), room: put(p.room, x.rooms) };
}
const write = (p, id, what, m) => { const q = pull(p, id, what, m), r = R(q, id); return set(q, S.noteWritten(r, W(q, r), [what])); };
const open = (p, id) => S.sources(p).rooms.find((x) => x.id === id).guessed, state = (p, id, what) => S.sources(p).rooms.find((x) => x.id === id).spans.find((s) => s.what === what).state;

test("a drawing without guesses is not touched and not marked", () => {
  const p = freeze({ ...HOUSE, room: HOUSE.room.map(({ size_from, ...r }) => r) }), r = p.room[0];
  assert.equal(S.sources(p), null); assert.equal(S.noteWritten(r, p.wallList, ["width"]), r); assert.equal(S.noteWall(p.room, p.wallList, "n1")[0], r); assert.equal(S.noteCorners(r, r, p.wallList), r);
  assert.equal(S.sources({ ...p, room: [{ ...r, size_from: "picture" }] }), null, "a word from a newer Windowlit says nothing here"); assert.equal(S.sources({ wallList: [], room: [] }), null);
});
test("everything is a guess from the start, and a wall that is pulled is still a guess", () => {
  const x = S.sources(HOUSE); assert.deepEqual([x.all, x.left, x.share], [6, 6, 0]); assert.deepEqual(x.rooms.map((r) => r.guessed), [["width", "depth"], ["width", "depth"], ["width", "depth"]]);
  const p = pull(HOUSE, "kitchen", "width", 4.05); assert.equal(drawnLength(R(p, "kitchen"), p.wallList, "width"), 4.05); assert.equal(S.sources(p).left, 6); assert.equal(R(p, "kitchen").written, undefined);
});
test("a measure with the tape and one that is written are known, and what follows from them", () => {
  const p = tape(HOUSE, "kitchen", "width", 3.85); assert.equal(state(p, "kitchen", "width"), "measured"); assert.deepEqual(open(p, "kitchen"), ["depth"]);
  const q = write(p, "kitchen", "depth", 2.8); assert.deepEqual(R(q, "kitchen").written, [{ what: "depth", m: 2.8 }]); assert.equal(state(q, "kitchen", "depth"), "written"); assert.deepEqual(open(q, "kitchen"), []); assert.deepEqual(open(q, "hall"), ["width"], "the hall lies between the same walls"); assert.equal(state(q, "hall", "depth"), "follows");
  const w = write(q, "hall", "width", 2.9); assert.equal(state(w, "living", "width"), "follows", "the kitchen and the hall together"); assert.deepEqual([S.sources(w).left, S.sources(w).next.what], [1, "depth"]);
  const all = tape(w, "living", "depth", drawnLength(R(w, "living"), w.wallList, "depth")); assert.deepEqual([S.sources(all).left, S.sources(all).share, S.sources(all).next], [0, 1, null]);
});
test("a written measure is a guess again when its wall is pulled, and known again after a step back; the tape is not forgotten", () => {
  const p = write(HOUSE, "kitchen", "width", 4.05), q = pull(p, "kitchen", "width", 4.3); assert.deepEqual(open(p, "kitchen"), ["depth"]); assert.deepEqual(open(q, "kitchen"), ["width", "depth"]); assert.deepEqual(open(pull(q, "kitchen", "width", 4.05), "kitchen"), ["depth"]);
  const t = pull(tape(p, "kitchen", "width", 4.05), "kitchen", "width", 4.3); assert.equal(state(t, "kitchen", "width"), "measured"); assert.deepEqual(open(tape(t, "kitchen", "width", null), "kitchen"), ["width", "depth"], "the measure is taken away");
  assert.deepEqual(R(write(write(HOUSE, "hall", "width", 3.1), "kitchen", "width", 4.05), "hall").written.length, 1); assert.deepEqual(open(write(write(HOUSE, "hall", "width", 3.1), "kitchen", "width", 4.05), "hall"), ["width", "depth"], "the wall between them moved");
});
test("a measure that the drawing does not have says nothing about the rooms beside it, and next is to change the drawing", () => {
  let p = HOUSE; for (const [id, what, m] of [["kitchen", "width", 3.85], ["kitchen", "depth", 2.85], ["hall", "width", 2.8], ["living", "depth", 4.85]]) p = tape(p, id, what, m);   // the hall is drawn 2.85
  const x = S.sources(p); assert.equal(state(p, "hall", "width"), "measured"); assert.equal(state(p, "living", "width"), "guessed"); assert.deepEqual([x.left, x.next.why, x.next.room, x.next.what], [1, "draw", "hall", "width"]);
  const kept = set(p, S.withAccepted(R(p, "hall"), p.wallList, "width", "a cupboard")); assert.equal(S.sources(kept).next, null, "somebody chose that difference");
});
test("the length of a wall and the corners of a room can be written too", () => {
  const p = { ...HOUSE, room: S.noteWall(HOUSE.room, HOUSE.wallList, "n1") }; assert.deepEqual(R(p, "kitchen").written, [{ what: "width", m: 3.85 }]); assert.equal(R(p, "hall"), R(HOUSE, "hall"));
  assert.deepEqual(S.noteWall(HOUSE.room, HOUSE.wallList, "m").map((r) => r.written?.[0].what), ["depth", "depth", undefined], "both rooms have it as a side"); assert.deepEqual(S.noteWall(HOUSE.room, HOUSE.wallList, "gone"), HOUSE.room);
  const wide = pull(HOUSE, "kitchen", "width", 4.05); assert.deepEqual(S.noteCorners(R(HOUSE, "kitchen"), R(wide, "kitchen"), wide.wallList).written, [{ what: "width", m: 4.05 }], "only the side that got another length");
  const L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]], l = { openings: [], room: [guess("L", L)], wallList: L.map((a, i) => wall("l" + i, a, L[(i + 1) % 6])) }; const q = { ...l, room: S.noteWall(l.room, l.wallList, "l5") }; assert.deepEqual(q.room[0].written, [{ what: [0, 5], corners: 6, m: 3.85 }]); assert.equal(S.sources(q).rooms[0].spans.find((s) => String(s.what) === "5,0").state, "written"); assert.equal(S.sources(q).left, 5, "the two sides across from it are only known together");
  assert.equal(S.standing({ ...q.room[0], p: box(0, 0, 5, 4) }, q.wallList).length, 0, "never put on another corner");
});
test("a difference is kept with a note for as long as the measure and the drawing are the same", () => {
  const p = tape(HOUSE, "kitchen", "width", 3.81), r = freeze(S.withAccepted(R(p, "kitchen"), p.wallList, "width", "  the wall is\n thicker here ")); assert.deepEqual(r.accepted, [{ what: "width", m: 3.81, drawn: 3.85, note: "the wall is thicker here" }]);
  assert.deepEqual(S.acceptedOf(r, p.wallList, "width"), { m: 3.81, drawn: 3.85, note: "the wall is thicker here" }); assert.equal(S.acceptedOf(r, p.wallList, "depth"), null);
  assert.equal(S.acceptedOf({ ...r, measured: [{ what: "width", m: 3.8 }] }, p.wallList, "width"), null, "measured again"); const q = pull(set(p, r), "kitchen", "width", 3.9); assert.equal(S.acceptedOf(R(q, "kitchen"), q.wallList, "width"), null, "the wall is pulled");
  assert.equal("accepted" in S.withAccepted(r, p.wallList, "width", null), false); assert.equal("note" in S.withAccepted(r, p.wallList, "width", "").accepted[0], false); assert.equal(S.withAccepted(r, p.wallList, "width", "x".repeat(999)).accepted[0].note.length, S.NOTE);
  for (const accepted of ["x", [null], [{ what: "width" }], [{ what: "width", m: 1, drawn: "1" }]]) assert.equal(S.acceptedOf({ ...r, accepted }, p.wallList, "width"), null);
});
/** A house of two floors out of the areas, as the drawing tool gets it. */
function fromAreas() {
  const h = { areas: {}, floors: { g: { floor_id: "g", name: "Ground", level: 0 }, u: { floor_id: "u", name: "Up", level: 1 } }, devices: {}, entities: {}, states: {} }; for (const [name, f] of [["Hall", "g"], ["Living room", "g"], ["Kitchen", "g"], ["Bathroom", "g"], ["Office", "g"], ["Landing", "u"], ["Bedroom", "u"], ["Leo", "u"], ["Ada", "u"]]) { const id = name.toLowerCase().replace(/\W+/g, "_"); h.areas[id] = { area_id: id, name, floor_id: f }; }
  const A = areaRows(h), d = planOf(A.rows, A), p = check(d, { areas: h.areas, states: {} }).plan; return { ...p, room: p.room.map((r) => ({ ...r, size_from: "guess" })) };
}
test("a guessed house is measured room by room until nothing is a guess, in metres and in feet and inches", () => {
  for (const feet of [false, true]) {
    let p = fromAreas(), steps = 0, measured = 0; const first = S.sources(p); assert.equal(first.left, first.all); assert.equal(first.all, 18);
    for (let x; (x = S.sources(p).next); steps++) {
      assert.ok(steps < 40, "it ends"); if (x.why === "square") break; assert.ok(["most", "draw"].includes(x.why), x.why);
      const off = feet ? 0.0254 * 1.5 : 0.04, m = feet ? readFeet(`${Math.floor((x.m + off) / 0.3048)}′ ${Math.round(((x.m + off) % 0.3048) / 0.0127) / 2}″`) : Math.round((x.m + off) * 100) / 100;
      if (x.why === "most") { assert.ok(open(p, x.room).some((w) => String(w) === String(x.what))); p = tape(p, x.room, x.what, m); measured++; }
      const a = choices({ walls: p.wallList, rooms: p.room, openings: p.openings }, x.room, x.what).answers.filter((q) => q.ok && q.way !== "keep").sort((q, z) => q.breaks.length - z.breaks.length)[0]; p = { ...p, wallList: a.walls, room: a.rooms, openings: a.openings };   // the wall that spoils the least
      assert.ok(!open(p, x.room).some((w) => String(w) === String(x.what))); if (measured % 2 && x.why === "most" && !a.breaks.length) { p = tape(p, x.room, x.what, null); const r = R(p, x.room); p = set(p, S.noteWritten(r, W(p, r), [x.what])); assert.equal(state(p, x.room, x.what), "written"); }
    }
    assert.equal(S.sources(p).left, 0); assert.ok(measured < first.all, `the walls are shared: ${measured} measures are enough for ${first.all}`); for (const r of p.room) assert.ok((checkRoom(r, W(p, r)).items).every((i) => i.ok), "the drawing has every measure"); assert.ok(checkHouse(p).share < 1, "what is written is not measured with a tape");
  }
});
test("a large house is counted in no time", () => {
  const wallList = [], room = []; for (let i = 0; i < 60; i++) { const x = (i % 10) * 4, y = Math.floor(i / 10) * 3, P = box(x, y, x + 4, y + 3); room.push(guess("r" + i, P, i % 3 ? { written: [{ what: "width", m: 3.85 }] } : {})); P.forEach((a, k) => wallList.push(wall(`w${i}-${k}`, a, P[(k + 1) % 4]))); }
  const t = performance.now(); assert.ok(S.sources({ wallList, room, openings: [] }).left > 0); const ms = performance.now() - t; assert.ok(ms < 1500, `${ms} ms`);
});
