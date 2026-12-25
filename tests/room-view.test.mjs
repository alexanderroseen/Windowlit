import test from "node:test";
import assert from "node:assert/strict";
import { roomView, roomLamps, outerSide, openRooms, hidesRoom, innerBox, insideOut, MOST_LAMPS } from "../custom_components/windowlit/www/windowlit/fn/room-view.js";

const near = (a, b, d, text) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= d, `${text}: ${a} is not ${b}`));
// A real home, and the views that its published room pictures were computed with (projekt/bildlyft/plan.py): position and goal of the camera, angle, aspect.
// Rooms by the wing (x over 12.4 in the main house) are left out: there the plan took a wall between two rooms for an outer wall.
const HOME = { tv: [[0, -0.39, 4.02, 3.51], [4.02, -0.39, 7.92, 3.51]], dining: [[7.92, -0.39, 10.77, 3.51]], child: [[10.77, -0.39, 14.18, 3.51]], wardrobe: [[14.18, -0.39, 16.66, 3.51], [14.18, 3.51, 16.66, 4.58]], relax: [[16.66, -0.39, 19.85, 4.58]], laundry: [[16.66, 4.58, 19.85, 6.56]],
  corridor: [[6.53, 3.51, 14.18, 4.62]], hall: [[3.58, 3.51, 6.53, 5.42]], bedroom: [[0, 3.51, 3.58, 7.77]], kitchen: [[6.53, 4.62, 12.39, 7.77]], bath: [[12.39, 4.62, 14.18, 7.77]], entry: [[14.18, 4.58, 16.66, 6.56]], passage: [[13.27, -3.89, 14.45, -0.37]], office: [[14.45, -3.89, 19.85, -0.37]], garage: [[13.27, -7.91, 19.85, -3.89]] };
const FACIT = { tv: [[3.86, 15.472, 10.252], [3.86, 1.086, 1.262], 16.487, 1.976], dining: [[9.345, 10.175, 5.652], [9.345, 1.07, 1.211], 27.454, 0.797],
  bedroom: [[1.69, 10.671, 10.111], [1.69, 1.016, 5.402], 26.529, 1.008], kitchen: [[9.46, 12.465, 13.091], [9.46, 1.048, 5.957], 17.167, 1.787], office: [[17.25, 11.795, 4.362], [17.25, 1.042, -2.357], 19.654, 1.613] };
const others = (id) => Object.entries(HOME).filter(([o]) => o !== id).flatMap(([, b]) => b);

test("the view of every room is the one the published pictures have", () => {
  for (const [id, [pos, goal, fov, aspect]] of Object.entries(FACIT)) {
    const v = roomView(HOME[id], others(id));
    near(v.pos, pos, 0.12, id + " camera"); near(v.goal, goal, 0.12, id + " goal"); near([v.fov], [fov], 0.4, id + " angle"); near([v.w / v.h], [aspect], 0.03, id + " aspect");
    assert.ok(v.w % 8 === 0 && v.h % 8 === 0 && Math.abs(v.w * v.h - 9e5) < 3e4, `${id}: ${v.w} x ${v.h}`);
  }
});

test("the whole room is in the picture, from whichever side the house is looked at", () => {
  for (const az of [0, 90, 180, 270]) for (const id of Object.keys(HOME)) {
    const v = roomView(HOME[id], others(id), { az, y: 2.7 }), [x0, z0, x1, z1] = v.cut, all = [];
    for (const X of [x0, x1]) for (const Z of [z0, z1]) for (const Y of [2.7, 5.1]) all.push(v.at(X, Y, Z));
    assert.ok(all.every(Boolean), `${id} from ${az}`);
    assert.ok(Math.min(...all.map((p) => p[0])) < 0.02 && Math.max(...all.map((p) => p[0])) > 0.98, `${id} from ${az}: fills the width`);
    assert.equal(v.at(v.goal[0] * 2 - v.pos[0] + 500, 2.7, v.goal[2]), null, "outside the picture");
  }
  const a = roomView([[0, 0, 4, 3]], []), b = roomView([[-4, -3, 0, 0]], [], { az: 180 });   // the same room turned half a turn
  near(a.pos, [-b.pos[0], b.pos[1], -b.pos[2]], 1e-9, "turned"); assert.equal(a.fov.toFixed(6), b.fov.toFixed(6));
});

test("an outer wall follows whole, a wall to another room half", () => {
  const b = [0, 0, 4, 3];
  assert.equal(outerSide(b, 0, [[4.1, 0, 8, 3]]), true); assert.equal(outerSide(b, 2, [[4.1, 0, 8, 3]]), false); assert.equal(outerSide(b, 1, [[0, -3, 1, -0.2]]), false); assert.equal(outerSide(b, 1, [[4, -3, 6, 0]]), true, "a room that only touches the corner");
});

test("a lamp lights its room and the room it is open to, not the one behind the wall or the floor above", () => {
  const l = (entity, x, y, z) => ({ entity, at: [x, y, z] }), all = [l("near", 5, 2, 1), l("own", 1, 2, 1), l("far", 9, 2, 1), l("up", 1, 4.6, 1), l("behind", 1, 2, 5)];
  assert.deepEqual(roomLamps([[0, 0, 4, 3]], all).map((x) => x.entity), ["own"]);
  assert.deepEqual(roomLamps([[0, 0, 4, 3]], all, { open: [[4, 0, 12, 3]] }).map((x) => x.entity), ["own", "near"]);
  assert.deepEqual(roomLamps([[0, 0, 4, 3]], all, { y: 2.6 }).map((x) => x.entity), ["up"]);
  assert.equal(roomLamps([[0, 0, 4, 3]], Array.from({ length: 30 }, (_, i) => l("l" + i, 1, 2, 1))).length, MOST_LAMPS);
});

test("a room is open to the next one only through a gap that is wider than a door", () => {
  const a = [0, 0, 4, 4], b = [4.1, 0, 8, 4], below = [0, 4.1, 4, 8], far = [9, 0, 12, 4], face = (from, to, sign = 1, at = 4.05 - sign * 0.05) => ({ axis: 0, sign, at, from, to, m2: (to - from) * 2.4 });
  const under = { axis: 1, sign: -1, at: 4, from: 0, to: 4, m2: 9.6 };
  assert.deepEqual(openRooms([a], [b, below, far], [under]), [0], "no wall at all");
  assert.deepEqual(openRooms([a], [b, below, far], [face(0, 4), under]), [], "a whole wall");
  assert.deepEqual(openRooms([a], [b], [face(0, 1.5), face(2.4, 4)]), [], "a door");
  assert.deepEqual(openRooms([a], [b], [face(0, 1), face(3, 4)]), [0], "an opening of two metres");
  assert.deepEqual(openRooms([a], [b], [face(0, 1), face(3, 4), face(0, 1, -1), face(3, 4, -1)]), [0], "both faces of the same wall are not two walls");
  assert.deepEqual(openRooms([[0, -4.1, 4, -0.1], a], [b], []), [0], "a room of two parts is open where one of them is");
});

test("a curtain by the wall that is cut away is not seen, and the furniture there is", () => {
  const v = roomView([[-2.1, -0.1, 3.9, 3.9]]), hides = (...b) => hidesRoom(b, v.front, v.cut);
  assert.equal(hides(-0.5, 0, 3.63, 2.3, 2.37, 3.73), true, "a curtain");
  assert.equal(hides(-0.5, 0, -0.05, 2.3, 2.37, 0.05), false, "a curtain at the far wall");
  assert.equal(hides(0, 1.4, 3.4, 2, 2.2, 3.75), true, "a wall cupboard");
  assert.equal(hides(0, 0, 3.3, 1.8, 0.5, 3.75), false, "a bench");
  assert.equal(hides(0, 0, 3.3, 1, 2, 3.75), false, "a wardrobe");
  assert.equal(hides(8, 0, 3.63, 9, 2.37, 3.73), false, "a curtain in the next room");
  const w = roomView([[-2.1, -0.1, 3.9, 3.9]], [], { az: 90 }), [fx, fz] = w.front, at = fx > 0 ? [3.6, 3.7] : [-1.9, -1.8]; assert.equal(Math.abs(fx) + Math.abs(fz), 1);
  assert.equal(hidesRoom([at[0], 0, 1, at[1], 2.37, 3], w.front, w.cut), true, "seen from another side");
});

test("walls that are turned inside out give the same room", () => {
  const wall = (axis, a, b, turn) => [{ axis, sign: -turn, at: a, from: -0.3, to: 4.3, m2: 11 }, { axis, sign: turn, at: b, from: -0.3, to: 4.3, m2: 11 }];
  const home = (turn) => [wall(0, -0.08, 0.08, turn), wall(0, 3.92, 4.08, turn), wall(1, -0.08, 0.08, turn), wall(1, 3.92, 4.22, turn)].flat();
  assert.equal(insideOut(home(1)), false); assert.equal(insideOut(home(-1)), true); assert.equal(insideOut([]), false);
  const fixed = home(-1).map((f) => ({ ...f, sign: -f.sign }));
  for (const f of [home(1), fixed]) near(innerBox([[0, 0, 4, 4]], f), [0.08, 0.08, 3.92, 3.92], 0.011, "the room between its walls");
});
