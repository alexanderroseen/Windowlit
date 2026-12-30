/* Doors that hit something and passages that are too narrow: how many there are in the example homes, what the row says and offers, and where the mark goes. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self ??= globalThis;
const W = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), F = (n) => import(new URL("fn/" + n, W));
const { CLASHES, clashes, holds, markAt, middleOf, source, texts } = await F("clash-marks.js"), { place } = await F("label-order.js"), { planForm } = await F("planbuild-format.js"), { drawingItems } = await F("drawer-clearance.js");
const TYPES = JSON.parse(fs.readFileSync(new URL("fn/catalog.json", W))).types, HOMES = fs.readdirSync(new URL("demo_homes/", W)).filter((x) => x.endsWith(".json")).sort();
const home = (f) => { const raw = JSON.parse(fs.readFileSync(new URL("demo_homes/" + f, W))), p = planForm(raw), items = raw.furniture || drawingItems(p, raw.items); return { p, items }; };
/** The rows as build() in plan-review.js asks for them. */
function rowsOf(p, items) { const out = []; clashes({ p, home: { clash: source(() => items, TYPES) }, room: (r) => r.nameLabel || r.id, add: (sort, sure, id, more, acts = {}) => out.push({ key: `${sort}:${id}`, sort, sure, ...more, acts }) }); return out; }
const SIZE = 420, sk = (p, s = 40) => ([x, z]) => [SIZE / 2 + (x - p[0]) * s, SIZE / 2 + (z - p[1]) * s];

test("the furnished example homes have one door that hits something and one narrow passage, both in the show home, and nothing else", () => {
  let doors = 0, items = 0; const found = {};
  for (const f of HOMES) { const h = home(f); doors += h.p.openings.filter((o) => o.type === "door" && !o.passage).length; items += h.items.length; const l = rowsOf(h.p, h.items); if (l.length) found[f] = l.map((r) => [r.sort, r.openings, Math.round(r.hit.width * 100), r.sure]); }
  assert.ok(HOMES.length >= 5 && doors > 20 && items > 300, `${HOMES.length} homes, ${doors} doors, ${items} pieces of furniture`);
  assert.deepEqual(Object.keys(found), ["show-home.json"]); const l = found["show-home.json"]; assert.equal(l.length, 2);
  assert.deepEqual(l.find((x) => x[0] === "swing"), ["swing", ["d_liv"], 140, "likely"]); assert.deepEqual([l.find((x) => x[0] === "passage")[2], l.find((x) => x[0] === "passage")[3]], [67, "maybe"]);
});

/** A room of 4 × 3 m with a door in the middle of its lower wall that opens inwards. */
const one = (o = {}) => ({ storeys: 1, bodyList: [{ id: "k1" }], room: [{ id: "r1", nameLabel: "Study", p: [[0, 0], [4, 0], [4, 3], [0, 3]] }], openings: [{ id: "d1", wall: "a", type: "door", pos: 2, width: 0.9, height: 2.1, sill: 0, out: 1, ...o }],
  wallList: [["a", [0, 0], [4, 0]], ["b", [4, 0], [4, 3]], ["c", [4, 3], [0, 3]], ["d", [0, 3], [0, 0]]].map(([id, a, b]) => ({ id, a, b, t: 0.1, storey: 0 })) });
const box = (id, x, z, w, d, h = 80) => ({ id, type: "dresser", name: "Dresser", x, z, m: [w, d, h], storey: 0, y: 0 });

test("a door with a dresser in its way says so, and offers only what helps", () => {
  const p = one(), before = JSON.stringify(p), [r, ...more] = rowsOf(p, [box("m1", 2, 0.5, 60, 40)]); assert.equal(more.length, 0); assert.equal(r.sort, "swing"); assert.ok(CLASHES.has(r.sort)); assert.deepEqual([r.openings, r.items, r.walls], [["d1"], ["m1"], ["a"]]); assert.match(r.text, /Dresser/);
  assert.ok(r.acts.turn, "nothing stands on the other side"); const next = r.acts.turn[1](); assert.equal(next.openings[0].out, -1); assert.equal(rowsOf(next, [box("m1", 2, 0.5, 60, 40)]).length, 0); assert.equal(r.acts.rehang, undefined, "it stands in the middle, so the other side is no better"); assert.equal(JSON.stringify(p), before);
  // It stands at the corner that the leaf only reaches from one of the two sides: then hanging it on the other one helps.
  const beside = [box("m1", 2.35, 0.75, 20, 20)], hung = ["start", undefined].map((handle) => { const q = one({ handle }); return [q, rowsOf(q, beside)]; }), [q, l] = hung.find(([, l]) => l.length) || []; assert.ok(l && hung.some(([, l]) => !l.length)); assert.equal(l[0].acts.rehang[1]().openings[0].handle === "start", q.openings[0].handle !== "start"); assert.equal(rowsOf(l[0].acts.rehang[1](), beside).length, 0);
  assert.equal(rowsOf(one({ passage: "wall" }), [box("m1", 2, 0.5, 60, 40)]).length, 0, "nothing swings in a hole without a door"); assert.equal(rowsOf(p, []).length, 0);
});

test("the mark belongs to the drawing it was counted for", () => {
  const p = one(), [r] = rowsOf(p, [box("m1", 2, 0.5, 60, 40)]); assert.ok(holds(r, p)); assert.ok(holds(r, { ...p, room: [], roof: "flat" })); for (const [k, v] of [["pos", 2.4], ["width", 0.8], ["out", -1], ["handle", "start"]]) assert.equal(holds(r, { ...p, openings: [{ ...p.openings[0], [k]: v }] }), false, k);
  assert.equal(holds(r, { ...p, wallList: p.wallList.map((w) => ({ ...w, a: [w.a[0], w.a[1] + 0.1] })) }), false); assert.equal(holds(r, { ...p, openings: [] }), false); assert.equal(texts([r], { ...p, openings: [] }, 0, sk([0, 0])).length, 0);
});

test("a mark never lies on the chosen measure or the name of a room, wherever they are, and is always there", () => {
  const p = one(), rows = rowsOf(p, [box("m1", 2, 0.5, 60, 40)]), at = middleOf(rows[0].hit), over = (a, b) => Math.abs(a.at[0] - b.at[0]) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.at[1] - b.at[1]) < (a.h + b.h) / 2 - 0.01; let n = 0;
  for (let x = -80; x <= 80; x += 8) for (let y = -80; y <= 80; y += 8) for (const w of [40, 90]) {
    const [mark] = texts(rows, p, 0, sk(at)), measure = { kind: "chosen", text: "4.00 m", w, h: 16, spots: [[SIZE / 2 + x, SIZE / 2 + y]] }, name = { kind: "name", text: "Study", w: 60, h: 20, spots: [[SIZE / 2, SIZE / 2], [SIZE / 2, SIZE / 2 + 24]] }, { shown } = place([mark, name, measure], { w: SIZE, h: SIZE });
    const m = shown.find((t) => t.kind === "clash"), c = shown.find((t) => t.kind === "chosen"); assert.ok(m, `no place for the mark at ${x}, ${y}`); assert.deepEqual(c.at, [SIZE / 2 + x, SIZE / 2 + y]); for (const t of shown) if (t !== m) assert.ok(!over(m, t), `${t.text} at ${x}, ${y}`); n++;
  }
  assert.ok(n > 800); assert.equal(texts(rows, p, 1, sk(at)).length, 0, "another floor");
});

test("a finger finds the nearest mark, and nothing beside it", () => {
  const a = { key: "a" }, b = { key: "b" }, M = [{ row: a, x: 100, y: 100 }, { row: b, x: 130, y: 100 }]; assert.equal(markAt(M, 104, 102), a); assert.equal(markAt(M, 118, 100, true), b); assert.equal(markAt(M, 100, 118), null); assert.equal(markAt(M, 100, 118, true), a); assert.equal(markAt(M, 100, 160, true), null); assert.equal(markAt(null, 1, 1), null);
});
