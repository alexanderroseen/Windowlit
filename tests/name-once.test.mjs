import test from "node:test";
import assert from "node:assert/strict";
const { nameOnce } = await import("../custom_components/windowlit/www/windowlit/fn/text.js");
test("a name that is written twice is said once, and other names are left alone", () => {
  for (const [a, b] of [["Left door Left door", "Left door"], ["Höger garageport Höger garageport", "Höger garageport"], ["Hall", "Hall"], ["Hall hallway", "Hall hallway"], ["Lamp 1 Lamp 2", "Lamp 1 Lamp 2"], ["TV TV", "TV TV"], ["", ""]]) assert.equal(nameOnce(a), b);
});
