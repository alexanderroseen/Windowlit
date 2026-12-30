/* Which texts get a place in a crowded drawing: what is chosen, the names of the rooms, questions, areas, other measures. The rest is left as a list. */
import test from "node:test";
import assert from "node:assert/strict";
const { place, gather, leftRows, ORDER } = await import("../custom_components/windowlit/www/windowlit/fn/label-order.js");
const width = (t, px) => t.length * px * 0.6, size = { w: 390, h: 420 }, box = (t) => [t.at[0] - t.w / 2, t.at[1] - t.h / 2, t.at[0] + t.w / 2, t.at[1] + t.h / 2], over = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const one = (kind, x = 100, y = 100, more = {}) => ({ kind, text: kind, w: 60, h: 16, spots: [[x, y]], ...more }), names = (l) => l.map((t) => t.text);

test("with room for one text, the first in the order has it, however late it was drawn", () => {
  for (let i = 0; i < ORDER.length; i++) { const l = ORDER.slice(i).reverse().map((k) => one(k)), r = place(l, size); assert.deepEqual(names(r.shown), [ORDER[i]]); assert.deepEqual(names(r.left), ORDER.slice(i + 1)); }
  assert.deepEqual(names(place([one("measure", 100, 100, { text: "short", first: 40 }), one("measure", 100, 100, { text: "long", first: 90 })], size).shown), ["long"]);
});
test("a text is never put half outside the screen, and what is far outside is not said to be missing unless it was chosen", () => {
  const r = place([one("name", 10, 100), one("area", 500, 100), one("chosen", 500, 100), one("measure", 100, 10, { taken: 1 })], { ...size, taken: [[80, 0, 120, 30]] }); assert.deepEqual(names(r.shown), []); assert.deepEqual(names(r.left), ["chosen", "name", "measure"]);
  assert.deepEqual(place([one("name", 10, 100, { spots: [[10, 100], [40, 100]] })], size).shown[0].at, [40, 100]);
});
const room = (label, id, name, x, y, w, h, area = "12.50 m²") => label.room({ id, name, area, rows: [{ text: name, px: 13, y: -8.5 }, ...(w > 70 ? [{ text: area, px: 13, y: 8.5, area: true }] : [])], at: [x, y], box: [w, h], inside: (a, b) => Math.abs(a - x) <= w / 2 && Math.abs(b - y) <= h / 2 });
test("a name gives way inside its own room, its area follows it, and an area never stands without its name", () => {
  let l = gather(width); room(l, "a", "Hall", 100, 100, 120, 120); l.add(one("chosen", 100, 92)); let r = l.place(size); const [c, n, a] = r.shown; assert.deepEqual([c.text, n.text, a.text], ["chosen", "Hall", "12.50 m²"]); assert.notEqual(n.at[1], 91.5); assert.ok(Math.abs(n.at[1] - 100) < 52); assert.equal(Math.abs(a.at[1] - n.at[1]), 17); assert.deepEqual(r.left, []);
  l = gather(width); room(l, "a", "Hall", 100, 100, 120, 34); l.add(one("chosen", 100, 100, { h: 30 })); r = l.place(size); assert.deepEqual(names(r.shown), ["chosen"]); assert.deepEqual(leftRows(r.left), [{ type: "room", id: "a", title: "Hall", texts: ["12.50 m²"] }]);
});
test("an area without room under its name goes to the list, never over the name", () => {
  const l = gather(width); room(l, "a", "Hall", 100, 100, 120, 60); l.add(one("chosen", 100, 112, { h: 12 })); const r = l.place(size), name = r.shown.find((t) => t.kind === "name"), area = r.shown.find((t) => t.kind === "area");
  assert.ok(name); assert.ok(!area || area.at[1] > name.at[1]); if (!area) assert.deepEqual(leftRows(r.left)[0].texts, ["12.50 m²"]);
});
test("a name that is cut is shown and also listed whole", () => {
  const l = gather(width); l.room({ id: "b", name: "Bathroom", area: "4 m²", rows: [{ text: "Bat…", px: 11, y: 0 }], at: [50, 50], box: [30, 40] }); const r = l.place(size); assert.deepEqual(names(r.shown), ["Bathroom"]); assert.equal(r.shown[0].rows[0].text, "Bat…"); assert.deepEqual(leftRows(r.left), [{ type: "room", id: "b", title: "Bathroom", texts: ["4 m²"] }]);
});
test("the chosen wall has its measure also where a longer wall and a name want the same place, on the other side when that one is taken", () => {
  const l = gather(width); l.keep([0, 100, 390, 140]); l.wall({ id: "w", title: "Wall 1", text: "3.00 m", a: [150, 90], b: [200, 90], t: 6, chosen: true }); l.wall({ id: "v", title: "Wall 2", text: "9.00 m", a: [150, 90], b: [330, 90], t: 6 }); l.wall({ id: "u", title: "Wall 3", text: "1.00 m", a: [150, 300], b: [170, 300], t: 6, small: true });
  const r = l.place(size); assert.deepEqual(names(r.shown), ["3.00 m"]); assert.ok(r.shown[0].at[1] < 90); assert.deepEqual(leftRows(r.left).map((q) => q.title), ["Wall 2", "Wall 3"]);
});
test("a thousand crowded screens: nothing lies on anything, nothing is outside, every text in view is shown or left, and what is given is not changed", () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1000; i++) {
    const l = Array.from({ length: 40 }, (_, k) => ({ kind: ORDER[Math.floor(rnd() * 5)], text: `t${k}`, w: 20 + rnd() * 90, h: 14 + rnd() * 20, spots: Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => [rnd() * 390, rnd() * 420]) })), was = JSON.stringify(l), r = place(l, size); assert.equal(JSON.stringify(l), was); assert.equal(r.shown.length + r.left.length, 40);
    r.shown.forEach((a, m) => { const A = box(a); assert.ok(A[0] >= -1e-9 && A[1] >= -1e-9 && A[2] <= 390 + 1e-9 && A[3] <= 420 + 1e-9); for (const b of r.shown.slice(m + 1)) assert.ok(!over(A.map((v, q) => v + (q < 2 ? 1e-9 : -1e-9)), box(b))); });
  }
});
