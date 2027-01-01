/* Undo changes has what shows the camera when something happens. The choices of the screens are kept in the same place, and are never in it. */
import test from "node:test";
import assert from "node:assert/strict";
import { EVENTS, S, at, home } from "./twin-home.mjs";
const copy = (v) => structuredClone(v), gate = (id, camera = "camera.drive") => ({ kind: "gate", id, camera }), SCREENS = () => ({ standard: { telefon: { tips: true } }, displays: { d1: { nameLabel: "Hall", features: { bus: true } } } });
/** As event-choice.js saves it. */
const choose = (h, f) => S.readAndWrite(h.source, EVENTS, f, (v) => Object.assign({ standard: {}, displays: {} }, v), { display: "Phone" }), points = async (h) => (await S.readPoints(h.source)).points;

test("a camera that is chosen, changed or taken away can be undone, and the screens keep what they have", async () => {
  const h = home({ [EVENTS]: { ...SCREENS(), events: [gate("cover.garage")] } }); await choose(h, (d) => { d.events[0].camera = "camera.porch"; });
  const [p] = await points(h); assert.ok(p, "there is a point"); assert.equal(p.keyName, EVENTS); assert.equal(p.display, "Phone"); assert.deepEqual(p.desc.poster, ["gate:cover.garage"]); assert.doesNotMatch(JSON.stringify(h.data.sg_aterstallning), /Hall|telefon|features/, "nothing of the screens is in it");
  await choose(h, (d) => { d.displays.d1.features.bus = false; d.displays.d2 = { nameLabel: "Kitchen" }; }); assert.equal((await points(h)).length, 1, "a choice of a screen makes no point");
  await S.restorePoint(h.source, p); assert.deepEqual(h.data[EVENTS], { standard: { telefon: { tips: true } }, displays: { d1: { nameLabel: "Hall", features: { bus: false } }, d2: { nameLabel: "Kitchen" } }, events: [gate("cover.garage")] });
  await S.restorePoint(h.source, (await points(h))[0]); assert.equal(h.data[EVENTS].events[0].camera, "camera.porch", "undone is undone too"); assert.equal(h.data[EVENTS].displays.d2.nameLabel, "Kitchen");
});
test("back to when nothing was chosen, the way it was saved then", async () => { const h = home({ [EVENTS]: SCREENS() }); await choose(h, (d) => { d.events = [gate("cover.garage", null)]; }); await S.restorePoint(h.source, (await points(h))[0]); assert.deepEqual(h.data[EVENTS], SCREENS()); });
test("one that was taken away is in the recycle bin, and comes back beside the others", async () => {
  const h = home({ [EVENTS]: { ...SCREENS(), events: [gate("cover.garage"), gate("cover.gate")] } }); await choose(h, (d) => { d.events = [d.events[1]]; }); const { basket } = await S.readPoints(h.source); assert.deepEqual(basket.map((x) => [x.keyName, x.entry]), [[EVENTS, "gate:cover.garage"]]);
  await S.restoreBasket(h.source, basket[0].id); assert.deepEqual(h.data[EVENTS], { ...SCREENS(), events: [gate("cover.gate"), gate("cover.garage")] }); assert.deepEqual((await S.readPoints(h.source)).basket, []);
});
test("a file that is loaded: its cameras are undone with the rest of it", async () => {
  const h = home({ [EVENTS]: { ...SCREENS(), events: [gate("cover.garage")] }, sg_namn: { "rum:g1": "Upstairs" } }), before = copy(h.data); const said = await h.load(JSON.stringify({ format: "sg-twin", version: 3, storage: { sg_namn: { "rum:g1": "Attic" }, [EVENTS]: { events: [gate("cover.garage", "camera.porch"), gate("cover.gate")] } } }));
  assert.doesNotMatch(said, /not in Undo changes/); assert.equal(h.data[EVENTS].events.length, 2); const [p] = await points(h); assert.deepEqual(p.parts.map((d) => d.keyName).sort(), [EVENTS, "sg_namn"]); await S.restorePoint(h.source, p); assert.deepEqual([h.data[EVENTS], h.data.sg_namn], [before[EVENTS], before.sg_namn]);
});
test("another screen that changes its own choices in the meantime does not stop it, and one that changes the cameras does not lose them", async () => {
  const h = home({ [EVENTS]: { ...SCREENS(), events: [gate("cover.garage")] } }); await choose(h, (d) => { d.events[0].camera = null; }); const [p] = await points(h), write = h.source.writeTo; let once = 0;
  const S2 = Object.create(h.source, { writeTo: { value: async (k, v, ver) => { if (k === EVENTS && !once++) { await h.source.writeTo(EVENTS, { ...copy(h.data[EVENTS]), standard: { tile: { bus: true } } }); } return write.call(h.source, k, v, ver); } } });
  await S.restorePoint(S2, p); assert.deepEqual(h.data[EVENTS].standard, { tile: { bus: true } }); assert.equal(h.data[EVENTS].events[0].camera, "camera.drive");
});
test("the list says what it is, with the name of the gate", async () => {
  const { show } = await at("fn/restore.js"), h = home({ [EVENTS]: { ...SCREENS(), events: [gate("cover.garage")] } }, { states: { "cover.garage": { attributes: { friendly_name: "The garage door" } } } }); await choose(h, (d) => { delete d.events; }); const said = [];
  await show(h.card, null, { PART_NAME: { [EVENTS]: "When something happens" }, openUpDialog: () => ({ onClose() {}, content(html, buttons) { said.push(html); return Promise.resolve(buttons.length ? "close" : undefined); } }) }); assert.match(said.at(-1), /When something happens: 1 removed \(The garage door\)/); assert.match(said.at(-1), /Put back The garage door/);
});
test("the choices of a screen are saved as before, and the name of the screen that chose a camera is on its point", async () => {
  const LIB = await at("functions.js"), h = home({ [EVENTS]: SCREENS() }), F = Object.create(LIB.Features.prototype); Object.assign(F, { card: h.card, data: {} }); await F.write((d) => { d.events = [gate("cover.garage")]; }); await F.write((d) => { d.displays.d1.nameLabel = "Stairs"; });
  assert.deepEqual((await points(h)).map((p) => [p.keyName, p.display]), [[EVENTS, "Phone"]]); assert.equal(h.data[EVENTS].displays.d1.nameLabel, "Stairs"); assert.equal(F.data.events.length, 1);
});
test("furniture has its name in the list and in the recycle bin, also when it is gone, and never its id", async () => {
  const { show } = await at("fn/restore.js"), KEY = "sg_foremal", chair = { type: "chair", nameLabel: "Test chair", x: 1, z: 1 }, h = home({ [KEY]: { fm_aaa1: chair } }), put = (f) => S.readAndWrite(h.source, KEY, f, undefined, { display: "Phone" }), said = []; h.card._itemsName = (id) => id.replace("fm_", "Fm ");
  await put((v) => { v.fm_aaa1 = { ...chair, x: 2 }; v.fm_bbb2 = { ...chair, nameLabel: "Second chair" }; v.fm_ccc3 = { type: "chair", x: 3, z: 3 }; }); await put((v) => { delete v.fm_bbb2; delete v.fm_ccc3; });
  await show(h.card, null, { PART_NAME: {}, openUpDialog: () => ({ onClose() {}, content(html, buttons) { said.push(html); return Promise.resolve(buttons.length ? "close" : undefined); } }) });
  assert.match(said.at(-1), /Test chair, Second chair/, "what was new then and is gone now"); assert.match(said.at(-1), /Put back Second chair/); assert.match(said.at(-1), /Put back Furniture/); assert.doesNotMatch(said.at(-1), /Fm ccc/); assert.doesNotMatch(said.at(-1).replace(/data-tv="[^"]*"/g, ""), /fm_[abc]+\d/i);
});
