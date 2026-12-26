/* The one way in, for files from other programs: seen and agreed to before anything changes, and a file that cannot be read changes nothing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sh3d, zip, pdf, obj } from './plan-import-files.mjs';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); globalThis.DOMMatrix ??= class {}; globalThis.Path2D ??= class {}; globalThis.ImageData ??= class {};
globalThis.FileReader ??= class { readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend(); }); } };
let press = 'use', shown = []; const some = () => ({ textContent: '', checked: true, setAttribute() {}, focus() {}, style: {} });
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

test('a home from Sweet Home 3D is shown, and becomes the drawing on yes; on no nothing changes', async () => {
  press = 'no'; const n = tool(), was = JSON.stringify(n.plan); await open(n, sh3d(), 'home.sh3d'); assert.equal(shown.length, 1); assert.match(shown[0], /9 walls, 3 rooms/); assert.equal(JSON.stringify(n.plan), was); assert.equal(n.kept, undefined); assert.deepEqual(n.said.at(-1), ['Nothing was changed.', false]);
  press = 'use'; const y = await open(tool(), sh3d(), 'home.sh3d'); assert.equal(y.plan.wallList.length, 9); assert.equal(y.plan.openings.filter((o) => o.passage).length, 1); assert.equal(y.plan.building.type, 'apartment'); assert.ok(y.kept, 'it can be undone'); assert.match(y.said.at(-1)[0], /9 walls, 3 rooms and 4 doors and windows are in the drawing\. .*\(2\)\. Save to use it/);
});
test('a PDF becomes the picture that is drawn on, also under the plot; with several pages one is chosen', async () => {
  press = 'use'; const t = await open(tool(), pdf(['', '']), 'plan.pdf'); assert.equal(shown.length, 1); assert.match(shown[0], /Which page is the floor plan/); assert.deepEqual(t.pictures.map((f) => f.name), ['plan.png'], JSON.stringify(t.said));
  const one = tool(); one.krMode = 'plot'; await open(one, pdf(['']), 'plan.pdf'); assert.equal(shown.length, 0); assert.equal(one.pictures.length, 1); press = 'no'; const no = await open(tool(), pdf(['', '']), 'plan.pdf'); assert.equal(no.pictures.length, 0);
});
test('an .obj goes on as a .glb, with a word about its colours', async () => {
  const t = tool(), was = filMethods.importShell; let got; filMethods.importShell = async (x) => { got = x; }; try { await open(t, obj(), 'house.obj'); } finally { filMethods.importShell = was; }
  assert.equal(new TextDecoder().decode((await got.files[0].arrayBuffer()).slice(0, 4)), 'glTF'); assert.match(got.said, /no colours/);
});
test('a file that is broken, empty or locked says so, and the drawing is as it was', async () => {
  for (const [b, name, re] of [[sh3d().subarray(0, 300), 'a.sh3d', /damaged/], ['', 'a.sh3d', /empty/], [sh3d({}, { locked: true }), 'a.sh3d', /password/], [zip({ Home: 'x' }), 'a.sh3d', /older Sweet Home 3D/], ['', 'a.pdf', /empty/], ['%PDF-1.4 x', 'a.pdf', /damaged/], [pdf([''], { locked: true }), 'a.pdf', /password/], ['', 'a.obj', /empty/], ['v 1 2 3\nf 7 8 9', 'a.obj', /damaged/]]) {
    const t = tool(), was = JSON.stringify(t.plan); await open(t, b, name); const [text, bad] = t.said.at(-1); assert.ok(bad, name); assert.match(text, re); assert.match(text, new RegExp('^Could not use ' + name)); assert.equal(JSON.stringify(t.plan), was); assert.equal(shown.length, 0); assert.equal(t.pictures.length, 0);
  }
});
