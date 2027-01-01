/* The block around the home on the map: that every house stands where it is in the world, when it is seen, and the names of the streets. How it looks is seen in pictures. */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", B = await import(F + "area-block.js"), M = await import(F + "area-math.js"), { toXZ } = await import(F + "planbuild-neighbors.js"), { mapLeg, mapRoute } = await import(F + "map-route.js");
const near = (a, b, d, what = "") => assert.ok(Math.abs(a - b) <= d, `${a} is not ${b} ${what}`), HOME = M.worldOf(59, 15), square = (x, z, s) => [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]];
const data = (more = {}, geo = {}) => ({ room: [{ id: "r", poly: square(0, 0, 5) }], surroundings: { geo: { lat: 59, lon: 15, north: [0, -1], ...geo }, neighbours: [], roads: [], ...more } });
test("a house comes back to its place in the world, whichever way the home is turned and wherever it stands in the scene", () => {
  for (const turn of [0, 0.7, 2.4, -1.9]) for (const at of [null, [12, -7]]) {
    const north = [Math.sin(turn), -Math.cos(turn)], ref = { lat: 59, lon: 15, north, ...(at && { at }) }, to = B.turner(ref);
    for (const [lat, lon] of [[59.001, 15], [59, 15.002], [58.9992, 14.9987]]) { const [e, s] = to(toXZ(lat, lon, ref)), w = M.worldOf(lat, lon), m = M.kmAcross(HOME.y) * 1000; near(e, (w.x - HOME.x) * m, 0.6, "east"); near(s, (w.y - HOME.y) * m, 0.6, "south"); }
  }
});
test("what is drawn: the home, the houses, the trees of both kinds, the roads. Nothing without a house, and what is broken is left out", () => {
  const b = B.blockOf(data({ neighbours: [{ parts: [[20, 0, 12, 8, 0], [1, 2]] }, { ring: square(40, 0, 6), high: 9, parts: [[40, 0, 12, 12, 0]] }, { ring: [[1, 2]] }, {}], tree: [["pine", 8, 9, 10], ["pine", null]], roads: [{ nameLabel: "A", width: 6, p: [[0, 9], [50, 9]] }, { p: [[0, 0]] }] }), HOME);
  assert.equal(b.houses.length, 2); assert.equal(b.houses[0].roof, true); assert.ok(!b.houses[1].roof); assert.equal(b.trees.length, 1); assert.equal(b.roads.length, 1); assert.equal(b.own.length, 1); assert.deepEqual(b.at, M.worldOf(59, 15)); assert.equal(B.blockOf({}, HOME), null); assert.equal(B.blockOf(null, HOME), null); assert.equal(B.blockOf({ room: [] }, HOME), null);
  const far = B.blockOf(data({}, { lat: 40, lon: 2 }), HOME); assert.deepEqual(far.at, HOME, "a file without a place of its own stands at the home"); const line = M.worldOf(-17, 179.9999), over = B.blockOf(data({}, { lat: -17, lon: -179.999 }), line); near(over.at.x, line.x, 1e-5, "over the date line");
});
test("it comes little by little, and the roof's ridge lies along the house", () => {
  assert.equal(B.seenAt(4), 0); assert.equal(B.seenAt(1), 1); assert.ok(B.seenAt(2) > 0.1 && B.seenAt(2) < 0.9); const [long, high] = B.blockOf(data({ neighbours: [{ parts: [[0, 0, 12, 8, 0], [0, 0, 8, 12, 0]] }] }), HOME).houses.map((h) => h.p);
  for (const p of [long, high]) assert.ok(Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) > 11, "the first side is the long one");
});
test("a street has its name once, along it and never upside down, and none where there is no room", () => {
  const b = B.blockOf(data({ roads: [{ nameLabel: "Elm Street", width: 6, p: [[-90, 20], [0, 20], [90, 22]] }, { nameLabel: "Back", width: 6, p: [[30, 90], [30, -90]] }, { nameLabel: "Path", width: 2, p: [[-90, -30], [90, -30]] }] }), HOME), v = (km) => ({ ...HOME, s: 800 * M.kmAcross(HOME.y) / km }), names = (km, free) => B.streetNames(b, v(km), 800, 800, (s) => s.length * 8, free);
  const l = names(0.3); assert.deepEqual(l.map((n) => n.name).sort(), ["Back", "Elm Street"]); for (const n of l) assert.ok(Math.abs(n.turn) <= Math.PI / 2 + 1e-9); const [p, q] = l.map((n) => n.box); assert.ok(!(p[0] < q[2] && p[2] > q[0] && p[1] < q[3] && p[3] > q[1])); assert.deepEqual(names(2), []); assert.deepEqual(names(0.3, [[0, 0, 800, 800]]), []);
});
test("the way down through the clouds never goes out again: the map ends where it can be closest", () => {
  const w = 800, h = 700, close = { ...mapRoute(HOME, w, h, 1), s: w * M.kmAcross(HOME.y) / B.closest(w) }; assert.ok(close.s > mapRoute(HOME, w, h, 1).s); for (const from of [close, mapRoute(HOME, w, h, 2)]) { let was = Infinity; for (let t = 1; t >= 0; t -= 0.1) { const s = mapLeg(HOME, w, h, from, t, close).s; assert.ok(s >= from.s * 0.999999); assert.ok(was === Infinity || s >= was * 0.999999); was = s; } }
});
test("roofs, streets and the home can be told from the ground in every theme", async () => {
  const { THEMES } = await import(F + "themes.js"), { coloursOf } = await import(F + "area-draw.js"), lum = (c) => { const [r, g, b] = c.match(/\d+/g).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  for (const [id, th] of Object.entries(THEMES)) for (const mode of ["dark", "light"]) { const c = th[mode]; if (!c) continue; const C = coloursOf(c.bg, c.text), K = B.blockColours(C, "#ffd27a"); assert.ok(ratio(K.line, C.land) >= 3, `${id} ${mode}: the edge of a house ${ratio(K.line, C.land).toFixed(2)}`); }
});
test("close up the mark of the home stands over its roof, and the scale is in metres or feet", () => {
  const b = B.blockOf(data(), HOME), v = (km) => ({ ...HOME, s: 800 * M.kmAcross(HOME.y) / km }); assert.deepEqual(B.pinAt(b, v(4), 800, 600, 400, 300), [400, 300]); const [x, y] = B.pinAt(b, v(0.15), 800, 600, 400, 300); near(x, 400, 0.01); near(y, 300 - 5 * 800 / 150 - 30, 0.1);
  assert.equal(B.closest(1200), 0.3); assert.ok(18 * 390 / (B.closest(390) * 1000) > 36, "a house on a phone"); const m = M.scaleBar(v(0.3), 90, "km"), f = M.scaleBar(v(0.3), 90, "mi"); assert.deepEqual([m.n, m.unit], [20, "m"]); assert.deepEqual([f.n, f.unit], [100, "ft"]); assert.ok(f.px <= 90); assert.equal(M.scaleBar(v(30), 90, "km").unit, "km");
});
