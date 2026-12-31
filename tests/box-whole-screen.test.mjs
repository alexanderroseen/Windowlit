/* A box with much in it takes the whole screen on a phone, and is as before on a larger one (twin.js, style.js). No browser: how it looks is not tried here. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', text = (f) => readFileSync(new URL(W + f, import.meta.url), 'utf8');
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
let phone = true; globalThis.matchMedia = (q) => ({ matches: phone && /600px/.test(q), addEventListener() {} });
class Part extends EventTarget { constructor() { super(); this.parts = {}; this.classes = new Set(); this.classList = { add: (c) => this.classes.add(c) }; this.log = []; } setAttribute() {} querySelector(q) { return (this.parts[q] ||= new Part()); } focus() { focused.push(this); } remove() { this.gone = true; } contains() { return false; } showPopover() { assert.ok(frame.list.includes(this), 'it has to be in the page first'); this.log.push(this.popover); } }
const focused = [], frame = Object.assign(new Part(), { list: [], append(e) { this.list.push(e); } });
globalThis.document = { createElement: () => new Part(), addEventListener() {} };
const { openUpDialog } = await import(W + 'twin.js'), root = new Part(); root.parts['.ram'] = frame; root.parts['.tvdialog'] = null; root.querySelector = (q) => root.parts[q] ?? null;
const card = { shadowRoot: root, _twinHelp: () => ({ esc: (t) => t }) };
test('on a phone a box with much in it lies over everything, and one with a question does not', () => {
  const a = openUpDialog(card, null, 'Drawing with measures', true).el; assert.deepEqual([[...a.classes], a.log], [['tvhel'], ['manual']]); assert.equal(focused.at(-1), a.parts.h2, 'read from its heading');
  const b = openUpDialog(card, null, 'Undo changes').el; assert.deepEqual([[...b.classes], b.log], [[], []]); assert.equal(a.gone, true);
});
test('on a larger screen, and in a browser that has no such layer, it is as before', () => {
  phone = false; const a = openUpDialog(card, null, 'x', true).el; assert.equal(a.classes.size, 0); phone = true;
  const show = Part.prototype.showPopover; delete Part.prototype.showPopover; try { assert.equal(openUpDialog(card, null, 'x', true).el.classes.size, 0); } finally { Part.prototype.showPopover = show; }
});
test('the drawing, the binder and the rooms of the devices are such boxes', () => {
  assert.match(text('fn/plan-sheet-view.js'), /say\("Drawing with measures"\), true\)/); assert.match(text('fn/home-binder-view.js'), /openUpDialog\(card, button, title, true\)/); assert.match(text('fn/device-rooms.js'), /"Rooms for the devices", true\)/);
  const css = text('fn/style.js'); assert.match(css, /\.tvdialog\.tvhel\{position:fixed;inset:0;display:flex;flex-direction:column;transform:none;width:100%;height:100%/); assert.match(css, /tvhel\{[^}]*safe-area-inset-top/);
});
