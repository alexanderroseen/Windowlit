/* The parts that keep a house where it stands while its drawing is changed, one by one and without the drawing tool: house-place.js, left-behind.js and link-edits.js. With the tool: drawing-stays.test.mjs. */
import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n), { DRAWN_CENTRE, planMode } = await load("planbuild.js"), H = await load("house-place.js"), L = await load("left-behind.js"), E = await load("link-edits.js");
const copy = (v) => JSON.parse(JSON.stringify(v)), box = (x, z, w, d, id = "w") => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]].map((a, i, P) => ({ id: id + i, a, b: P[(i + 1) % 4], t: 0.2, storey: 0 }));
const HOME = () => ({ wallList: [...box(0, 0, 8, 6), { id: "in", a: [4, 0], b: [4, 6], t: 0.1, storey: 0 }], room: [], openings: [] }), at = (p, id) => { const w = p.wallList.find((x) => x.id === id), { m } = planMode(p); return [...m(w.a), ...m(w.b)]; };
/** The right wall m metres further out, with the ends of its neighbours. */
const wider = (p, m = 1) => { const q = copy(p); for (const w of q.wallList) for (const k of ["a", "b"]) if (w[k][0] === 8) w[k][0] += m; return q; };

test("a wall 1 m further out: without a place the others would go 50 cm, and with it they stand still", () => {
  const a = HOME(), b = wider(a); assert.ok(Math.abs(at(b, "in")[0] - at(a, "in")[0] + 0.5) < 1e-9, "as it was before"); assert.equal(H.hold(a, b), b); assert.deepEqual(at(b, "in"), at(a, "in")); assert.deepEqual(at(b, "w3"), at(a, "w3")); assert.deepEqual(b.kept, { home: { x: DRAWN_CENTRE[0], z: DRAWN_CENTRE[1] } }); assert.deepEqual(H.homePoint(b), H.homePoint(a));
  const c = wider(b, 0); for (const w of c.wallList) for (const k of ["a", "b"]) if (w[k][0] === 9) w[k][0] = 8; H.hold(b, c); assert.deepEqual([c.origin, c.kept], [undefined, null], "back as it was: no place is needed"); assert.deepEqual(at(c, "in"), at(a, "in"));
});
test("a drawing that is not changed, or changed in its middle, gets no field", () => { for (const f of [(p) => p, (p) => { p.wallList[4].a[0] = p.wallList[4].b[0] = 3; return p; }]) { const a = HOME(), b = f(copy(a)), text = JSON.stringify(b); H.hold(a, b); assert.equal(JSON.stringify(b), text); } });
test("the drawing moved as a whole is no move of the house, and a new house is put in the middle", () => {
  const a = HOME(), b = copy(a); for (const w of b.wallList) for (const k of ["a", "b"]) w[k] = [w[k][0] + 3, w[k][1] - 2]; assert.deepEqual(H.movedBy(a, b), [3, -2]); H.hold(a, b); assert.equal(b.origin, undefined); assert.ok(at(b, "in").every((v, i) => Math.abs(v - at(a, "in")[i]) < 1e-9));
  const other = { wallList: box(20, 20, 5, 5, "n"), room: [] }; assert.equal(H.movedBy(a, other), null); H.hold(a, other); assert.equal(other.origin, undefined); assert.equal(H.hold(null, HOME()).origin, undefined); assert.equal(H.hold(a, { wallList: [], room: [] }).origin, undefined);
});
test("where the home is: the middle that a drawn house is put in, 0 for one from the map, and what is kept goes before both", () => {
  assert.deepEqual(H.homePoint(HOME()), [...DRAWN_CENTRE]); const map = { ...HOME(), origin: [-4, -3] }; assert.deepEqual(H.homePoint(map), [0, 0]); assert.deepEqual(H.homePoint({ ...map, kept: { home: { x: 1, z: 2 } } }), [1, 2]); assert.deepEqual(H.homePoint({ ...map, kept: { home: { x: "1", z: null } } }), [0, 0], "what cannot be read is not a place");
  const b = wider(map); H.hold(map, b); assert.deepEqual([b.origin, b.kept], [[-4, -3], undefined], "a place from the map is kept as it is");
});
test("what stood by the wall is said until it is moved, the wall is back or it is gone; what hung on it hangs in the air", () => {
  const a = HOME(), b = wider(a), [dx, dz] = H.shiftOf(a), items = { fm_1: { nameLabel: "Sofa", x: 7.4 + dx, z: 3 + dz, y: 0, aimDir: 90, m: [200, 90, 80] }, fm_2: { nameLabel: "Table", x: 2 + dx, z: 3 + dz, y: 0, aimDir: 0, m: [100, 80, 75] } }, lamp = { "light.wall": [7.9 + dx, 1 + dz, { h: 1.6 }] }, things = L.thingsOf(a, items, [lamp]); H.hold(a, b); L.note(a, b, things);
  assert.deepEqual(Object.keys(b.kept.left).sort(), ["fm_1", "light.wall"]); const rows = L.still(b, things); assert.deepEqual(rows.map((r) => [r.thing.id, r.how, r.cm]), [["fm_1", "gap", 100], ["light.wall", "gap", 100]]); assert.deepEqual(L.still(b, L.thingsOf(b, { ...items, fm_1: { ...items.fm_1, x: items.fm_1.x + 1 } })), []); assert.deepEqual(L.still({ ...copy(a), kept: b.kept }, things), []);
  const c = copy(a); for (const w of c.wallList) for (const k of ["a", "b"]) if (w[k][0] === 8) w[k][0] = 7.4; H.hold(a, c); L.note(a, c, things); assert.equal(L.still(c, things).find((r) => r.thing.id === "fm_1").how, "in"); const plain = copy(a); L.note(a, plain, things); assert.equal("kept" in plain, false);
});
test("a link: chosen twice is one edit, chosen back is none, Undo after Save takes it back, and it is never written over another", () => {
  const q = { type: "tv" }; let e = E.choose({}, "fm_1", q, { ...q, ent: "light.a" }); e = E.choose(e, "fm_1", { ...q, ent: "light.a" }, { ...q, ent: "light.b" }); assert.deepEqual(e, { fm_1: { field: "ent", from: null, to: "light.b" } }); assert.deepEqual(E.choose(e, "fm_1", { ...q, ent: "light.b" }, q), {});
  const S = { fm_1: { ...q } }; assert.deepEqual(E.write(S, E.left(e)), { n: 1, lost: [] }); assert.equal(S.fm_1.ent, "light.b"); assert.deepEqual(E.left(e, e), {}); assert.deepEqual(E.write(S, E.left({}, e)), { n: 1, lost: [] }); assert.deepEqual(S.fm_1, q);
  const T = { fm_1: { ...q, ent: "light.other" } }; assert.deepEqual(E.write(T, e), { n: 0, lost: ["fm_1"] }); assert.equal(T.fm_1.ent, "light.other"); assert.deepEqual(E.write({}, e), { n: 0, lost: ["fm_1"] }); assert.equal(E.shown(T, e), T);
  assert.deepEqual(E.editsOf({ kept: { linkEdits: JSON.parse('{"__proto__":{"field":"ent"},"a b":{"field":"ent"},"ok":{"field":"x","to":"y"},"fm_2":{"field":"ent","from":null,"to":"light.c"}}') } }), { fm_2: { field: "ent", from: null, to: "light.c" } }, "only what can be a link is read from a file");
});
