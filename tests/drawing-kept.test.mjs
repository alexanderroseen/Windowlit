// While the drawing tool is open, or opens, a change of the furniture does not rebuild the house: the tool would be closed and the drawing lost.
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
const W = '../custom_components/windowlit/www/windowlit/fn/', furnish = (await import(W + 'furnish-module.js')).default, drawer = (await import(W + 'drawer.js')).default;
const until = async (ready) => { for (let i = 0; i < 1000 && !ready(); i++) await later(); };   // what has to happen, however busy the computer is
const later = () => new Promise((r) => setTimeout(r, 5)), SOFA = { fm_old00001: { type: 'sofa', nameLabel: 'Sofa', x: 1, z: 1, y: 0, aimDir: 0, m: [200, 90, 80], f: ['#888888', '#777777'] } };

function screen({ example = false } = {}) {
  const k = { _fmStorage: {}, _data: { exampleHouse: example }, isAdmin: () => true }, f = Object.assign(Object.create(furnish), { k, built: [], clearUndo() {}, notify() {}, async rebuild(text) { this.built.push(text); } }), d = Object.create(drawer);
  k._fmActive = f; Object.assign(d, { k }); return { k, f, d };
}

test('a change on another screen rebuilds the house at once when nobody draws', () => {
  const { f } = screen(); f.changedOutside(SOFA); assert.equal(f.built.length, 1);
});

test('it waits while the tool opens and is open, and comes when the tool is closed', async () => {
  const { k, f, d } = screen(); let go; d.openTool = async function () { await new Promise((r) => { go = r; }); this.dlg = { open: true }; };
  const opening = d.openUp('draw'); f.changedOutside(SOFA); assert.deepEqual(f.built, [], 'while it opens');
  go(); await opening; f.changedOutside(SOFA); await later(); assert.deepEqual(f.built, [], 'while it is open');
  d.dlg.open = false; d.toolClosed(); await until(() => f.built.length); assert.deepEqual(f.built, ['The objects have been updated from another screen.']); assert.equal(k._drawingNow, false);
  d.toolClosed(); await later(); assert.equal(f.built.length, 1, 'once');
});

test('a saved drawing rebuilds the house itself, the example home says nothing of another screen, and a tool that could not open holds nothing back', async () => {
  const a = screen(); a.k._drawingNow = true; a.f.changedOutside(SOFA); a.d.toolClosed(); a.f.stop_ = true; await later(); assert.deepEqual(a.f.built, []);
  const b = screen({ example: true }); b.k._drawingNow = true; b.f.changedOutside(SOFA); b.d.toolClosed(); await until(() => b.f.built.length); assert.deepEqual(b.f.built, ['']);
  const c = screen(); c.d.openTool = async () => { throw new Error('no contact'); }; await assert.rejects(c.d.openUp('draw')); c.f.changedOutside(SOFA); assert.equal(c.f.built.length, 1);
});
