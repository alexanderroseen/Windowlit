// Where the layer "Music between the rooms" (fn/music-trails.js) is chosen, who has it, and the two that play together in the example homes (datasource/demo.js).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL("http://localhost/"); globalThis.screen ??= { width: 1280, height: 800 }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", L = await import(web + "functions.js"), { moduleFile } = await import(web + "fn/module-file.js"), ID = "music-trails";
const features = (profile) => new L.Features({ _config: profile ? { profile } : {}, _hass: { states: {} }, _data: null, isAdmin: () => false });

test("a layer of its own that is off on every screen until somebody chooses it, also one who is no administrator", () => {
  const f = L.FEATURES.find((x) => x.id === ID); assert.deepEqual([f.standard, !!f.admin, f.kind, f.layerGroup, moduleFile(ID)], [[0, 0, 0], false, "layer", "hemmet", ID]); assert.ok(L.LAYER_TEXT[ID][1]);
  const F = features(); assert.deepEqual([F.active(ID), F.finns(ID)], [false, true]); F.custom[ID] = true; assert.equal(F.active(ID), true);
});
test("not on a screen for a child or a babysitter", () => { for (const p of ["barn", "barnvakt"]) { const F = features(p); F.custom[ID] = true; assert.deepEqual([F.active(ID), F.finns(ID)], [false, false], p); } });
test("its panel has a place of its own", () => { assert.match(readFileSync(new URL(web + "windowlit-card.js", import.meta.url), "utf8"), /const OV_ORDER = \[[^\]]*"pets", "music-trails",/); });
test("two players of an example home play together while the layer is on, and are as they were afterwards", async () => {
  const { demoSource } = await import(web + "datasource/demo.js"), { buildHouseEverything, readPlan } = await import(web + "fn/planbuild.js"), { musicNow, sameText } = await import(web + "fn/music-trails.js"), copy = (v) => JSON.parse(JSON.stringify(v));
  for (const n of ["show-home", "villa-1-storey"]) {
    const plan = JSON.parse(readFileSync(new URL(`${web}demo_homes/${n}.json`, import.meta.url), "utf8")), s = await demoSource({ plan: copy(plan), planName: n, language: "en", permanent: false }), d = await buildHouseEverything(await readPlan(copy(plan)), {}), players = () => copy(Object.values(s.hass.states).filter((x) => x.entity_id.startsWith("media_player."))), before = players(); let told = 0; s.listen(() => told++);
    const now = async () => musicNow({ _data: d, _hass: s.hass, _fmStorage: await s.readOut("sg_foremal") }, s.hass); s.music(true); s.music(true); const r = await now(); assert.deepEqual([r.players.length, r.trails.length, r.homeless, told], [2, 1, 0, 1], n); assert.match(sameText(s.hass, r.groups[0].members), /Kitchen and Living room play the same/);
    s.music(false); assert.deepEqual(players().map((x) => [x.state, x.attributes]), before.map((x) => [x.state, x.attributes]), n); assert.equal((await now()).trails.length, 0); s.music(false); assert.equal(told, 2);
    s.music(true); await s.hass.callService("media_player", "media_pause", { entity_id: r.players[0].ent }); assert.equal((await now()).trails.length, 0); s.music(false); assert.equal(s.hass.states[r.players[0].ent].state, "paused", "what somebody did meanwhile stays");
  }
  const flat = await demoSource({ plan: JSON.parse(readFileSync(new URL(web + "demo_homes/flat-2-rooms.json", import.meta.url), "utf8")), planName: "flat-2-rooms", language: "en", permanent: false }), was = copy(flat.hass.states); flat.music(true); flat.music(false); assert.deepEqual(Object.keys(flat.hass.states), Object.keys(was));   // one player is no group
});
