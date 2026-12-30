/* A measure and the drawing differ: move one wall, move the other, or keep the difference. fn/measure-choice.js */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { choices } = await import(F + "measure-choice.js"), { checkRoom, withMeasure, limitOf } = await import(F + "measure-check.js"), { acceptedOf } = await import(F + "measure-source.js"), { normPlan } = await import(F + "planbuild.js"), { planForm } = await import(F + "planbuild-format.js"), { lineOf, slide } = await import(F + "wall-slide.js"), { inFeetWords, readFeet } = await import(F + "feet.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), door = (id, w, pos, x = {}) => ({ id, wall: w, type: "door", pos, width: 0.9, height: 2, sill: 0, hingeSide: "side", out: 1, ent: null, ...x });
const freeze = (x) => { if (x && typeof x === "object") { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
/** Office, kitchen and hall in a row above a living room. The kitchen is measured 4.05 m and drawn 4.09, 4 cm too wide. */
const house = (more = {}) => freeze({
  walls: [wall("n0", [0, 0], [3, 0]), wall("n1", [3, 0], [7.24, 0]), wall("n2", [7.24, 0], [10, 0]), wall("e1", [10, 0], [10, 4]), wall("e2", [10, 4], [10, 9]), wall("s", [10, 9], [0, 9]), wall("w2", [0, 9], [0, 4]), wall("w1", [0, 4], [0, 0]), wall("l", [3, 0], [3, 4]), wall("r", [7.24, 0], [7.24, 4], more.right), wall("h0", [0, 4], [3, 4]), wall("h1", [3, 4], [7.24, 4]), wall("h2", [7.24, 4], [10, 4], more.hall)],
  rooms: [{ id: "office", nameLabel: "Office", p: box(0, 0, 3, 4), storey: 0 }, { id: "kitchen", nameLabel: "Kitchen", p: box(3, 0, 7.24, 4), storey: 0, measured: [{ what: "width", m: more.m ?? 4.05 }] }, { id: "hall", nameLabel: "Hall", p: box(7.24, 0, 10, 4), storey: 0, ...more.hallRoom }, { id: "living", nameLabel: "Living room", p: box(0, 4, 10, 9), storey: 0 }],
  openings: [door("d", "r", 2), door("g", "l", 1, { type: "windowPane" }), door("v", "n2", 1.4, { type: "windowPane" }), door("x", "h1", 1)] });
const W = (s, id) => s.walls.find((w) => w.id === id), R = (s, id) => s.rooms.find((r) => r.id === id), ok = (s) => checkRoom(R(s, "kitchen"), s.walls).items[0].ok, whole = (s) => { const n = normPlan({ storeys: 2, wallList: s.walls, room: s.rooms, openings: s.openings }); assert.deepEqual(n.wallList.map((w) => [w.id, w.a, w.b]), s.walls.map((w) => [w.id, w.a, w.b])); assert.deepEqual(n.openings.map((o) => [o.id, o.wall, o.pos]), s.openings.map((o) => [o.id, o.wall, o.pos])); };

test("4 cm too wide: the wall to the right, the wall to the left, or keep it. What goes along is counted first", () => {
  const s = house(), x = choices(s, "kitchen", "width", "a pipe behind the panel"); assert.deepEqual([x.cm, x.wayOff, x.m, x.drawn], [4, "wide", 4.05, 4.09]); const [right, left, keep] = x.answers; assert.deepEqual(x.answers.map((a) => [a.way, a.ok]), [["after", true], ["before", true], ["keep", true]]);
  assert.deepEqual([right.side, right.wall, right.by], ["right", "r", [-0.04, 0]]); assert.deepEqual(right.follows, { rooms: ["hall"], openings: ["d"] }, "the door in the wall. The windows stand still"); assert.deepEqual(right.sizes, [{ id: "hall", what: "width", from: 2.61, to: 2.65 }]); assert.ok(ok(right)); whole(right);
  assert.deepEqual([left.side, left.wall, left.by], ["left", "l", [0.04, 0]]); assert.deepEqual(left.follows, { rooms: ["office"], openings: ["g"] }); assert.deepEqual(left.sizes, [{ id: "office", what: "width", from: 2.85, to: 2.89 }]); assert.ok(ok(left)); whole(left);
  assert.equal(keep.walls, s.walls); assert.equal(keep.openings, s.openings); assert.deepEqual(keep.rooms.map((r, i) => r === s.rooms[i]), [true, false, true, true]); assert.deepEqual(R(keep, "kitchen").p, R(s, "kitchen").p); assert.deepEqual(acceptedOf(R(keep, "kitchen"), s.walls, "width"), { m: 4.05, drawn: 4.09, note: "a pipe behind the panel" });
  assert.equal(R(right, "office"), R(s, "office"), "what did not change is the same object"); assert.equal(R(right, "living"), R(s, "living"));
});
test("too narrow goes the other way, and the depth has a wall above and one below", () => {
  const n = choices(house({ m: 4.13 }), "kitchen", "width").answers; assert.deepEqual(n.slice(0, 2).map((a) => a.by), [[0.04, 0], [-0.04, 0]]); assert.ok(n.slice(0, 2).every(ok));
  const s = house(), d = { ...s, rooms: s.rooms.map((r) => (r.id === "living" ? { ...r, measured: [{ what: "depth", m: 4.81 }] } : r)) }, [low, up] = choices(d, "living", "depth").answers; assert.deepEqual([low.side, low.wall, up.side], ["lower", "s", "upper"]); assert.deepEqual(up.followed.length, 2, "the whole straight wall"); assert.deepEqual(up.follows.rooms, ["office", "kitchen", "hall"]); assert.deepEqual(up.follows.openings, ["x"], "the doors in the walls that get longer stand where they stood");
});
test("the same in feet and inches", () => {
  const m = readFeet("13′ 3½″"), s = house({ m }), x = choices(s, "kitchen", "width"); assert.equal(inFeetWords(`Drawn ${x.cm} cm too wide.`), "Drawn 1½″ too wide."); for (const a of x.answers.slice(0, 2)) { assert.ok(a.ok && ok(a)); whole(a); }
  assert.equal(inFeetWords(`${x.answers[0].sizes[0].to.toFixed(2)} m`), "8′ 8½″"); assert.equal(x.answers[2].ok, true); assert.ok(acceptedOf(R(x.answers[2], "kitchen"), s.walls, "width")); assert.deepEqual(x.answers.map((a) => a.follows.rooms.length), [1, 1, 0]);
});
test("a wall that would change one with a locked length says so, and the other one still goes", () => {
  const [right, left, keep] = choices(house({ hall: { locked: true } }), "kitchen", "width").answers; assert.deepEqual([right.ok, right.why, right.walls, right.side], [false, "locked", ["h2"], "right"]); assert.equal(left.ok, true); assert.equal(keep.ok, true);
  assert.equal(choices(house({ right: { locked: true } }), "kitchen", "width").answers[0].ok, true, "a locked wall can be moved: its length is the same");
});
test("no room for a door, a room that gets too small and a side without a wall say why", () => {
  const s = house({ m: 5.7 }), [right] = choices(s, "kitchen", "width").answers; assert.deepEqual([right.ok, right.why, right.openings], [false, "opening", ["v"]]);
  const t = choices({ ...house({ m: 6.6 }), openings: [] }, "kitchen", "width").answers; assert.deepEqual([t[0].ok, t[0].why], [false, "short"]); const none = { ...s, walls: s.walls.filter((w) => w.id !== "l") };
  const n = choices({ ...none, openings: s.openings.filter((o) => o.wall !== "l"), rooms: s.rooms.map((r) => (r.id === "kitchen" ? { ...r, measured: [{ what: "width", m: 4.05 }] } : r)) }, "kitchen", "width").answers; assert.deepEqual([n[1].ok, n[1].why, n[1].side, n[0].ok], [false, "nowall", "left", true]);
});
test("what was right and is not any longer is told, and what gets right", () => {
  const s = house({ hallRoom: { measured: [{ what: "width", m: 2.61 }] } }), [right, left] = choices(s, "kitchen", "width").answers; assert.deepEqual(right.breaks, [{ id: "hall", what: "width", m: 2.61, now: 2.65, by: "measured" }]); assert.deepEqual(left.breaks, []);
  const both = choices(house({ hallRoom: { measured: [{ what: "width", m: 2.65 }] } }), "kitchen", "width").answers[0]; assert.deepEqual([both.breaks, both.mends.map((q) => q.id)], [[], ["hall"]]);
  assert.deepEqual(choices(house({ hallRoom: { size_from: "guess", written: [{ what: "width", m: 2.61 }] } }), "kitchen", "width").answers[0].breaks, [{ id: "hall", what: "width", m: 2.61, now: 2.65, by: "written" }]);
});
test("corner to corner is not decided by one wall, one side of an L is, and a right measure has no answers", () => {
  const s = house(), k = R(s, "kitchen"), on = (measured) => ({ ...s, rooms: s.rooms.map((r) => (r === k ? { ...r, measured } : r)) }); const d = choices(on([{ what: [0, 2], corners: 4, m: 5.5 }]), "kitchen", [0, 2]); assert.deepEqual(d.answers.map((a) => [a.ok, a.why]), [[false, "across"], [false, "across"], [true, undefined]]);
  assert.equal(choices(on([{ what: "width", m: 4.09 }]), "kitchen", "width"), null); assert.equal(choices(on([]), "kitchen", "width"), null); assert.equal(choices(s, "gone", "width"), null); assert.equal(choices(on([{ what: [0, 1], corners: 4, m: 4.05 }]), "kitchen", [0, 1]).answers[0].by[0], -0.04);
  const L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]], l = freeze({ walls: L.map((a, i) => wall("l" + i, a, L[(i + 1) % 6])), rooms: [{ id: "L", p: L, storey: 0, measured: [{ what: [0, 5], corners: 6, m: 3.81 }] }], openings: [] }); const a = choices(l, "L", [0, 5]).answers; assert.deepEqual(a.map((x) => [x.ok, x.side, x.wall]), [[true, "lower", "l4"], [true, "upper", "l0"], [true, undefined, undefined]]);
  for (const x of a.slice(0, 2)) assert.ok(checkRoom(x.rooms[0], x.walls).items[0].ok);
});
test("a house that lies askew: the wall moves along itself and the measure is right", () => {
  const g = 25 * Math.PI / 180, t = ([x, y]) => [Math.round((x * Math.cos(g) - y * Math.sin(g)) * 1e4) / 1e4, Math.round((x * Math.sin(g) + y * Math.cos(g)) * 1e4) / 1e4], s = house(), q = freeze({ ...s, walls: s.walls.map((w) => ({ ...w, a: t(w.a), b: t(w.b) })), rooms: s.rooms.map((r) => ({ ...r, p: r.p.map(t) })) });
  for (const a of choices(q, "kitchen", "width").answers.slice(0, 2)) { assert.equal(a.ok, true, a.why); assert.ok(ok(a)); assert.equal(a.follows.rooms.length, 1); }
});
test("only the floor of the room moves, and the wall above that stood in line with it is told", () => {
  const s = house(), up = s.walls.filter((w) => ["l", "r"].includes(w.id)).map((w) => ({ ...w, id: "u" + w.id, storey: 1 })), [right, left] = choices({ ...s, walls: [...s.walls, ...up] }, "kitchen", "width").answers; assert.deepEqual([right.apart, left.apart], [["ur"], ["ul"]]); assert.equal(W(right, "ur"), up[1]);
});
test("the same wall ends where wall-slide.js puts it", () => {
  const s = house(), [right] = choices(s, "kitchen", "width").answers, line = lineOf(s.walls, "r"), x = slide(line, -0.04 * line.n[0], s.walls, s.rooms, s.openings); assert.deepEqual(right.walls.map((w) => [w.a, w.b]), x.walls.map((w) => [w.a, w.b])); assert.deepEqual(right.rooms.map((r) => r.p), x.rooms.map((r) => r.p));
});
test("1 000 measures in the example homes: every answer that can be done gives the measure, loses nothing, and leaves the drawing it was given alone", () => {
  let n = 11; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647, dir = new URL(F + "../demo_homes/", import.meta.url), homes = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).map((f) => { const x = JSON.parse(fs.readFileSync(new URL(f, dir), "utf8")), p = planForm(x.plan || x.drawing || x); return { walls: p.wallList, rooms: p.room, openings: p.openings }; }).filter((h) => h.walls.length && h.rooms.length); assert.ok(homes.length >= 4, String(homes.length));
  const said = { ok: 0, no: 0 }; for (let i = 0; i < 1000; i++) {
    const h = homes[i % homes.length], r = h.rooms[Math.floor(rnd() * h.rooms.length)], C = checkRoom({ ...r, measured: [{ what: "width", m: 5 }] }, h.walls.filter((w) => (w.storey || 0) === (r.storey || 0))), what = C?.items.length ? (rnd() < 0.5 ? "width" : "depth") : [0, 1], at = h.walls.filter((w) => (w.storey || 0) === (r.storey || 0)), now = checkRoom({ ...r, measured: withMeasure(r, what, 5) }, at)?.items[0].drawn; if (!now) continue;
    const m = Math.round((now + (rnd() - 0.5) * (i % 3 ? 0.4 : 3)) * 100) / 100; if (m < 0.3) continue; const s = { ...h, rooms: h.rooms.map((q) => (q === r ? { ...q, measured: withMeasure(q, what, m) } : q)) }, was = JSON.stringify(s), x = choices(s, r.id, what); assert.equal(JSON.stringify(s), was); if (!x) { assert.ok(Math.abs(m - now) <= limitOf(m) + 1e-6); continue; }
    for (const a of x.answers) { if (!a.ok) { said.no++; assert.ok(a.why); continue; } said.ok++; for (const k of ["walls", "rooms", "openings"]) assert.deepEqual(a[k].map((q) => q.id), s[k].map((q) => q.id)); if (a.way !== "keep") assert.ok(checkRoom(a.rooms.find((q) => q.id === r.id), a.walls.filter((w) => (w.storey || 0) === (r.storey || 0))).items.every((q) => q.ok)); for (const o of a.openings) { const w = a.walls.find((q) => q.id === o.wall); assert.ok(o.pos - o.width / 2 > -0.01 && o.pos + o.width / 2 < Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) + 0.01); } }
  }
  assert.ok(said.ok > 1200, JSON.stringify(said)); assert.ok(said.no > 50, JSON.stringify(said));
});
