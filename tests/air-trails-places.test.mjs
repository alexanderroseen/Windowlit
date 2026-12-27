// Where the layer "Warmth and air" (fn/air-trails.js) is chosen, and who has it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL("http://localhost/"); globalThis.screen ??= { width: 1280, height: 800 }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", L = await import(web + "functions.js"), { moduleFile } = await import(web + "fn/module-file.js"), ID = "air-trails";
const features = (profile) => new L.Features({ _config: profile ? { profile } : {}, _hass: { states: {} }, _data: null, isAdmin: () => false });

test("a layer of its own that is off on every screen until somebody chooses it, also one who is no administrator", () => {
  const f = L.FEATURES.find((x) => x.id === ID); assert.deepEqual([f.standard, !!f.admin, f.kind, f.layerGroup, moduleFile(ID)], [[0, 0, 0], false, "layer", "hemmet", ID]); assert.ok(L.LAYER_TEXT[ID][1]);
  const F = features(); assert.deepEqual([F.active(ID), F.finns(ID)], [false, true]); F.custom[ID] = true; assert.equal(F.active(ID), true);
});
test("not on a screen for a child or a babysitter", () => { for (const p of ["barn", "barnvakt"]) { const F = features(p); F.custom[ID] = true; assert.deepEqual([F.active(ID), F.finns(ID)], [false, false], p); } });
test("its panel lies right under Indoor climate", () => { assert.match(readFileSync(new URL(web + "windowlit-card.js", import.meta.url), "utf8"), /const OV_ORDER = \[[^\]]*"climate", "air-trails",/); });
