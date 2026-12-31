import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { house } from "./plan-ifc-house.mjs";

// Same headless drawer and confirmation dialog as plan-import-way.test.mjs.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {}; globalThis.ImageData ??= class {};
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
let press = "use", shown = []; const some = () => ({ textContent: '', checked: true, setAttribute() {}, focus() {}, style: {} });
/** Just enough of a dialog: when it is shown, the button in press is pushed. */
function dialog() {
  const on = {}, d = { isConnected: true, open: false, style: {}, setAttribute() {}, querySelector: some, addEventListener: (t, f) => (on[t] ||= []).push(f), removeEventListener() {}, dispatchEvent: (e) => { for (const f of on[e.type] || []) f(e); }, remove() { d.isConnected = false; }, close() { d.open = false; },
    showModal() { d.open = true; shown.push(d.innerHTML); setTimeout(() => { for (const f of on.click || []) f({ target: { closest: () => ({ dataset: { pp: press } }) }, stopPropagation() {} }); }, 0); } }; return d;
}
globalThis.document = { createElement: (t) => (t === 'dialog' ? dialog() : { getContext: () => new Proxy({}, { get: (o, k) => () => (k === 'getTransform' ? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 } : undefined), set: () => true }), toBlob: (ok) => ok(new Blob(['x'], { type: 'image/png' })), style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {}, baseURI: 'http://localhost/' };
const F = '../custom_components/windowlit/www/windowlit/fn/', json = async (p) => JSON.parse(await readFile(new URL(F + p, import.meta.url), 'utf8')); await (await import(F + 'kit.js')).types(json);
const { filMethods } = await import(F + 'drawer-file.js'), { normPlan } = await import(F + 'planbuild.js');
function tool() {
  const said = [], pictures = [], root = { getRootNode: () => ({ activeElement: null }), querySelector: () => null, appendChild() {} };
  return { said, pictures, dlg: root, k: { _hass: { areas: {}, states: {} } }, plan: normPlan({ building: { type: 'apartment' }, wallList: [], room: [] }), before() { this.kept = structuredClone(this.plan); }, notify(t, bad) { said.push([t, !!bad]); }, after(t) { said.push([t, false]); }, adapt() {}, wantIt() {}, drawingPart: (p) => ({ ...p }), lampsFrom() {}, furnitureFrom(l) { this.newFurniture = l && l.length ? { list: l } : null; },
    async ulLoadUp({ files }) { pictures.push(files[0]); } };
}
const open = async (t, b, name) => { shown = []; await filMethods.openAny.call(t, { files: [new File([b], name)] }); return t; };

const { kindOf } = await import(F + "file-kind.js");
const { readHome } = await import(F + "plan-import.js");

test("IFC follows the file contents, asks first, and supports undo", async () => {
  const data = house(), file = new File([data], "home.IFC");
  assert.equal(await kindOf(file, true), "ifc");
  assert.equal((await readHome(file)).count.walls, 10);
  press = "no";
  const no = await open(tool(), data, "home.ifc");
  assert.match(shown[0], /Walls: 10, rooms: 2, doors and windows: 4\./);
  assert.equal(no.plan.wallList.length, 0);
  assert.equal(no.kept, undefined);
  press = "use";
  const yes = await open(tool(), data, "renamed.txt");
  assert.equal(yes.plan.wallList.length, 10);
  assert.equal(yes.plan.openings.length, 4);
  assert.equal(yes.plan.room.length, 2);
  assert.equal(yes.kept.wallList.length, 0);
});

test("IFC errors leave the drawing untouched", async () => {
  for (const [bytes, name, reason] of [["PK", "a.ifczip", /Unzip/], ["<xml>", "a.ifcxml", /IFC STEP/], [house().slice(0,-5), "a.ifc", /incomplete/]]) {
    const t = await open(tool(), bytes, name);
    assert.equal(t.kept, undefined);
    assert.match(t.said.at(-1)[0],reason);
  }
});
