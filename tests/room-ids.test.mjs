import test from "node:test";
import assert from "node:assert/strict";

globalThis.self ??= globalThis;
const { translateData } = await import("../custom_components/windowlit/www/windowlit/fn/field-names.js");

const old = {
  rum: [{ id: "hall" }, { id: "kok" }, { id: "bastu" }],
  rumgrupper: [{ id: "g1", rum: ["hall", "kok"] }, { id: "g2", rum: ["bastu"] }],
  omraden: { hall: "hall", koket: "kok", bastun: "bastu" },
};

test("room and area ids keep their own words, however many times a home is read", () => {
  let home = old;
  for (let i = 0; i < 3; i++) {
    home = translateData(home);
    const ids = home.room.map((r) => r.id);
    assert.deepEqual(ids, ["hall", "kok", "bastu"]);
    assert.deepEqual(home.roomGroups.map((g) => g.room), [["hall", "kok"], ["bastu"]]);
    assert.deepEqual(home.regions, old.omraden);
  }
});

test("values stored per room keep the room hall, and a bus route keeps its stop", () => {
  assert.deepEqual(translateData({ hall: { on: true } }), { hall: { on: true } });
  assert.equal(translateData({ hall: 3 }).hold, 3);
  assert.deepEqual(translateData(["light.hall", "hall"]), ["light.hall", "hall"]);
});
