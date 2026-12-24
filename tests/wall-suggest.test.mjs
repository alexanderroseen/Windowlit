// The wall suggestions read a scanned drawing (G-23b): a drawing with known walls goes in, the same walls must come out.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.self = globalThis;
const { findSegment } = await import("../custom_components/windowlit/www/windowlit/fn/wall-suggest.js");

const P = 0.02, W = 600, H = 500;   // metres per pixel, a 12 x 10 m sheet
const sheet = (paper = 255) => {
  const d = new Uint8ClampedArray(W * H * 4).fill(paper); for (let i = 3; i < d.length; i += 4) d[i] = 255;
  const box = (x0, z0, x1, z1, v = 20) => { for (let y = Math.round(z0 / P); y < Math.round(z1 / P); y++) for (let x = Math.round(x0 / P); x < Math.round(x1 / P); x++) d.fill(v, 4 * (y * W + x), 4 * (y * W + x) + 3); };
  const hollow = (x0, z0, x1, z1) => { box(x0, z0, x1, z1); box(x0 + P, z0 + P, x1 - P, z1 - P, paper); };
  return { d, box, hollow };
};
// outer walls 0.3 m round 1..11 x 1..9 (outer edges) and one inner wall 0.12 m at x = 6 with a 0.9 m door opening
const house = (draw) => { draw(1, 1, 11, 1.3); draw(1, 8.7, 11, 9); draw(1, 1, 1.3, 9); draw(10.7, 1, 11, 9); draw(5.94, 1.3, 6.06, 4); draw(5.94, 4.9, 6.06, 8.7); };
const metres = (S) => S.map((s) => ({ o: s.o, c: s.c * P, t: s.t * P, s0: s.s0 * P, s1: s.s1 * P }));
const at = (S, o, c, tol = 0.05) => S.filter((s) => s.o === o && Math.abs(s.c - c) <= tol);
const check = (S) => {
  for (const [o, c, s0, s1, t] of [["h", 1.15, 1.15, 10.85, 0.3], ["h", 8.85, 1.15, 10.85, 0.3], ["v", 1.15, 1.15, 8.85, 0.3], ["v", 10.85, 1.15, 8.85, 0.3], ["v", 6, 1.15, 8.85, 0.12]]) {
    const w = at(S, o, c); assert.equal(w.length, 1, `one ${o} wall at ${c}, got ${JSON.stringify(S)}`);
    assert.ok(Math.abs(w[0].s0 - s0) < 0.08 && Math.abs(w[0].s1 - s1) < 0.08, `${o} ${c} runs ${w[0].s0}..${w[0].s1}`);
    assert.ok(Math.abs(w[0].t - t) < 0.05, `${o} ${c} is ${w[0].t} thick`);
  }
  assert.equal(S.length, 5, "nothing else is suggested: " + JSON.stringify(S));
};

test("filled walls come out in the right place, length and thickness, across a door opening", () => {
  const s = sheet(); house(s.box); check(metres(findSegment(s.d, W, H, P, false)));
});
test("a yellowed sheet with paler ink gives the same walls", () => {
  const s = sheet(225); house((...b) => s.box(...b, 95)); check(metres(findSegment(s.d, W, H, P, false)));
});
test("dimension lines, letters and grain are not walls", () => {
  const s = sheet(); house(s.box);
  s.box(1, 9.5, 11, 9.52); for (let i = 0; i < 12; i++) s.box(3 + i * 0.15, 5, 3.08 + i * 0.15, 5.2);
  let r = 7; for (let i = 0; i < 900; i++) { r = (r * 16807) % 2147483647; const q = r % (W * H); s.d.fill(40, 4 * q, 4 * q + 3); }
  check(metres(findSegment(s.d, W, H, P, false)));
});
test("walls drawn as two thin lines are found as one wall each", () => {
  const s = sheet(); house(s.hollow); const S = metres(findSegment(s.d, W, H, P, false));
  for (const [o, c] of [["h", 1.15], ["h", 8.85], ["v", 1.15], ["v", 10.85]]) assert.equal(at(S, o, c, 0.08).length, 1, `${o} ${c}: ${JSON.stringify(S)}`);
});
test("an empty sheet gives no walls", () => assert.deepEqual(findSegment(sheet().d, W, H, P, false), []));
