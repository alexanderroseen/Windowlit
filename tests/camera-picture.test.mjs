import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const load = (name) => import(base + name + ".js");
const { ray, onGround, evened, toCompass, fromCompass, fieldsOf, keep } = await load("camera-picture");
const { normal } = await load("camera-data");
const { THREE } = await load("../overview");

const cam = { modeKey: [2, 3], goal: [2, 9], height: 2.6, fov: 90, tilt: 25 }, flat = () => 0;

test("a spot on the ground lies where an ordinary camera sees it", () => {
  const aspect = 16 / 9, g = onGround(cam, aspect, flat, 20), P = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(Math.PI / 4) / aspect) * 180 / Math.PI, aspect, 0.01, 100);
  P.position.set(2, 2.6, 3); P.lookAt(2, 2.6 - Math.sin(25 * Math.PI / 180), 3 + Math.cos(25 * Math.PI / 180)); P.updateMatrixWorld();
  for (let i = 0; i < g.pos.length / 3; i += 37) {
    const v = new THREE.Vector3(...g.pos.slice(i * 3, i * 3 + 3)).project(P);
    assert.ok(Math.abs((v.x + 1) / 2 - g.uv[i * 2]) < 1e-5 && Math.abs((v.y + 1) / 2 - g.uv[i * 2 + 1]) < 1e-5, `corner ${i}`);
  }
});

test("nothing lies farther away than asked for, and the sky lies nowhere", () => {
  const g = onGround({ ...cam, tilt: 5 }, 16 / 9, flat, 15);
  for (let i = 0; i < g.pos.length; i += 3) assert.ok(Math.hypot(g.pos[i] - 2, g.pos[i + 2] - 3) < 15.01);
  assert.ok(Math.max(...g.uv.filter((_, i) => i % 2)) < 0.6);
  assert.equal(onGround({ ...cam, tilt: -10, fov: 20 }, 16 / 9, flat, 15), null);
  assert.equal(onGround({ ...cam, height: 0 }, 16 / 9, flat, 15), null);
});

test("on a slope the picture follows the ground along the same rays", () => {
  const slope = (x, z) => (z - 3) * 0.05, g = onGround(cam, 16 / 9, slope, 12);
  for (let i = 0; i < g.pos.length / 3; i += 41) {
    const [x, y, z] = g.pos.slice(i * 3, i * 3 + 3), [f, r, up] = ray(cam, 16 / 9, g.uv[i * 2] * 2 - 1, g.uv[i * 2 + 1] * 2 - 1), t = (y - 2.6) / up;
    assert.ok(Math.abs(y - slope(x, z)) < 0.02, `height ${y} ${slope(x, z)}`); assert.ok(Math.abs(z - 3 - f * t) < 0.15 && Math.abs(2 - x - r * t) < 0.15);
  }
});

test("a picture of half a turn reaches straight out to both sides", () => {
  const [f, r] = ray({ fov: 180, tilt: 0 }, 32 / 9, 1, 0); assert.ok(Math.abs(f) < 1e-9 && Math.abs(r - 1) < 1e-9);
  const g = onGround({ ...cam, fov: 180 }, 32 / 9, flat, 12); assert.ok(g.idx.length > 0 && g.pos.every(Number.isFinite));
});

test("the edge goes once around the picture", () => {
  const g = onGround(cam, 16 / 9, flat, 12); assert.equal(new Set(g.edge).size, g.edge.length); assert.equal(g.edge.length, 2 * (32 + 48)); assert.ok(g.edge.every((i) => i < g.pos.length / 3));
});

test("the ground is asked for once per half metre and is the same between", () => {
  let n = 0; const e = evened((x, z) => { n++; return 1 + x * 0.1 - z * 0.2; });
  assert.ok(Math.abs(e(1.13, -2.42) - (1 + 0.113 + 0.484)) < 1e-9); e(1.2, -2.3); assert.equal(n, 4);
});

test("a direction goes to the compass and back, also in a house that is turned", () => {
  for (const north of [[0, -1], [Math.SQRT1_2, -Math.SQRT1_2]]) {
    const ax = { N: north, O: [-north[1], north[0]] }; for (const deg of [0, 45, 133, 270, 359]) assert.equal(toCompass(ax, fromCompass(ax, deg)), deg);
  }
  assert.equal(toCompass({ N: [0, -1], O: [1, 0] }, 0), 90);
});

test("what the model or the camera itself decides is not offered", () => {
  assert.deepEqual(fieldsOf({}, false), ["dir", "tilt", "fov", "height"]); assert.deepEqual(fieldsOf({ model: "m" }, false), ["tilt", "fov"]); assert.deepEqual(fieldsOf({}, true), ["tilt", "fov", "height"]);
});

test("a picture that lies on the ground goes when it may not be seen, and when the camera is tilted otherwise", () => {
  for (const [what, why] of [["may", undefined], ["fits", "tilted"]]) {
    const may = { may: true, fits: true }, k = { _scen: {}, _drawNow() {}, _data: {}, _roomAt: () => null }, gone = [];
    globalThis.document ??= { hidden: true }; const kept = keep(k, { c: () => cam, ground: flat, picture: () => null, may: () => may.may, fits: () => may.fits, done: (w) => gone.push(w) });
    try { if (!gone.length) { assert.equal(kept.check(), true); may[what] = false; assert.equal(kept.check(), false); assert.deepEqual(gone, [why]); kept.end(); assert.equal(gone.length, 1); } else assert.fail("gone at once"); } finally { kept.end(); }
  }
});

test("the tilt is kept, and one that cannot be right is not", () => {
  assert.deepEqual(normal({ cameras: { a: { tilt: 31, fov: 97, tiltAt: 410 }, b: { tilt: 120, tiltAt: "x" } } }).cameras, { a: { tilt: 31, fov: 97, tiltAt: 410 } });
});
