/* A picture under the drawing: the second measure against the one that set the scale. fn/picture-scale.js */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const P = await import(F + "picture-scale.js"), { inFeetWords } = await import(F + "feet.js");
const PX = 100, freeze = (x) => { if (x && typeof x === "object") { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
/** A picture of a house, 100 pixels to a metre, where every point of the house is moved by bend(). measures: [from, to] in metres in the house. */
const photo = (bend, lines, more = {}) => { const at = (q) => bend(q).map((v) => v * PX), l = lines.map(([a, b]) => ({ a: at(a), b: at(b), m: Math.hypot(b[0] - a[0], b[1] - a[1]), near: 2 })); return freeze({ b: 1600, h: 1200, mpp: l.length ? l[0].m / Math.hypot(l[0].b[0] - l[0].a[0], l[0].b[1] - l[0].a[1]) : 0.01, rotation: 0, measures: l, ...more }); };
const flat = [[-6, -4], [0, -4]], low = [[-6, 4], [0, 4]], up = [[-6, -4], [-6, 1]], same = (q) => q, turned = (g) => ([x, y]) => { const r = g * Math.PI / 180; return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };

test("a picture that is right is right", () => {
  const x = P.checkPicture(photo(same, [flat, up])); assert.deepEqual([x.state, x.percent, x.cm, x.lean, x.way], ["right", 0, 0, 0, "upright"]); assert.ok(x.off < 2);
  assert.equal(P.checkPicture(photo(turned(17), [flat, up])).state, "right", "also one that lies askew");
});
test("a picture that is stretched 3 percent: the percent, and the centimetres on 4 m", () => {
  const tall = P.checkPicture(photo(([x, y]) => [x, y * 1.03], [flat, up])); assert.deepEqual([tall.state, tall.percent, tall.cm, tall.on, tall.way], ["stretched", 3, 12, 4, "upright"]);
  const wide = P.checkPicture(photo(([x, y]) => [x * 1.03, y], [flat, up])); assert.deepEqual([wide.state, wide.percent, wide.cm], ["stretched", -2.9, -12], "upright becomes too short instead, when the width set the scale");
  assert.deepEqual([P.checkPicture(photo(([x, y]) => [x, y * 1.03], [up, flat])).way, P.checkPicture(photo(([x, y]) => [x, y * 1.03], [flat, up], { rotation: 90 })).way], ["flat", "flat"], "as it lies on the screen");
  const askew = P.checkPicture(photo((q) => { const [x, y] = turned(20)(q); return [x, y * 1.03]; }, [flat, up])); assert.equal(askew.state, "stretched", "a house that lies askew in a stretched picture is not a slanted one"); assert.ok(askew.percent > 1.5 && askew.percent < 3, "less of it is seen along the walls");
});
test("3 percent in feet and inches", () => {
  const x = P.checkPicture(photo(([a, b]) => [a, b * 1.03], [flat, up]), 12 * 0.3048); assert.equal(x.cm, 11); assert.equal(inFeetWords(`${x.cm} cm on ${x.on.toFixed(2)} m`), "4½″ on 12′");
});
test("a picture that is pushed over or taken at an angle is slanted", () => {
  const over = P.checkPicture(photo(([x, y]) => [x + y * 0.07, y], [flat, up])); assert.deepEqual([over.state, over.uneven, over.lean], ["slanted", false, 4]);
  const far = ([x, y]) => { const k = 1 / (1 + y * 0.02); return [x * k, y * k]; }, x = P.checkPicture(photo(far, [flat, low])); assert.deepEqual([x.state, x.uneven, x.pair], ["slanted", true, [0, 1]]); assert.ok(x.percent < -10, "what is farther away is smaller");
  assert.equal(P.checkPicture(photo(far, [flat, up, low])).state, "slanted");
});
test("one measure proves nothing, and one that goes the same way or slants asks for another", () => {
  assert.equal(P.checkPicture({ b: 1600, h: 1200, mpp: 0.01, rotation: 0 }).state, "none"); assert.equal(P.checkPicture(photo(same, [flat])).state, "one"); assert.equal(P.checkPicture(photo(same, [flat, low])).state, "other"); assert.equal(P.checkPicture(photo(same, [flat, [[-6, -4], [-1, 0]]])).state, "other");
  const old = P.checkPicture(photo(same, [up], { mpp: 0.0103 })); assert.deepEqual([old.state, old.percent, old.cm], ["scale", 3, 12], "an old picture, where nobody knows what set the scale"); assert.equal(P.checkPicture(photo(same, [up, flat], { mpp: 0.0103 })).state, "right", "both ways are alike: that is about the picture");
});
test("measures that are too short in the picture do not prove that it is right", () => {
  const short = (k) => photo(([x, y]) => [x, y * k], [[[0, 0], [1, 0]], [[0, 0], [0, 1]]]); assert.equal(P.checkPicture(short(1)).state, "unsure"); assert.equal(P.checkPicture(short(1.03)).state, "unsure"); assert.equal(P.checkPicture(short(1.2)).state, "stretched");
});
test("a finger that misses by 2 pixels does not make a right picture wrong, and 3 percent is found all the same", () => {
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647 - 0.5, miss = (u) => ({ ...u, measures: u.measures.map((x) => ({ ...x, a: x.a.map((v) => v + rnd() * 2.8), b: x.b.map((v) => v + rnd() * 2.8), m: Math.round((x.m + rnd() * 0.01) * 100) / 100 })) });
  const wrong = { right: 0, stretched: 0 }; for (let i = 0; i < 500; i++) { if (P.checkPicture(miss(photo(same, [flat, up]))).state !== "right") wrong.right++; if (P.checkPicture(miss(photo(([x, y]) => [x, y * 1.03], [flat, up]))).state !== "stretched") wrong.stretched++; }
  assert.ok(wrong.right <= 5 && wrong.stretched <= 5, JSON.stringify(wrong));   // of 500
});
test("the list: the first one stays, the scale begins it again, and the same picture in another size says the same", () => {
  let u = { b: 1600, h: 1200, mpp: 0.01, rotation: 0 }; u.measures = P.firstScale([0, 0], [400.04, 0], 4, 2); assert.deepEqual(u.measures, [{ a: [0, 0], b: [400, 0], m: 4, near: 2 }]);
  for (let i = 0; i < 12; i++) u = { ...u, measures: P.moreScale(u, [0, 0], [0, 100 + i], 1, 2) }; assert.equal(u.measures.length, P.MOST); assert.equal(u.measures[0].m, 4); assert.equal(u.measures.at(-1).b[1], 111);
  const p = photo(([x, y]) => [x, y * 1.03], [flat, up]), half = { ...p, b: 800, h: 600, mpp: p.mpp * 2, measures: P.resized(p, 0.5) }; assert.equal(P.checkPicture(half).percent, 3); assert.deepEqual(P.widthScale(u, 16)[0], { a: [-800, 0], b: [800, 0], m: 16, near: 0 });
  for (const measures of ["x", [null], [{ a: [0], b: [1, 1], m: 2 }], [{ a: [0, 0], b: [1, 1], m: 2 }], [{ a: [0, 0], b: [NaN, 90], m: 2 }], [{ a: [0, 0], b: [90, 0], m: "2" }]]) assert.equal(P.checkPicture({ ...u, measures }).state, "none", JSON.stringify(measures));
});
