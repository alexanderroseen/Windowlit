import test from 'node:test';
import assert from 'node:assert/strict';

// Settings and search are fetched when somebody asks for them. The page must look and answer as if they had been there all along.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const element = (tag) => ({ tag, dataset: {}, style: {}, attrs: {}, on: {}, hidden: false, textContent: '', setAttribute(a, v) { this.attrs[a] = v; }, addEventListener(e, f) { this.on[e] = f; } });
globalThis.document ??= { createElement: element };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { SettingsButton } = await import(W + 'settings-button.js');
const { SearchPanel } = await import(W + 'search.js');
const { FIND_CSS } = await import(W + 'find.js');

function card() {
  const parts = [], gear = element('button'), glass = element('button'), receipts = [], opened = [];
  const k = { isConnected: true, _hass: null, _fn: { admin: true, display: { id: 's1' }, active: () => true }, _control: { receipt: (text, o) => receipts.push([text, !!(o && o.error)]) },
    shadowRoot: { querySelector: (s) => (s === '.fnk' ? gear : s === '.sgk' ? glass : null), appendChild: (e) => parts.push(e), addEventListener() {} } };
  k._sheet = { v: null, openUpOver: async (b, v) => { opened.push(v.id); k._sheet.v = v; return true; }, openUp: async (v) => { opened.push(v.id); k._sheet.v = v; return true; }, close: async () => { k._sheet.v = null; return true; } };
  return { k, parts, gear, glass, receipts, opened };
}

test('before the first press Settings is closed, holds nothing and is not fetched', async () => {
  const c = card(); let fetched = 0;
  const s = new SettingsButton(c.k, {}, () => { fetched++; return import(W + 'settings.js'); });
  s.mount(c.k.shadowRoot); s.changed(true); s.status('x'); s.qualityDone('High');
  assert.deepEqual([s.open, s.lan, await s.close(true), fetched], [false, [], true, 0]);
  assert.equal(c.parts[0].textContent, '', 'the style has its place from the start');
});
test('two quick presses fetch Settings once and open it once', async () => {
  const c = card(); let fetched = 0;
  const s = new SettingsButton(c.k, {}, () => { fetched++; return import(W + 'settings.js'); });
  s.mount(c.k.shadowRoot);
  await Promise.all([s.openUp(), s.openUp()]);
  assert.deepEqual([fetched, c.opened, s.open], [1, ['settings'], true]);
  assert.match(c.parts[0].textContent, /\.sgin legend/);
  await s.close(); assert.equal(s.open, false);
  await s.openUp(); assert.deepEqual([fetched, c.opened.length], [1, 2]);
});
test('Settings that cannot be fetched says so, and the next press tries again', async () => {
  const c = card(); let fetched = 0; const log = console.error; console.error = () => {};
  const s = new SettingsButton(c.k, {}, () => (fetched++ ? import(W + 'settings.js') : Promise.reject(new Error('offline'))));
  s.mount(c.k.shadowRoot);
  try { await s.openUp(); } finally { console.error = log; }
  assert.equal(c.receipts.length, 1); assert.equal(c.receipts[0][1], true); assert.equal(s.open, false);
  await s.openUp(); assert.equal(s.open, true);
});
test('a profile that hides Settings while it loads keeps it closed', async () => {
  const c = card(), s = new SettingsButton(c.k, {}, () => import(W + 'settings.js'));
  s.mount(c.k.shadowRoot);
  const press = s.openUp(); c.gear.hidden = true; await press;
  assert.deepEqual(c.opened, []);
});
test('search opens once for two quick presses, with the rules in the same order as before', async () => {
  const c = card(), s = new SearchPanel(c.k);
  s.mount(c.k.shadowRoot);
  await Promise.all([s.openUp(), s.openUp()]);
  assert.deepEqual(c.opened, ['search']);
  assert.ok(c.parts[0].textContent.startsWith(FIND_CSS) && c.parts[0].textContent.includes('.sgsok-plats h3'));
});
