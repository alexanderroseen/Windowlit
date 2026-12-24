import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Reading a plant list into a home: what is saved, what stays, and what the map takes from the home's own file.
let PlantMap;
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class {}; globalThis.customElements = { get() {}, define(n, t) { if (n === 'windowlit-plant-map') PlantMap = t; } };
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (f) => JSON.parse(await readFile(new URL(f, www), 'utf8'));
const D = await import(new URL('plants/plantdata.js', www)), { readPlantCsv, csvText } = await import(new URL('fn/plant-csv.js', www));
await import(new URL('plants/windowlit-plant-map.js', www));
const BUNDLED = '/windowlit_static/windowlit/plants/plants.json', demo = await json('plants/plants.json');
const OWN = { mow_fixed: [[3, 3]], plants: [{ id: 'V001', category: 'Fruit trees', type: 'Plum', nameLabel: 'From the file', guess: [1, 1] }] };
globalThis.fetch = async (u) => ({ ok: true, json: async () => structuredClone(String(u).includes('windowlit_data') ? OWN : demo) });
const home = (saved = {}, file = false, more = {}) => ({ saved, states: {}, user: { is_admin: true }, callWS: async (m) => {
  if (m.type === 'windowlit/data_info') return { url: '/windowlit_data/', files: file ? { 'plants.json': 1 } : {} };
  if (m.type === 'frontend/get_system_data') return { value: structuredClone(saved[m.key] ?? null) };
  if (m.type === 'frontend/set_system_data') { saved[m.key] = structuredClone(m.value); return null; }
  throw Object.assign(new Error(), { code: 'unknown_command' });
}, ...more });

test('the example garden, exported and read into an empty home, is the same list', async () => {
  const h = home(), list = D.itemList(null, demo), moved = { V001: [-3.25, 4], V002: null };
  await D.saveList(h, readPlantCsv(D.csv(list, moved)), demo);
  const r = await D.ladda(h, BUNDLED); assert.equal(r.source, 'ha'); assert.equal(r.plants.length, 16);
  const at = (id, pos, v) => (id in pos ? pos[id] : v.guess ?? null);
  r.plants.forEach((v, i) => { const { changed, guess: a, ...x } = v, { guess: b, ...y } = list[i]; assert.deepEqual(x, y); assert.deepEqual(at(v.id, r.pos, v), at(v.id, moved, list[i])); });
});
test('the bundled example garden is never saved as the plants of a home', async () => {
  const h = home(), id = await D.sparaVaxt(h, { type: 'Plum', nameLabel: 'Mine' }, demo);
  assert.equal(id, 'V001'); assert.deepEqual(Object.values(h.saved.sg_vaxter.plants).map((v) => v.nameLabel), ['Mine']);
  const own = home({}, true); await D.sparaVaxt(own, { type: 'Pear', nameLabel: 'New' }, OWN); assert.deepEqual(Object.values(own.saved.sg_vaxter.plants).map((v) => v.nameLabel), ['From the file', 'New']);
});
test('a list replaces plants with the same ID, keeps the others, and can be undone', async () => {
  const start = { sg_vaxter: { version: 1, plants: { V001: { type: 'Plum', nameLabel: 'Old', guess: [1, 1] }, V002: { type: 'Pear', nameLabel: 'Stays' }, V003: { type: 'Apple', nameLabel: 'Gone', removed: 'x' } } }, sg_vaxt_pos: { V001: [2, 2], V002: [5, 5] } };
  const h = home(structuredClone(start)), taken = await D.takenIds(h, null), r = readPlantCsv('ID;Type;Name;X (m);Y (m)\nV001;Plum;Changed;7,5;8\n;Rowan;New;;', taken);
  assert.deepEqual(r.replaces, ['V001']); const before = await D.saveList(h, r, null), now = h.saved;
  assert.deepEqual(Object.entries(now.sg_vaxter.plants).map(([id, v]) => [id, v.nameLabel, !!v.removed]), [['V001', 'Changed', false], ['V002', 'Stays', false], ['V003', 'Gone', true], ['V004', 'New', false]]);
  assert.deepEqual(now.sg_vaxt_pos, { V001: [7.5, 8], V002: [5, 5] });
  await D.undoList(h, before); assert.deepEqual(h.saved, start);
});
test('the map takes the edges of the mower from the home\'s file and understands Swedish words', async () => {
  const v = new PlantMap(); v._fil = OWN; assert.deepEqual(v._fast([3.2, 3.1]), [3, 3]); assert.equal(v._fast([9, 9]), null); v._fil = null; assert.equal(v._fast([3, 3]), null);
  const shown = (state) => { const box = { }; const m = new PlantMap(); m.shadowRoot = { querySelector: () => box }; m._data = []; m._hass = { states: { 'sensor.garden_weather_state': { state } } }; m._vader(); return box.innerHTML; };
  assert.match(shown('Frostrisk'), /Frost risk/); assert.match(shown('Vintervila'), /The garden is resting/); assert.match(shown('Torrt'), /Water thoroughly/); assert.match(shown('Mycket regn'), /Heavy rain/);
});
test('a file is shown before it is saved, and text from it is never read as HTML', async () => {
  const nodes = {}, node = (id) => (nodes[id] ||= { id, hidden: true, focus() { nodes.focused = id; }, set innerHTML(t) { this.html = t; this.parts = {}; }, querySelector(q) { if (q === '[data-j]' && !this.html.includes('data-j')) return null; return (this.parts[q] ||= { at: {}, getAttribute(k) { return this.at[k]; }, setAttribute(k, x) { this.at[k] = x; }, removeAttribute(k) { delete this.at[k]; } }); } });
  const h = home(), v = new PlantMap(); v.shadowRoot = { getElementById: node }; v._hass = h; v._D = D; v._fil = demo; let loaded = 0, undo; const status = [];
  v._ladda = async () => { loaded++; }; v._kvitto = (text, back) => { status.push(text); undo = back; }; v._status = (t) => status.push(t);
  const file = (text) => ({ name: '<b>list</b>.csv', arrayBuffer: async () => new TextEncoder().encode(text) });
  await v._readList(file('ID;Type;Name\n;Plum;A\nx<i>;Plum;B'));
  assert.equal(nodes.lasut.hidden, false); assert.equal(nodes.focused, 'lasut'); assert.match(nodes.lasut.html, /1 plant can be saved/); assert.match(nodes.lasut.html, /Row 3: the ID x&lt;i&gt; must be/); assert.doesNotMatch(nodes.lasut.html, /<i>|<b>list/); assert.deepEqual(h.saved, {});
  await nodes.lasut.parts['[data-j]'].onclick(); assert.equal(h.saved.sg_vaxter.plants.V001.nameLabel, 'A'); assert.equal(loaded, 1); assert.deepEqual(status, ['1 plant is saved.']); assert.equal(nodes.focused, 'las');
  await undo(); assert.deepEqual(h.saved.sg_vaxter.plants, {});
  await v._readList(file('nothing')); assert.match(nodes.lasut.html, /must have the headings/); assert.doesNotMatch(nodes.lasut.html, /data-j/);
  v._hass = { ...h, user: { is_admin: false } }; await v._readList(file('Name\nA')); assert.match(status.at(-1), /Only an administrator/);
});
