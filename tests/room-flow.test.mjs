/* Light runs out from a lit room into the rooms that are open to it, evenly, round walls and never through them (F31-A2 to A4). */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE } from "./lamp-home.mjs";
const W = "../custom_components/windowlit/www/windowlit/fn/", { Field, FloorFlow, fieldsOf, share, FAR } = await import(W + "room-flow.js"), { fillColours } = await import(W + "room-fill.js"), { wallCells, SIZE } = await import(W + "wall-light.js");

const room = (id, ...box) => ({ id, box, y: 0, storey: 0 }), wall = (a, b, c, d) => [a, b, c, d, 0, 2.5];
const a = room("a", 0, 0, 4, 4), b = room("b", 4, 0, 8, 4), c = room("c", 8, 0, 10, 4), rooms = [a, b, c];
const data = () => ({ lightWalls: [wall(8, 0, 8, 4), wall(4, 0, 4, 1)] });   // c is shut off, and a metre of wall stands between a and b

test("only rooms that are open to another have a field, and they share it", () => {
  const of = fieldsOf(data(), rooms); assert.deepEqual([...of.keys()].sort(), ["a", "b"]); assert.equal(of.get("a"), of.get("b")); assert.equal(fieldsOf({}, rooms).size, 0);
});
test("there is no step at the border, it fades evenly, and it is gone after FAR", () => {
  const F = new Field([a, b], data().lightWalls), M = F.mix(new Map([["a", [1]]]), 1), v = (x, z = 2.5) => F.at(M, 1, x, z)[0];
  assert.equal(v(2), 1); for (let x = 3; x < 7.8; x += 0.05) assert.ok(v(x) - v(x + 0.05) < 0.05 && v(x) >= v(x + 0.05) - 1e-6, x.toFixed(2));
  assert.ok(v(5) > 0.5 && v(5) < 0.8); assert.equal(v(4 + FAR + 0.2), 0);
});
test("light goes round a wall and not through it", () => {
  const F = new Field([a, b], data().lightWalls), M = F.mix(new Map([["a", [1]]]), 1), v = (x, z) => F.at(M, 1, x, z)[0];
  assert.ok(v(4.1, 0.1) < v(4.1, 1.5) - 0.2, "behind the wall it is darker than beside the opening"); assert.ok(v(4.1, 0.1) > 0); assert.ok(Math.abs(v(4.1, 0.1) - share(0.9)) < 0.06);
});
test("two lit rooms meet half and half, and never get brighter than the brightest", () => {
  const F = new Field([a, b], data().lightWalls), M = F.mix(new Map([["a", [1, 0]], ["b", [0, 1]]]), 2), at = F.at(M, 2, 4, 2.5); assert.ok(Math.abs(at[0] - 0.5) < 0.03 && Math.abs(at[1] - 0.5) < 0.03);
  for (let q = 0; q < M.length; q += 2) assert.ok(M[q] + M[q + 1] < 1.0001);
});
test("the wall has the same light as the floor, also in the dark room beside", () => {
  const cell = (x, r) => [x, 0.125, 4, 0, -1, r, 0.25, 0.25], list = Float32Array.from([...cell(3.875, 0), ...cell(4.125, 1), ...cell(7.8, 1), ...cell(9, 2)]), all = rooms.map((r) => ({ id: r.id, floor: 0, storey: 0 }));
  const { show, colour } = fillColours({ rooms: all, list }, new Map([["a", [0.3, 0.2, 0.1]]]), 0, fieldsOf(data(), rooms)); assert.deepEqual([...show], [1, 1, 0, 0]);
  const L = 0, R = 4; assert.ok(Math.abs(colour[L] - colour[16 + R]) < 1e-6, "right of the one is left of the other, seen from inside"); assert.ok(colour[16 + L] < colour[16 + R]);
});
test("a wall is followed into its corner in strips, and whole cells stay as they were", () => {
  const box = (x1, y1, z1, x2, y2, z2) => { const g = new THREE.BoxGeometry(x2 - x1, y2 - y1, z2 - z1).toNonIndexed().translate((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2); g.computeBoundingBox(); return { box: g.boundingBox, tri: g.attributes.position.array }; };
  const occ = [box(0.1, 0, -0.1, 4.1, 2.5, 0.1), box(-0.1, 0, -0.6, 0.1, 2.5, 4.1)], R = [{ box: a.box, floor: 0, storey: 0 }], ends = (l) => { let m = 9; for (let i = 0; i < l.length; i += SIZE) if (l[i + 4] > 0.5) m = Math.min(m, l[i] - l[i + 6] / 2); return m; };
  const whole = wallCells(R, occ, 1.5), fine = wallCells(R, occ, 1.5, 6); assert.ok(ends(whole) >= 0.24); assert.ok(ends(fine) < 0.15, `${ends(fine)}`); assert.ok(fine.length > whole.length);
});
test("a floor takes the field when nothing marks it, and keeps its own glow when it is chosen", () => {
  const g = (room, hex = 0xdcbd90) => { const m = new THREE.MeshLambertMaterial({ color: hex }); m.userData.baseColor = m.color.clone(); m.emissive.set(0xffcc88); m.emissiveIntensity = 0.7; return { m, room }; };
  let before = 0; const floors = rooms.map((r) => g(r)); floors[0].m.onBeforeCompile = () => { before++; };
  const k = { _data: data(), _room: rooms, _floor: floors, _textures: [] }, f = new FloorFlow(k); assert.equal(k._textures.length, 1); assert.equal(f.of.size, 2);
  const own = (plain) => floors.map((o, n) => ({ g: o, light: 0xffcc88, i: n ? 0 : 0.7, dim: 0.4, plain: plain && !n })), on = (n) => f.of.get(floors[n]).u.wlFlowOn.value.x;
  f.update(own(true), 0, 1, true); assert.deepEqual([on(0), on(1)], [0, 1]); assert.equal(floors[0].m.emissiveIntensity, 0.7);
  const n = k._textures[0].version; f.update(own(false), 0.5, 1, true); assert.equal(on(0), 1); assert.equal(floors[0].m.emissiveIntensity, 0); assert.equal(k._textures[0].version, n, "the field is worked out again only when a lamp changes");
  const sh = { uniforms: {}, vertexShader: "#include <project_vertex>", fragmentShader: "#include <emissivemap_fragment>" }; floors[0].m.onBeforeCompile(sh); assert.equal(before, 1); assert.match(sh.fragmentShader, /totalEmissiveRadiance \+=/);
  f.update(floors.map((o) => ({ g: o, light: 0, i: 0, dim: 1 })), 0, 1, true); assert.deepEqual([on(0), on(1)], [0, 0]);
});
