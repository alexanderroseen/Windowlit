// The drawing with measures and the table of paint on paper have the names of the rooms in the language of the screen. On the screen the names follow the language by themselves, in a picture nobody does it for them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.sgD = '.'; globalThis.location ??= new URL('http://ha.example/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), at = (f) => import(W + 'fn/' + f), L = await at('lang.js'), B = await at('planbuild.js'), { open } = await at('plan-sheet-view.js');
const data = await B.buildHouse(await B.readPlan(JSON.parse(readFileSync(new URL('demo_homes/villa-1-storey.json', W), 'utf8'))));

/** Opens the box, chooses what to look at, saves it, and gives what was saved. */
async function saved(h, view) {
  const parts = {}, part = (q) => (parts[q] ??= { hidden: false, dataset: {}, innerHTML: '', textContent: '', focus() {} }), blobs = [], was = [globalThis.document, URL.createObjectURL, URL.revokeObjectURL]; let change, reply;
  const el = { querySelector: part, querySelectorAll: () => [], addEventListener: (n, f) => { change = f; } }, dlg = { el, onClose() {}, content: () => new Promise((ok) => { reply = ok; }) };
  URL.createObjectURL = (b) => { blobs.push(b); return 'blob:x'; }; URL.revokeObjectURL = () => {}; globalThis.document = { querySelector: () => null, createElement: () => ({ click() {}, remove() {} }), body: { append() {} } };
  const rest = () => new Promise((r) => setTimeout(r));
  try { open({ _data: data, _hass: h }, null, () => dlg); await rest(); await change({ target: Object.assign(part('[data-ps=view]'), { dataset: { ps: 'view' }, value: view }) }); reply('save'); await rest(); return await blobs.at(-1).text(); }
  finally { [globalThis.document, URL.createObjectURL, URL.revokeObjectURL] = was; }
}
test('English on the screen, English on paper; Swedish on the screen, Swedish on paper; a name of one\'s own is left alone', async () => {
  const en = { language: 'en', states: {} }; for (const v of ['drawing', 'table']) assert.match(await saved(en, v), />Kitchen</, v);
  const old = globalThis.fetch, sv = { 'Kitchen': 'Kök', 'Bathroom': 'Badrum' }, h = { language: 'sv', states: {}, connection: {}, callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : { language: 'auto' }) }; globalThis.fetch = async () => ({ ok: true, json: async () => sv });
  data.room.find((r) => r.nameLabel === 'Bathroom').nameLabel = 'Den of Ada';
  try { await L.options(h); await L.loadLanguage(h); assert.equal(L.t(h, 'Kitchen'), 'Kök'); for (const v of ['drawing', 'table']) { const s = await saved(h, v); assert.match(s, />Kök</, v); assert.doesNotMatch(s, />Kitchen</, v); assert.match(s, /Den of Ada/, v); } } finally { globalThis.fetch = old; }
});
