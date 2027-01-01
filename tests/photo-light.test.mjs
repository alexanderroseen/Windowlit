/* The photo-like light of Photo mode (photo-light.js): every picture that is added has its light from somewhere else, and together they give as much light as before. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { plan, turns, halton, onSky, onDisc } = await import(F + "photo-light.js");
const sum = (a) => a.reduce((s, v) => s + v, 0);

test("the sun, the moon and the sky give as much light together as they did at once, however many pictures there are", () => {
  for (const n of [12, 96, 128]) for (const o of [{}, { sun: 3 }, { moon: 1 }, { sun: 3, moon: 0.1 }]) {
    const P = plan(n, o); assert.equal(P.length, n);
    for (const kind of ["sun", "moon", "sky"]) { const own = P.filter((p) => p.kind === kind); if (kind === "sky" || o[kind]) assert.ok(own.length, kind); else assert.equal(own.length, 0); if (own.length) assert.ok(Math.abs(sum(own.map((p) => p.share)) / n - 1) < 1e-9); }
    for (const p of P) assert.ok(p.u >= 0 && p.u < 1 && p.v >= 0 && p.v < 1);
  }
});
test("a picture that is a quarter done has the sun and the sky in nearly the right parts", () => {
  const P = plan(96, { sun: 3, moon: 0.1 }).slice(0, 24); for (const kind of ["sun", "sky"]) assert.ok(Math.abs(sum(P.filter((p) => p.kind === kind).map((p) => p.share)) / 24 - 1) < 0.15, kind);
});
test("every lamp gives all its light, also when the pictures do not go evenly out", () => {
  for (const l of [1, 5, 8, 13]) { const T = turns(96, l), each = Array(l).fill(0); for (const [i, s] of T) each[i] += s / 96; for (const e of each) assert.ok(Math.abs(e - 1) < 1e-9); }
  assert.deepEqual(turns(3, 0), [null, null, null]);
});
test("a level floor gets from the whole sky half of what the light is turned up by, and a wall a quarter", () => {
  const D = Array.from({ length: 4000 }, (_, i) => onSky(halton(i + 1, 2), halton(i + 1, 3)));
  for (const d of D) { assert.ok(Math.abs(Math.hypot(...d) - 1) < 1e-9); assert.ok(d[1] > 0.02); }
  assert.ok(Math.abs(sum(D.map((d) => d[1])) / D.length - 0.5) < 0.02); assert.ok(Math.abs(sum(D.map((d) => Math.max(0, d[0]))) / D.length - 0.25) < 0.02);
});
test("the points on the disc stay on it", () => { for (let i = 1; i < 200; i++) assert.ok(Math.hypot(...onDisc(halton(i, 2), halton(i, 3))) <= 1); });
test("symbols are hidden by what they are called, and the sky is left", () => {
  const re = new Function("return " + /const SYMBOL = (\/.*\/);/.exec(readFileSync(new URL(F + "photo.js", import.meta.url), "utf8"))[1])();
  for (const n of ["thing_sign", "ground_heat_sign", "watering_sign", "sensor_hall", "zigbee", "robot_1"]) assert.ok(re.test(n), n);
  for (const n of ["vader_sol", "mark_grass_m1", "wall_design", "lampa_x"]) assert.ok(!re.test(n), n);
});
