import test from "node:test";
import assert from "node:assert/strict";
const F = "../custom_components/windowlit/www/windowlit/fn/", { betterRoom } = await import(F + "furnish-suggestions.js"), { story } = await import(F + "summary.js"), { advice } = await import(F + "drawer-clearance.js"), { roomToMove } = await import(F + "room-to-move.js");
const room = (id, nameLabel, x, storey = 0) => ({ id, nameLabel, storey, box: [x, 0, x + 3, 3] }), bath = room("b", "Bathroom", 0), living = room("l", "Living room", 6), up = room("u", "Living room", 0, 1), R = [bath, up, living, room("l2", "Living room", 20)];

test("a sofa goes to the nearest living room on the same floor, and what belongs where it lands stays", () => {
  assert.equal(betterRoom("sofa", R, bath), living); assert.equal(betterRoom("sofa", R, living), null); assert.equal(betterRoom("toilet", R, bath), null);
  assert.equal(betterRoom("sofa", [bath, up], bath), null, "no such room on this floor"); assert.equal(betterRoom("plant", R, bath), null, "it may stand anywhere"); assert.equal(betterRoom("sofa", R, null), null);
});
test("nothing is said about the doors until they have been read", () => {
  const h = { states: {}, connected: true }; assert.match(story({ waits: true, h }).sentence, /Loading status/); assert.doesNotMatch(story({ waits: true, h }).under, /locks and doors show/);
  assert.match(story({ h }).sentence, /not measured/); assert.match(story({ poster: [], give: { tot: 2, responding: 2, read: 1, opened: 1 }, h }).sentence, /locked and closed/);
});
test("a door that hits something is called by the room it opens into, as in the panel", () => {
  const P = (x0, x1) => [[x0, 0], [x1, 0], [x1, 4], [x0, 4]], plan = { wallList: [{ id: "w", a: [4, 0], b: [4, 4], t: 0.1 }], room: [{ id: "l", nameLabel: "Living room", p: P(0, 4) }, { id: "h", nameLabel: "Hall", p: P(4, 6) }] };
  for (const [out, x, name] of [[1, 3.5, "Living room"], [-1, 4.5, "Hall"]]) {
    const hits = roomToMove({ ...plan, openings: [{ id: "d", wall: "w", type: "door", pos: 2, width: 0.9, height: 2.1, sill: 0, out }], furniture: [{ id: "t", type: "table", nameLabel: "Table", x, z: 2, m: [60, 60, 70], aimDir: 0 }] }, {}).filter((q) => q.kind === "swing");
    assert.equal(hits.length, 1); assert.match(advice(hits[0]), new RegExp(`door to ${name} hits Table`));
  }
});
test("a room is looked into from near, not from afar", async () => {
  const { looksIn } = await import(F + "room-at.js"), card = (y) => ({ _cam: { position: { x: 3, y, z: 0 } }, _controls: { target: { x: 0, y: 0, z: 0 } } }); assert.equal(looksIn(card(4)), true); assert.equal(looksIn(card(20)), false); assert.equal(looksIn({}), false);
});
