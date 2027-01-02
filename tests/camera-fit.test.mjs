import test from "node:test";
import assert from "node:assert/strict";
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const { fit, judged, landing, least } = await import(base + "camera-fit.js");

const all = ["dir", "tilt", "fov", "height"], limits = { tilt: [-10, 89], fov: [20, 180], height: [0.3, 8] }, flat = () => 0;
const PLACES = [[-0.7, -0.5], [0.6, -0.2], [0.1, -0.8], [-0.3, 0.05], [0.75, -0.7], [-0.75, -0.15]];
const seen = (c, aspect, ground, n = 5) => PLACES.slice(0, n).map(([u, v]) => { const p = landing(c, c.dir, aspect, ground)(u, v); return { u, v, x: p[0], z: p[2] }; });
const turned = (a, b) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180);

const ordinary = [[170, 27, 80, 2.6], [-95, 40, 110, 3.4], [10, 33, 60, 3]], how = (ground = flat, fields = all) => ({ fields, aspect: 16 / 9, ground, limits });
const before = (c) => ({ ...c, dir: c.dir + 130, tilt: 20, fov: 90, height: c.height + 0.3 });
const beside = (v, c) => Math.max(turned(v.dir ?? c.dir, c.dir), Math.abs(v.tilt - c.tilt), Math.abs(v.fov - c.fov));

test("spots that are spread out give back how the camera is turned, from a start far away", () => {
  for (const [dir, tilt, fov, height] of ordinary) {
    const c = { modeKey: [2, 3], dir, tilt, fov, height }, r = judged(before(c), seen(c, 16 / 9, flat), how()); assert.ok(r.values, `${dir}: ${r.why}`); assert.ok(beside(r.values, c) < 2, JSON.stringify(r.values)); assert.ok(r.off < 0.2);
  }
});

test("four spots are asked for, three when the model decides the direction, and that direction is never worked out", () => {
  assert.deepEqual([least(all), least(["tilt", "fov", "height"]), least(["tilt", "fov"])], [4, 4, 3]);
  const c = { modeKey: [0, 0], dir: 30, tilt: 30, fov: 90, height: 3 }, r = judged({ ...c, tilt: 20, fov: 70 }, seen(c, 16 / 9, flat, 3), how(flat, ["tilt", "fov"])); assert.deepEqual(Object.keys(r.values), ["tilt", "fov"]); assert.ok(beside(r.values, c) < 2);
});

test("spots close together say too little, and nothing is taken from them", () => {
  const c = { modeKey: [0, 0], dir: 30, tilt: 30, fov: 80, height: 3 }, close = [[0, -0.1], [0.08, -0.2], [-0.08, -0.15], [0.02, -0.3]].map(([u, v]) => { const p = landing(c, c.dir, 16 / 9, flat)(u, v); return { u, v, x: p[0], z: p[2] }; });
  assert.deepEqual(judged(before(c), close, how()), { why: "unsure" });
});

test("a spot that does not belong is pointed out by its number, and with three it is only said that they do not agree", () => {
  const c = { modeKey: [0, 0], dir: 0, tilt: 30, fov: 90, height: 3 }, l = seen(c, 16 / 9, flat, 6); l[1] = { ...l[1], x: l[1].x + 1.5, z: l[1].z + 1.5 };
  assert.deepEqual(judged(before(c), l, how()), { why: "wrong", nr: 2 }); assert.deepEqual(judged({ ...c, tilt: 20 }, l.slice(0, 3), how(flat, ["tilt", "fov"])), { why: "wrong", nr: 0 });
});

test("with a finger that misses as fingers do, what is taken is close to the truth", () => {
  let seed = 7, taken = 0; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32, miss = () => rnd() * 2 - 1;
  for (let i = 0; i < 40; i++) {
    const c = { modeKey: [0, 0], dir: rnd() * 360, tilt: 18 + rnd() * 38, fov: 60 + rnd() * 45, height: 2 + rnd() * 2 }, l = [];
    for (let g = 0; l.length < 5 && g < 500; g++) { const u = rnd() * 1.8 - 0.9, v = rnd() * 1.8 - 0.9, p = landing(c, c.dir, 16 / 9, flat)(u, v); if (p && Math.hypot(p[0], p[2]) < 15 && !l.some((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 0.7)) l.push({ u: u + miss() * 0.01, v: v + miss() * 0.015, x: p[0] + miss() * 0.08, z: p[2] + miss() * 0.08 }); }
    if (l.length < 5) continue; const r = judged(before(c), l, how()); if (r.values) { taken++; assert.ok(beside(r.values, c) < 8, `${i}: ${beside(r.values, c)}`); }
  }
  assert.ok(taken >= 15, `only ${taken} were taken`);
});

test("on a slope it still comes close", () => {
  const ground = (x, z) => z * 0.06 - x * 0.02, c = { modeKey: [1, 1], dir: 80, tilt: 32, fov: 85, height: 3 }, r = judged(before(c), seen(c, 16 / 9, ground), how(ground)); assert.ok(r.values, r.why); assert.ok(beside(r.values, c) < 2);
});

test("spots in a row, in one place or in the sky give numbers, never nothing", () => {
  const c = { modeKey: [0, 0], dir: 0, tilt: 30, fov: 90, height: 3 }, s = { u: 0, v: 0, x: 5, z: 0 };
  for (const spots of [[s, s, s, s], [s, { ...s, v: -0.5, x: 3 }, { ...s, v: -0.9, x: 2 }], [{ ...s, v: 1 }, { ...s, u: 1, v: 1 }]]) { for (const [f, v] of Object.entries(fit(c, spots, how()).values)) { assert.ok(Number.isFinite(v), f); if (limits[f]) assert.ok(v >= limits[f][0] && v <= limits[f][1]); } assert.equal(judged(c, spots, how()).values, undefined); }
});
