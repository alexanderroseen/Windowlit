import test from "node:test";
import assert from "node:assert/strict";
const { middleNear, onPicture, onto, pixelOf, settled, suggestThickness, wallInPicture, wallNear } = await import("../custom_components/windowlit/www/windowlit/fn/picture-walls.js"), { insideSize } = await import("../custom_components/windowlit/www/windowlit/fn/room-inside.js");
/** A picture with walls in it: rows [x0, y0, x1, y1] in metres are black. soft: how many pixels the edge is spread over, as in a photo or a JPEG. */
function picture({ mpp = 0.01, rotation = 0, soft = 1, black = 20, white = 245, dots = 0 }, boxes) {
  const b = Math.round(6 / mpp), h = Math.round(5 / mpp), px = boxes.map((q) => q.map((v) => v / mpp)); let seed = 3; const noise = Array.from({ length: 997 }, () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * dots);
  const cover = (x, y) => Math.max(0, ...px.map(([x0, y0, x1, y1]) => { const c = (v, a, z) => Math.max(0, Math.min(1, (Math.min(v - a, z - v)) / soft + 0.5)); return c(x + 0.5, x0, x1) * c(y + 0.5, y0, y1); }));
  const u = { x: 3, z: 2.5, b, h, mpp, rotation, isVisible: true }, grey = (x, y) => (x < 0 || y < 0 || x >= b || y >= h ? 255 : white + (black - white) * cover(x, y) + noise[(x * 31 + y * 17) % 997]); return { u, grey };
}
const room = (t, x = 0.5, y = 0.6, w = 4.2, d = 3.6) => [[x - t, y - t, x + w + t, y], [x - t, y + d, x + w + t, y + d + t], [x - t, y - t, x, y + d + t], [x + w, y - t, x + w + t, y + d + t]];
const sides = (t, x = 0.5, y = 0.6, w = 4.2, d = 3.6, off = 0) => { const P = [[x - t / 2 + off, y - t / 2 + off], [x + w + t / 2 + off, y - t / 2 + off], [x + w + t / 2 + off, y + d + t / 2 + off], [x - t / 2 + off, y + d + t / 2 + off]]; return P.map((a, i) => [a, P[(i + 1) % 4]]); };

test("the thickness is read out of the picture when the walls in it are filled in", () => {
  for (const mpp of [0.004, 0.01, 0.02]) for (const t of [0.1, 0.15, 0.3]) for (const off of [0, 0.04]) { const { u, grey } = picture({ mpp, dots: 20 }, room(t)); const s = suggestThickness(u, grey, sides(t, 0.5, 0.6, 4.2, 3.6, off)); assert.ok(s != null && Math.abs(s - t) <= 0.01001, `${mpp} ${t} ${off}: ${s}`); }
  const { u, grey } = picture({ soft: 3 }, room(0.1)); assert.equal(suggestThickness(u, grey, sides(0.1)), 0.1); assert.equal(suggestThickness(u, grey, sides(0.1), true), 0.1016);   // 4 inches
});
test("nothing is suggested when it is not certain", () => {
  const none = (p, s, why) => assert.equal(suggestThickness(p.u, p.grey, s), null, why);
  none(picture({}, []), sides(0.1), "white paper"); none(picture({ black: 200 }, room(0.1)), sides(0.1), "pale"); none(picture({}, room(0.1)), sides(0.1, 1.6, 1.7, 2, 1.2), "drawn beside the walls"); none(picture({ mpp: 0.05 }, room(0.1)), sides(0.1), "2 pixels thick");
  const thin = (t, e) => { const [x, y, w, d] = [0.5, 0.6, 4.2, 3.6], ring = (o) => room(e, x - o, y - o, w + 2 * o, d + 2 * o); return [...ring(0), ...ring(t - e)]; }; none(picture({}, thin(0.2, 0.02)), sides(0.2), "two thin lines"); none(picture({ mpp: 0.004 }, thin(0.2, 0.05)), sides(0.2), "two thick lines");
  const uneven = room(0.1); uneven[0][1] -= 0.2; uneven[2][0] -= 0.2; none(picture({}, uneven), sides(0.1), "some walls are thick and some thin"); const gaps = room(0.1).filter((_, i) => i === 0); none(picture({}, gaps), sides(0.1), "only one side has a wall");
  assert.equal(wallInPicture(picture({}, room(0.1)).u, picture({}, room(0.1)).grey, [0.5, 0.55], [0.7, 0.55]), null, "too short to tell");
});
test("a picture that is turned is read the same way", () => {
  const { u, grey } = picture({ rotation: 0 }, room(0.12)), g = 7, r = g * Math.PI / 180, turn = ([x, z]) => [3 + (x - 3) * Math.cos(r) - (z - 2.5) * Math.sin(r), 2.5 + (x - 3) * Math.sin(r) + (z - 2.5) * Math.cos(r)], v = { ...u, rotation: g };
  assert.deepEqual(pixelOf(v, turn([1, 1])).map(Math.round), [100, 100]); assert.equal(suggestThickness(v, grey, sides(0.12).map((s) => s.map(turn))), 0.12); assert.equal(onPicture(v, [turn([5.9, 4.9])]), true); assert.equal(onPicture(v, [[5.99, 0.01], [9, 9]]), false); assert.equal(onPicture({ ...v, isVisible: false }, [[3, 2]]), false); assert.equal(onPicture(null, [[3, 2]]), false);
});
test("a room of 4.20 × 3.60 m with walls of 10 cm comes out right at every zoom, with a grid of 10 cm or of 6 inches", () => {
  for (const feet of [false, true]) for (const scale of [30, 60, 120, 300]) {
    const at = (v) => onto(v, { cell: feet ? 0.1524 : 0.1, scale, feet }), P = [[at(0), at(0)], [at(4.3), at(0)], [at(4.3), at(3.7)], [at(0), at(3.7)]], s = insideSize(P, P.map((a, i) => ({ a, b: P[(i + 1) % 4], t: 0.1 }))); assert.ok(Math.abs(s.width - 4.2) <= 0.01 && Math.abs(s.depth - 3.6) <= 0.01, `${feet} ${scale}: ${s.width} × ${s.depth}`);
  }
  assert.equal(onto(4.31, { cell: 0.1, scale: 30 }).toFixed(3), "4.300"); assert.equal(onto(4.31, { cell: 0.1, scale: 120 }).toFixed(3), "4.310"); assert.equal(onto(-1.004, { cell: 0.1, scale: 100 }).toFixed(3), "-1.000");
});

test("the middle of a filled wall is found from beside it, whatever its thickness, the pixels and the noise", () => {
  for (const mpp of [0.004, 0.01, 0.02]) for (const t of [0.1, 0.15, 0.3]) for (const soft of [1, 3]) { const { u, grey } = picture({ mpp, soft, dots: 20 }, room(t)); for (const o of [-0.1, 0, 0.08]) { const m = middleNear(u, grey, [2.4 + o, 0.6 - t / 2 + o], 1, 0.2); assert.ok(m && Math.abs(m.v - (0.6 - t / 2)) <= 0.0055 && Math.abs(m.t - t) <= 0.011, `${mpp} ${t} ${soft} ${o}: ${JSON.stringify(m)}`); assert.equal(m.k, 1); } }
  const { u, grey } = picture({}, room(0.1)); assert.equal(middleNear(u, grey, [2.4, 2.4], 1, 0.2), null, "the middle of the floor"); assert.equal(middleNear(u, grey, [2.4, 0.9], 1, 0.2), null, "further away than the finger holds");
});
test("a door, a window or a thick outline in the wall does not move the middle", () => {
  const T = 0.2, y = 0.6 - T, holes = { door: [], "window of two lines": [[1.8, y, 2.8, y + 0.02], [1.8, y + T - 0.02, 2.8, y + T]], "a strip to one side": [[1.8, y, 2.8, y + 0.06]] };
  for (const [name, fill] of Object.entries(holes)) { const { u, grey } = picture({}, [[0.3, y, 1.8, y + T], [2.8, y, 4.9, y + T], ...fill]); for (const x of [0.8, 1.7, 2.3, 2.9, 4]) for (const o of [-0.1, 0, 0.1]) { const m = middleNear(u, grey, [x, 0.5 + o], 1, 0.2); assert.ok(!m || Math.abs(m.v - 0.5) <= 0.0055, `${name} ${x} ${o}: ${m?.v}`); if (x !== 2.3 && o === 0) assert.ok(m, `${name} ${x}`); } }
});
test("two thin lines, a pale wall, one that is askew and an empty paper have no middle", () => {
  const none = (p, why, u = p.u) => { for (const x of [1.5, 2.4, 3.5]) for (const o of [-0.08, 0, 0.08]) assert.equal(middleNear(u, p.grey, [x, 0.5 + o], 1, 0.2), null, why); };
  none(picture({}, []), "paper"); none(picture({ black: 200 }, room(0.2)), "pale"); none(picture({}, [[0.3, 0.4, 4.9, 0.415], [0.3, 0.585, 4.9, 0.6]]), "two thin lines"); const p = picture({}, room(0.2)); for (const g of [0.5, 2, 45]) none(p, `askew ${g}`, { ...p.u, rotation: g });
});
test("the wall is found along any line, and says where it begins and ends", () => {
  const { u, grey } = picture({}, [[1, 1, 4, 1.2]]), w = wallNear(u, grey, [2.5, 1.05], [1, 0], { reach: 0.1, from: -2, to: 2 }); assert.ok(Math.abs(w.at - 0.05) < 0.0055 || Math.abs(w.at + 0.05) < 0.0055); assert.ok(Math.abs(w.t - 0.2) < 0.011); assert.ok(Math.abs(w.from + 1.5) < 0.11 && Math.abs(w.to - 1.5) < 0.11, JSON.stringify(w));
  assert.equal(settled(1.2345), 1.235); assert.ok(Math.abs(settled(1.2345, true) / 0.003175 - Math.round(settled(1.2345, true) / 0.003175)) < 1e-9);
});
