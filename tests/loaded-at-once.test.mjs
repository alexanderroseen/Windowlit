/* What a twin file or a restored point has written is seen at once, without loading the page again. The home, the file and the box are those of twin-home.mjs. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ALL, EVENTS, S, at, full, home } from "./twin-home.mjs";
const file = (storage) => JSON.stringify({ format: "sg-twin", version: 3, storage }), DOOR = "binary_sensor.door", doors = await at("fn/door-type.js"), bus = (await at("fn/bus.js")).default;
const RELOAD = /data-tv="reload"/, last = (h) => h.dialogs.at(-1) + h.buttons;
/** The card has already read what is read once for each page. */
function open(data = {}, more = {}) {
  const h = home(data, more), k = h.card, seen = { applied: 0, updated: 0, bus: [], choices: 0 }, on = Object.assign(Object.create(bus), { k: { ...k, _drawNow() {} }, text() {}, awake() {}, teardown() {}, buildSurroundings() { seen.bus.push(this.o.route); } });
  Object.assign(k, { _lightOwn: {}, _lightOwnP: Promise.resolve(), _doorType: {}, _touchControl: {}, _apply: () => seen.applied++, _drawNow() {}, _fn: { activeOnes: new Map([["bus", on]]), update: () => seen.updated++, retrieve: async () => { seen.choices++; } } }); return Object.assign(h, { k, seen });
}

test("the light of a lamp, the kind of a door, the lamps of a motion sensor and the bus route are there at once, and no button asks for the page", async () => {
  const f = full(), h = open(); await h.load(file({ sg_lamp_ljus: f.sg_lamp_ljus, sg_dorrtyp: f.sg_dorrtyp, sg_rorstyr: f.sg_rorstyr, sg_buss: f.sg_buss }));
  assert.equal(h.k._lightOwn["light.kitchen"].lm, 800); assert.ok(h.seen.applied, "the light is worked out again"); assert.equal(doors.doorType(h.k, DOOR, "door"), "outdoor"); assert.equal(h.k._doorType[DOOR], "outdoor"); assert.deepEqual(h.k._touchControl["light.kitchen"], ["binary_sensor.move1"]);
  assert.deepEqual(h.seen.bus, [f.sg_buss.route]); assert.ok(h.seen.updated); assert.doesNotMatch(last(h), RELOAD); assert.doesNotMatch(last(h), /Load the page again/); assert.match(last(h), /Loaded:/); assert.equal(h.built, undefined, "the house stands as it is");
});
test("every part of the file is taken in by the card or by building the house again, and none asks for the page", async () => {
  const f = full(), LIGHT = ["sg_namn", "sg_enheter_koppling", "sg_enheter_pos", "sg_lampor_pos", "sg_utelampor_pos", "sg_zigbee_pos", "sg_vaxt_pos", "sg_lamp_ljus", "sg_dorrtyp", "sg_rorstyr", "sg_buss", EVENTS];
  const NOTHING = ["sg_plant_strings", "sg_dolda", "sg_las", "sg_skarmslackare", "sg_vaxter", "sg_plant_months", "sg_drawing_names", "sg_house_proposals", "sg_home_binder", "sg_home_walls"];   // followed, or read each time they are opened
  for (const key of ALL) { const h = open({}, { items: () => true }); await h.load(file({ [key]: f[key] })); assert.deepEqual([h.rebuilt || 0, h.built || 0], LIGHT.includes(key) ? [1, 0] : NOTHING.includes(key) ? [0, 0] : [0, 1], key); assert.doesNotMatch(last(h), RELOAD, key); }
  const all = open({}, { items: () => true }); await all.load(file(f)); assert.deepEqual([all.rebuilt || 0, all.built], [0, 1], "once for all of them"); assert.doesNotMatch(last(all), RELOAD);
});
test("the button is there when something is not saved, or when the house could not be built again", async () => {
  const f = full(), one = async (more) => { const h = open(); Object.assign(h.k, more); const was = console.error; console.error = () => {}; try { await h.load(file({ sg_foremal: f.sg_foremal })); } finally { console.error = was; } return h; };
  for (const [why, more] of Object.entries({ "a drawing is open": { _drawingNow: true }, "a thing is being moved": { _fmActive: { draft: { id: "fm_1" } } }, "plants are being moved": { _mode: { activeOnes: () => [{ id: "placera-vaxter" }], unsaved: () => true } } })) { const h = await one(more); assert.match(last(h), RELOAD, why); assert.match(last(h), /Load the page again to see everything/, why); assert.equal(h.built, undefined, why + ": nothing is thrown away"); }
  assert.match(last(await one({ _buildAbout: async () => { throw new Error("no graphics"); } })), RELOAD); const gone = open(); gone.k._buildAbout = async () => { gone.k._scen = null; }; await gone.load(file({ sg_foremal: f.sg_foremal })); assert.match(last(gone), RELOAD);
  assert.doesNotMatch(last(await one({ _mode: { activeOnes: () => [{ id: "furnish" }], unsaved: () => false } })), RELOAD);
});
test("the example home gives way to the one that was loaded, whatever was in the file", async () => { const h = open(); h.k._data.exampleHouse = true; await h.load(file({ sg_lampor_pos: full().sg_lampor_pos })); assert.equal(h.built, 1); assert.doesNotMatch(last(h), RELOAD); });
test("the view stays when the furniture has changed, and is that of the new house when the drawing has", async () => {
  const vec = (n) => ({ n, clone: () => vec(n), copy(v) { this.n = v.n; } });
  for (const [key, there] of [["sg_foremal", 7], ["sg_planritning", 1]]) { const h = open({}, { items: () => true }); Object.assign(h.k, { _cam: { position: vec(7) }, _controls: { target: vec(7), update() {} }, _buildAbout: async () => { h.k._cam = { position: vec(1) }; h.k._controls = { target: vec(1), update() {} }; } }); await h.load(file({ [key]: full()[key] })); assert.deepEqual([h.k._cam.position.n, h.k._controls.target.n], [there, there], key); }
});
test("a point that is put back under Undo changes is seen at once too", async () => {
  const { show } = await at("fn/restore.js"), h = open({ sg_lamp_ljus: { "light.kitchen": { lm: 500 } } }); await S.readAndWrite(h.source, "sg_lamp_ljus", (v) => { v["light.kitchen"] = { lm: 900 }; }); h.k._lightOwn = { "light.kitchen": { lm: 900 } };
  const point = (await S.readPoints(h.source)).points[0], said = [], replies = ["p:" + point.id, "read", "close"]; await show(h.k, null, { PART_NAME: {}, openUpDialog: () => ({ onClose() {}, content(html, buttons) { said.push(html); return buttons.length ? Promise.resolve(replies.shift()) : undefined; } }) });
  assert.equal(h.data.sg_lamp_ljus["light.kitchen"].lm, 500); assert.equal(h.k._lightOwn["light.kitchen"].lm, 500); assert.doesNotMatch(said.at(-1), /Load the page again/);
});
test("Settings that is open behind the box shows the camera that is put back, after the choices have been read", async () => {
  const h = open(), order = []; h.k._fn.retrieve = async () => { await null; order.push("read"); }; h.k._setting = { changed: (all) => order.push(all === true ? "drawn" : "updated") };
  await h.load(file({ [EVENTS]: full()[EVENTS] })); assert.deepEqual(order, ["read", "drawn"]);
  order.length = 0; await h.load(file({ sg_namn: full().sg_namn })); assert.deepEqual(order, [], "nothing else of it is changed");
});
test("a box that is open stays while the house is built again, and closes as before when the card is gone", async () => {
  const card = await readFile(new URL("../custom_components/windowlit/www/windowlit/windowlit-card.js", import.meta.url), "utf8"), body = /async _buildAbout\(\) \{([\s\S]*?)\r?\n  \}/.exec(card)[1], Later = (async () => {}).constructor;
  const tool = (await at("fn/export.js")).default, row = { hidden: false }, done = []; let closed = 0;
  const k = { _tvDialog: { close: () => { closed++; k._tvDialog = null; } }, _stop() { done.push("stop"); tool.stop.call({ ctx: { card: k, rotation: { querySelector: () => row } } }); }, _newCanvas() {}, _start: async () => { done.push("start"); } };
  await new Later("stay", "canKeep", "hold", body).call(k, () => {}, () => false, () => {}); assert.deepEqual(done, ["stop", "start"]); assert.equal(closed, 0); assert.ok(k._tvDialog, "and can be closed by the next one"); k._stop(); assert.equal(closed, 1);
});
