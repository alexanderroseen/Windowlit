// Rooms from a vacuum's map (G-19b): the vacuum's own millimetres, turned and mirrored any way, must land on the rooms already drawn.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self = globalThis;
const { dkSources, dkMethods } = await import("../custom_components/windowlit/www/windowlit/fn/vacuum-map.js");

const HOUSE = { Kitchen: [0, 0, 4, 3], Office: [4.2, 0, 7.2, 5], Hall: [0, 3.2, 4, 5], Bedroom: [7.4, 0, 11, 3.4] };
const corners = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
const drawer = (hass, names) => ({ ...dkMethods, storey: 0, k: { _hass: hass }, view: { cx: 0, cz: 0 }, notes: [], notify(m) { this.notes.push(m); }, corner: () => [], draw() {}, drawDk() {},
  dlg: { querySelector: () => null }, rm: () => names.map((n) => ({ nameLabel: n, p: corners(HOUSE[n]) })) });
const hassWith = (toVacuum) => ({ entities: { "vacuum.robot": { device_id: "d1" }, "camera.robot": { device_id: "d1" }, "camera.door": { device_id: "d2" } }, states: {
  "camera.door": { state: "idle", attributes: { friendly_name: "Door" } }, "camera.robot": { state: "idle", attributes: { friendly_name: "Robot map", rooms: Object.fromEntries(Object.entries(HOUSE).map(([name, b], i) => {
    const p = toVacuum(b[0], b[1]), q = toVacuum(b[2], b[3]);
    return [i + 1, { name, x0: Math.min(p[0], q[0]) * 1000, y0: Math.min(p[1], q[1]) * 1000, x1: Math.max(p[0], q[0]) * 1000, y1: Math.max(p[1], q[1]) * 1000 }]; })) } } } });

test("only the vacuum's camera is offered, not the door's", () => {
  const S = dkSources(hassWith((x, z) => [x, z])); assert.deepEqual(S.map((s) => s.id), ["camera.robot"]); assert.equal(S[0].room.length, 4);
});
for (const [name, f] of Object.entries({ straight: (x, z) => [x + 2, z - 5], mirrored: (x, z) => [-x + 3, z + 1], "a quarter turn": (x, z) => [z + 1, -x], "turned and mirrored": (x, z) => [-z, -x + 9] }))
  test(`a map lying ${name} lands on the house, and rooms already drawn are not chosen`, () => {
    const t = drawer(hassWith(f), ["Kitchen", "Office", "Hall"]); t.dkSuggest(); assert.equal(t.dk.fitted, true);
    for (const r of t.dk.itemList) {
      const got = [...r.p[0], ...r.p[2]], want = HOUSE[r.nameLabel];
      got.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 0.02, `${r.nameLabel}: ${got} should be ${want}`));
      assert.equal(r.choice, r.nameLabel === "Bedroom");
    }
  });
test("without a room to match the rooms are still shown, and the person is asked to turn them", () => {
  const t = drawer(hassWith((x, z) => [x, z]), []); t.dkSuggest(); assert.equal(t.dk.fitted, false); assert.equal(t.dk.itemList.length, 4); assert.match(t.notes.at(-1), /Rotate, mirror and move/);
});
