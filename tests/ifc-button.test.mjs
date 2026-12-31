// "Save as IFC" in the drawing tool: the file that comes out is read back as the same home to the centimetre, and never tells a device, an address or a camera.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/", D = new URL(F + "../demo_homes/", import.meta.url);
const { filMethods } = await import(F + "drawer-file.js"), { planForm } = await import(F + "planbuild-format.js"), { translateData } = await import(F + "field-names.js"), { read } = await import(F + "plan-import-ifc.js"), { ceilingOf, floorOf } = await import(F + "storey-heights.js"), { planMode } = await import(F + "planbuild.js");
const homes = readdirSync(D).filter((n) => n.endsWith(".json")), near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.01, `${what}: ${a} and ${b}`);
/** Presses the button on a drawing; { text, name, said, wrong }. */
async function press(plan, stored = {}) {
  const out = {}, link = { click() { out.name = link.download; }, remove() {} }, was = [globalThis.document, URL.createObjectURL, URL.revokeObjectURL]; let blob;
  globalThis.document = { createElement: () => link }; URL.createObjectURL = (b) => { blob = b; return "blob:x"; }; URL.revokeObjectURL = () => {};
  const error = console.error; console.error = () => {}; try { await filMethods.exportIfc.call({ plan, k: { _fmStorage: stored }, dlg: { appendChild() {} }, notify: (t, bad) => { out.said = t; out.wrong = !!bad; } }); } finally { console.error = error; [globalThis.document, URL.createObjectURL] = was; }
  out.text = blob ? await blob.text() : ""; return out;
}
test("there are five example homes", () => assert.equal(homes.length, 5));
for (const n of homes) test("read back within a centimetre: " + n, async () => {
  const p = planForm(translateData(JSON.parse(readFileSync(new URL(n, D))))), r = await press(p); assert.equal(r.name, "home.ifc"); assert.equal(r.wrong, false);
  const { drawing: d } = await read(new File([r.text], "home.ifc")); assert.equal(d.walls.length, p.wallList.length); assert.equal(d.rooms.length, p.room.length); assert.equal(d.openings.length, p.openings.length); assert.equal(d.bodies.length, p.bodyList.length);
  p.bodyList.forEach((k, i) => { near(d.bodies[i].base, k.floor, "the floor of the building"); assert.equal(d.bodies[i].floors, k.storeys); });
  const flat = (x) => x.flat(3);
  for (const w of p.wallList) assert.ok(d.walls.some((q) => flat([w.a, w.b, w.t]).every((v, i) => Math.abs(v - flat([q.a, q.b, q.t])[i]) < 0.01)), "wall " + w.id);
  for (const q of p.room) { const back = d.rooms.find((x) => x.name === q.nameLabel && x.p.length === q.p.length && flat(q.p).every((v, i) => Math.abs(v - flat(x.p)[i]) < 0.01)); assert.ok(back, q.nameLabel); near(back.base, q.floor || 0, "the floor of " + q.nameLabel); }
  for (const o of p.openings) { const w = p.wallList.find((x) => x.id === o.wall), wall = d.walls.find((q) => flat([w.a, w.b]).every((v, i) => Math.abs(v - flat([q.a, q.b])[i]) < 0.01) && q.floor === w.storey); assert.ok(d.openings.some((q) => q.wall === wall.id && ["pos", "width", "height", "sill"].every((f) => Math.abs((q[f] || 0) - o[f]) < 0.01)), "opening " + o.id); }
  // the heights as they stand in the file: every wall is as high as its floor, every storey where it is
  const heights = [...r.text.matchAll(/=IFCBUILDINGSTOREY\([^;]*,([-\d.]+)\);/g)].map((m) => +m[1]), want = p.bodyList.flatMap((k) => Array.from({ length: k.storeys }, (_, s) => floorOf(k, s))); assert.equal(heights.length, want.length); want.forEach((z, i) => near(heights[i], z, "storey")); assert.ok(p.bodyList.every((k) => r.text.includes(`,${+ceilingOf(k, 0).toFixed(9)});`)), "the ceiling height");
});
test("furniture in the home stands where it stood, and what is hidden or a camera is not in the file", async () => {
  const p = planForm({ wallList: [{ id: "a", a: [0, 0], b: [6, 0], t: 0.2 }, { id: "b", a: [6, 0], b: [6, 4], t: 0.2 }], room: [{ id: "r", nameLabel: "Hall", p: [[0, 0], [6, 0], [6, 4], [0, 4]] }], openings: [] }), { dx, dz } = planMode(p), at = (x, z, more) => ({ x: x + dx, z: z + dz, y: 0, m: [50, 60, 90], aimDir: 0, ...more });
  const r = await press(p, { fm_1: at(1, 2, { type: "chair", nameLabel: "Private chair", ent: "light.private" }), fm_2: at(2, 2, { type: "table", hidden: true }), fm_3: at(3, 2, { type: "bulletCamera", ent: "camera.private" }), fm_4: at(3, 3, { type: "smartLock", ent: "lock.private" }) });
  assert.equal((r.text.match(/=IFCFURNITURE\(/g) || []).length, 1); assert.match(r.text, /'chair'/); assert.doesNotMatch(r.text, /private|camera|smartLock/i); assert.match(r.text, /=IFCCARTESIANPOINT\(\(1\.,-2\.,0\.\)\);/);
});
test("the name of the home and of a building can be an address, and no device or person is told", async () => {
  const p = planForm({ nameLabel: "Secret Road 12", address: "Secret Road 12", bodyList: [{ id: "k1", nameLabel: "Secret Road 12", type: "house" }, { id: "k2", nameLabel: "Secret garage", type: "garage" }, { id: "k3", nameLabel: "Secret shed", type: "shed" }, { id: "k4", nameLabel: "Secret other shed", type: "shed" }], wallList: [{ id: "secret_wall", a: [0, 0], b: [4, 0], t: 0.2 }], room: [{ id: "secret_room", nameLabel: "Kitchen", area_id: "secret_area", p: [[0, 0], [4, 0], [4, 3], [0, 3]] }], openings: [{ id: "secret_door", wall: "secret_wall", type: "door", pos: 1, ent: "binary_sensor.secret" }] });
  const { text } = await press(p); assert.doesNotMatch(text, /secret|binary_sensor/i); assert.match(text, /'Kitchen'/); assert.deepEqual([...text.matchAll(/=IFCBUILDING\('[^']+',\$,'([^']+)'/g)].map((m) => m[1]), ["house", "garage", "shed 1", "shed 2"]);
});
test("an empty drawing gives no file, and one that cannot be written says so", async () => {
  const none = await press({ wallList: [], room: [] }); assert.deepEqual([none.text, none.said], ["", "There are no walls or rooms to save yet."]);
  const bad = await press({ get wallList() { return [1]; }, room: [], get bodyList() { throw new Error("x"); } }); assert.equal(bad.text, ""); assert.equal(bad.wrong, true);
});
test("the button stands beside Save as file, with what is in the file and what is not", () => {
  const s = readFileSync(new URL(F + "drawer.js", import.meta.url), "utf8"); assert.match(s, /data-rt="export">Save as file<\/button><button type="button" class="rtk" data-rt="ifc" aria-describedby="rtifch">Save as IFC<\/button>/); assert.match(s, /id="rtifch">[^<]*never has the names of devices, the name of the home or an address/); assert.match(s, /a === "ifc"[^\n]*exportIfc\.call\(this\)/);
});
test("a round wall is read back with its turn, its ends and its door where it stood", async () => {
  const W = await import(F + "wall-arc.js").catch(() => null);   // round walls are built in Windowlit when this file is there; before that arc is only kept
  for (const arc of [90, -40, 180, 12.5]) {
    const p = planForm({ wallList: [{ id: "r", a: [1, 1], b: [7, 2], t: 0.24, arc }, { id: "s", a: [7, 2], b: [7, 6], t: 0.2 }], room: [], openings: [{ id: "o", wall: "r", type: "door", pos: 2.5, width: 0.9, height: 2.1 }, { id: "q", wall: "r", type: "windowPane", pos: 4.4, width: 1, height: 1.2, sill: 0.8 }] });
    const { text } = await press(p), { drawing } = await read(new File([text], "home.ifc")), back = planForm({ v: 2, ...drawing }), w = back.wallList[0]; assert.equal((text.match(/=IFCWALL\(/g) || []).length, 2);
    [...p.wallList[0].a, ...p.wallList[0].b, 0.24, arc].forEach((v, i) => near([...w.a, ...w.b, w.t, w.arc][i], v, "round wall")); assert.equal(back.wallList[1].arc, undefined);
    if (W) p.openings.forEach((o, i) => { near(back.openings[i].pos, o.pos, "along the wall"); near(back.openings[i].width, o.width, "width"); near(back.openings[i].sill, o.sill, "sill"); });
  }
});
