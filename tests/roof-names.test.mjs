// The names on the roof: only the chosen room and where something happens, and at most two (fn/ui/nalar.js).
import test from "node:test";
import assert from "node:assert/strict";
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }) };
const { ROOF_NAMES, roofNames } = await import("../custom_components/windowlit/www/windowlit/fn/ui/nalar.js");

const lit = (id) => ({ id, s: "tand", plays: false }), off = (id) => ({ id, s: "", plays: false }), warn = (id) => ({ id, s: "warn", plays: false }), music = (id, s = "tand") => ({ id, s, plays: true });
const said = (list, selected) => [...roofNames(list, selected)];

test("lights that are on give no name on the roof", () => { assert.deepEqual(said([lit("a"), lit("b"), lit("c"), off("d")]), []); });
test("the chosen room has its name, lit or not", () => { assert.deepEqual(said([lit("a"), off("d")], "d"), ["d"]); });
test("what is wrong goes before music, and the chosen room before both", () => {
  assert.deepEqual(said([music("m"), lit("a"), warn("w")]), ["w", "m"]);
  assert.deepEqual(said([music("m"), off("c"), warn("w")], "c"), ["c", "w"]);
});
test("never more than two, however much happens", () => {
  const list = ["a", "b", "c", "d", "e"].flatMap((id) => [warn("w" + id), music("m" + id, "")]);
  assert.equal(said(list).length, ROOF_NAMES); assert.equal(said(list, "mc").length, ROOF_NAMES); assert.equal(said(list, "mc")[0], "mc");
  assert.deepEqual(said([]), []);
});
