/* The streets and the houses near the home on the map: when they are asked for, that nothing of the home's own block is drawn twice, their names, and the yes they need. How it looks is seen in pictures. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {};
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {} }), addEventListener() {}, documentElement: {} }; globalThis.Path2D ??= class { moveTo() {} lineTo() {} closePath() {} };
const kept = new Map(); globalThis.localStorage = { getItem: (q) => kept.get(q) ?? null, setItem: (q, v) => kept.set(q, v), removeItem: (q) => kept.delete(q) };
const F = "../custom_components/windowlit/www/windowlit/fn/", S = await import(F + "area-streets.js"), B = await import(F + "area-block.js"), M = await import(F + "area-math.js"), { AreaGate } = await import(F + "area-gate.js");
const HOME = M.worldOf(59, 15), METRES = M.kmAcross(HOME.y) * 1000, n = 2 ** 14, X = Math.floor(HOME.x * n), Y = Math.floor(HOME.y * n), square = (x, z, s) => [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z + s]];
/** Metres east and south of the home to the steps of the tile the home is in, as the tile is kept: each point from the one before. */
const line = (p) => { let a = 0, b = 0; return p.flatMap(([x, y]) => { const u = Math.round(((HOME.x + x / METRES) * n - X) * 4096), v = Math.round(((HOME.y + y / METRES) * n - Y) * 4096), q = [u - a, v - b]; a = u; b = v; return q; }); };
const tile = (more) => ({ z: 14, x: X, y: Y, water: [], houses: [], roads: {}, names: [], ...more }), view = (km, w = 800) => ({ ...HOME, s: w * M.kmAcross(HOME.y) / km });
const block = (neighbours = [], roads = []) => B.blockOf({ room: [{ id: "r", poly: square(0, 0, 5) }], surroundings: { geo: { lat: 59, lon: 15, north: [0, -1] }, neighbours, roads } }, HOME);
const wait = () => new Promise((r) => setTimeout(r));

test("a house of the home's own block is not drawn twice, and the others are left", () => {
  const b = block([{ ring: square(60, 0, 6) }, { ring: square(0, 60, 6) }, { ring: square(-60, 0, 6) }, { ring: square(0, -60, 6) }]), at = [[3, 2], [68, 4], [25, 20], [300, 10], [0, -95]], t = tile({ houses: at.map(([x, y]) => line(square(x, y, 5))) });
  assert.deepEqual(S.housesLeft(t, S.coverOf(b)), [t.houses[3], t.houses[4]], "the home, its neighbour a little beside, and one that was taken away in the drawing are the block's"); assert.equal(S.housesLeft(t, S.coverOf(null)).length, 5);
});
test("the hull holds every point and has no dent", () => { const h = S.hullOf([[0, 0], [4, 0], [4, 4], [0, 4], [2, 2], [2, 0], [1, 3]]); assert.equal(h.length, 4); assert.deepEqual(S.hullOf([[0, 0], [1, 1]]), []); });

test("they are asked for once, when somebody is near, and again the next time if it went wrong", async () => {
  const asked = []; let fail = true; const k = { _hass: { callWS: async (m) => { asked.push(m); if (fail) throw Error("down"); return { streets: [tile()] }; } } }; let drawn = 0; const s = new S.AreaStreets(k, HOME, () => drawn++);
  s.want(30); assert.equal(asked.length, 0); s.want(3); s.want(2); await wait(); assert.equal(asked.length, 1); assert.equal(asked[0].streets, true); assert.equal(s.tiles, null); fail = false; s.close(); s.want(2); await wait(); assert.equal(asked.length, 2); assert.equal(drawn, 1); s.close(); s.want(1); assert.equal(asked.length, 2);
});
function canvas() { const did = []; return { did, ...Object.fromEntries(["setTransform", "fillRect", "save", "restore", "beginPath", "rect", "clip", "moveTo", "lineTo", "closePath", "fill"].map((q) => [q, () => did.push(q)])), stroke(p) { did.push("stroke"); } }; }
test("what is drawn: nothing far out, and less while the fingers move", () => {
  const s = new S.AreaStreets({ _hass: {} }, HOME, () => {}); s.asked = true; const C = { land: "#111", sea: "#012", shore: "#345", block: {} }, draw = (km, quick) => { const c = canvas(); const any = s.draw(c, null, view(km), 800, 600, 1, C, 800, quick); return [any, c.did.filter((q) => q === "stroke").length]; };
  assert.deepEqual(draw(1), [false, 0]); s.tiles = [tile({ houses: [line(square(50, 50, 8))], roads: { minor: [line([[-90, 9], [90, 9]])], path: [line([[-90, 30], [90, 30]])] } })]; assert.deepEqual(draw(4), [false, 0]); const [any, all] = draw(1), [, less] = draw(1, true); assert.ok(any && less > 0 && less < all, `${less} ${all}`);
});
test("a street that the block has too is named once, and one that is not in sight is left out", () => {
  const s = new S.AreaStreets({ _hass: {} }, HOME, () => {}), b = block([], [{ nameLabel: "Elm Street", width: 6, p: [[-90, 20], [90, 20]] }]); s.tiles = [tile({ names: [["Elm Street", "minor", line([[-150, 20], [150, 20]])], ["High Street", "main", line([[-150, 90], [150, 90]])], ["A path", "path", line([[-150, -60], [150, -60]])], ["Far Road", "minor", line([[-150, 900], [150, 900]])]] })];
  const named = s.named(b, view(0.5), 800, 600); assert.ok(!named.roads.some((r) => r.name === "Far Road")); const l = B.streetNames(named, view(0.5), 800, 600, (q) => 7 * q.length); assert.deepEqual(l.map((q) => q.name).sort(), ["Elm Street", "High Street"]);
  const high = l.find((q) => q.name === "High Street"); assert.ok(Math.abs(high.y - 300 - 90 * 800 / 500) < 3, `${high.y}`); assert.deepEqual(s.named(null, view(4), 800, 600).roads, []); assert.deepEqual(s.named(null, view(0.5), 800, 600).at, HOME);
});

const gate = async (answer, admin = true) => { const before = { before() {} }, g = new AreaGate({ _hass: { areaPlace: { latitude: 59, longitude: 15 }, callWS: async () => answer }, isAdmin: () => admin, shadowRoot: { querySelector: () => ({ querySelector: () => before }) } }); const make = document.createElement; document.createElement = () => ({ dataset: {}, lastChild: {}, setAttribute() {}, addEventListener() {} }); try { await g.start(); } finally { document.createElement = make; } return g; };
test("a home with a map is asked before the streets are fetched, an administrator only, and not again after a no", async () => {
  const has = { exists: true, detail: true, streets: false }; assert.equal((await gate(has)).rough, "streets"); assert.equal((await gate(has, false)).rough, ""); assert.equal((await gate({ ...has, streets: true })).rough, ""); assert.equal((await gate({ exists: true, detail: false, streets: false })).rough, "map");
  kept.set("windowlit_no_streets", "1"); assert.equal((await gate(has)).rough, ""); kept.clear();
});
test("an integration from before the streets is not sent a word it does not know", async () => {
  const old = await gate({ exists: true, detail: true }); assert.equal(old.rough, ""); assert.deepEqual(old.all, { detail: true }); assert.deepEqual((await gate({ exists: false, detail: false, streets: false })).all, { detail: true, streets: true });
});
