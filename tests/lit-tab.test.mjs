// The lit tab of the 3D card's menu follows the tab a page was opened from, and "Control" always leads out of such a page.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const web = '../custom_components/windowlit/www/windowlit/fn/';
const {StatusRow} = await import(web + 'mode-bar.js');
const {Panel} = await import(web + 'panel.js');
const tick = () => new Promise((f) => setTimeout(f, 5));

function menu(mode) {
  const tabs = ['styr', 'koll', 'utforska', 'planera'].map((lage) => ({dataset: {lage}, on: '', tabIndex: -1, setAttribute(k, v) { if (k === 'aria-selected') this.on = v; }}));
  const k = {shadowRoot: {activeElement: null}, swaps: []};
  const row = (k._statusRow = new StatusRow(k)); row.lr = {querySelectorAll: () => tabs};
  k._mode = {modeKey: mode, swap: async (m) => { k.swaps.push(m); if (P.v && !P.v.before) P.v = null; k._mode.modeKey = m; row.mark(); return true; }};
  const P = (k._sheet = Object.create(Panel.prototype)); P.k = k; P.v = {id: mode, title: ''};
  // the drawing is not tried here, only what opens, closes and which way it goes back
  P.openUp = async (v) => { k._mode.modeKey = 'styr'; P.v = {...v}; P.markTab(); return true; };
  P.close = async () => { const v = P.v; if (P.refuse) return false; P.v = null; v?.close?.(); return true; };
  const button = {attrs: {}, setAttribute(a, b) { this.attrs[a] = b; }};
  return {k, P, row, button, lit: () => tabs.filter((b) => b.on === 'true').map((b) => b.dataset.lage).join(), reach: () => tabs.filter((b) => b.tabIndex === 0).length};
}

test('a page opened from Design keeps Design lit, and closing it goes back to Design', async () => {
  const m = menu('planera'); await m.P.openUpOver(m.button, {id: 'extension', title: ''});
  assert.equal(m.lit(), 'planera'); assert.equal(m.reach(), 1);
  await m.P.close(); await tick();
  assert.deepEqual(m.k.swaps, ['planera']); assert.equal(m.lit(), 'planera');
});

test('Control leads out of such a page and stays there', async () => {
  const m = menu('planera'); await m.P.openUpOver(m.button, {id: 'extension', title: ''});
  m.row.choose('styr'); await tick();
  assert.equal(m.P.v, null); assert.deepEqual(m.k.swaps, []); assert.equal(m.lit(), 'styr'); assert.equal(m.P.stay, false);
  m.k._mode.modeKey = 'utforska'; m.P.v = {id: 'utforska'}; await m.P.openUpOver(m.button, {id: 'layer', title: ''});   // the next page goes back as usual
  await m.P.close(); await tick(); assert.deepEqual(m.k.swaps, ['utforska']);
});

test('whoever keeps editing stays on the page, and it still goes back when it is closed later', async () => {
  const m = menu('planera'); await m.P.openUpOver(m.button, {id: 'extension', title: ''});
  m.P.refuse = true; m.row.choose('styr'); await tick(); assert.equal(m.P.v.id, 'extension'); assert.equal(m.lit(), 'planera'); assert.equal(m.P.stay, false);
  m.P.refuse = false; await m.P.close(); await tick(); assert.equal(m.lit(), 'planera');
});

test('a page opened from Control lights Control', async () => {
  const m = menu('styr'); m.P.v = null; await m.P.openUpOver(m.button, {id: 'layer', title: ''});
  assert.equal(m.lit(), 'styr'); await m.P.close(); await tick(); assert.deepEqual(m.k.swaps, []);
});

test('when the rights are taken away a page from Design is left, and the question about unsaved changes comes once', async () => {
  const m = menu('planera'); await m.P.openUpOver(m.button, {id: 'extension', title: ''});
  Object.assign(m.k, {_card: {dataset: {}}, isAdmin: () => false}); m.row.active = true; m.row.lr.querySelector = () => ({hidden: false});
  let asked = 0; m.row.choose = (x) => { asked++; assert.equal(x, 'styr'); };
  m.row.profile(); m.row.profile(); assert.equal(asked, 1);
  m.k.isAdmin = () => true; m.row.profile(); m.k.isAdmin = () => false; m.row.profile(); assert.equal(asked, 2);
});
