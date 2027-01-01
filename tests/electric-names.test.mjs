import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The list of sockets in a home where nobody has opened the catalogue since the page was loaded: a row had its number and no name (seen on a phone 2026-12-31).
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.sgD = '.';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), { open } = await import(F + 'plan-sheet-view.js'), { TYPES } = await import(F + 'kit.js');
const box = [0, 0, 5, 4], data = { room: [{ id: 'kitchen', nameLabel: 'Kitchen', y: 0, storey: 0, ceilHeight: 2.4, box, poly: [[0, 0], [5, 0], [5, 4], [0, 4]] }], wall: [], opening: [] };
const card = () => ({ _data: data, _fmStorage: { fm_a: { type: 'networkSocket', x: 1, z: 1, y: 0.2, aimDir: 0, m: [8.6, 1.1, 8.6], f: ['#fff', '#fff'] } } });

function dialog() {
  const parts = {}, part = (q) => (parts[q] ??= { hidden: false, dataset: {}, innerHTML: '', textContent: '', focus() {} }); let change;
  const el = { querySelector: part, querySelectorAll: () => [], addEventListener: (n, f) => { if (n === 'change') change = f; } };
  return { part, dlg: { el, content: () => new Promise(() => {}), onClose() {} }, view: (value) => change({ target: Object.assign(part('[data-ps=view]'), { dataset: { ps: 'view' }, value }) }) };
}
const was = globalThis.fetch, urls = [URL.createObjectURL, URL.revokeObjectURL]; URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
test.after(() => { globalThis.fetch = was; [URL.createObjectURL, URL.revokeObjectURL] = urls; });

test('the names are fetched before the list is shown, and somebody who went back meanwhile stays there', async () => {
  assert.ok(!TYPES.networkSocket?.nameLabel, 'the catalogue has not been read'); let go; const gate = new Promise((r) => { go = r; });
  globalThis.fetch = async (u) => { await gate; return { ok: true, json: async () => JSON.parse(readFileSync(new URL(u), 'utf8')) }; };
  const a = dialog(), b = dialog(); open(card(), null, () => a.dlg); open(card(), null, () => b.dlg); await new Promise((r) => setTimeout(r));
  const [p, q] = [a.view('electric'), b.view('electric')]; b.part('[data-ps=view]').value = 'drawing'; go(); await Promise.all([p, q]);
  assert.match(a.part('.pstabell').innerHTML, new RegExp(TYPES.networkSocket.nameLabel)); assert.equal(b.part('.pstabell').innerHTML, '');
});
