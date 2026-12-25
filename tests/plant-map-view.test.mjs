import test from 'node:test';
import assert from 'node:assert/strict';

// The plant map as somebody meets it: the whole plot, no markers on top of each other, and nothing that the home does not have.
let PlantMap;
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class { getAttribute(k) { return this.at?.[k] ?? null; } setAttribute(k, v) { (this.at ??= {})[k] = v; } }; globalThis.customElements = { get() {}, define(n, t) { if (n === 'windowlit-plant-map') PlantMap = t; } };
globalThis.localStorage = { getItem: () => null, setItem() {} };
await import('../custom_components/windowlit/www/windowlit/plants/windowlit-plant-map.js');
const D = await import('../custom_components/windowlit/www/windowlit/plants/plantdata.js');
const E = { x0: 0, y0: 0, x1: 40, y1: 30 };
const view = (places, more = {}) => Object.assign(new PlantMap(), { _data: Object.keys(places).map((id) => ({ id, nameLabel: id, category: 'Berry bushes' })), _pos: places, _dolda: new Set(), _E: E, _w: 400, _zoom: 1, ...more });
const ids = (v) => v._groups().map((g) => g.l.map((x) => x.id).join('+')).sort();

test('plants that would cover each other share a marker, with every plant in exactly one', () => {
  const v = view({ A: [5, 5], B: [6, 5], C: [30, 20], D: null }); assert.deepEqual(ids(v), ['A+B', 'C'], '10 px a metre'); const g = v._groups().find((x) => x.l.length === 2); assert.deepEqual(g.p, [5.5, 5]);
  assert.deepEqual(ids(Object.assign(v, { _w: 1600 })), ['A', 'B', 'C'], 'zoomed in');
});
test('the selected plant and the last zoom step always show the plant itself', () => {
  const v = view({ A: [5, 5], B: [5.1, 5], C: [5.2, 5] }); v._vald = 'B'; assert.deepEqual(ids(v), ['A+C', 'B']); v._vald = null; v._zoom = 6; assert.deepEqual(ids(v), ['A', 'B', 'C']);
  v._zoom = 1; v._dolda.add('Berry bushes'); assert.deepEqual(ids(v), [], 'hidden');
});
test('the map reaches plants just outside the line, but not one that is far away by mistake', () => {
  const v = view({ A: [-4, 10], B: [200, 10] }); assert.deepEqual(v._withPlants(E), { x0: -6.2, y0: 0, x1: 40, y1: 30 }); assert.equal(view({})._withPlants(E), E);
});
test('the rings of the mower: only what the home has, without the ones that are gone', () => {
  const v = view({}); assert.equal(v._mowerSpots(), null); v._fil = { mow_fixed: [[1, 2], [3, 4]] }; assert.equal(decodeURIComponent(v._mowerSpots()).match(/<circle/g).length, 2);
  v._bortMitt = new Set(['1,2']); assert.doesNotMatch(decodeURIComponent(v._mowerSpots()), /cx='1'/);
});
test('weather: a value that is not measured is left out, and without any there is only care', () => {
  const shown = (states) => { const box = {}, v = Object.assign(view({}), { shadowRoot: { querySelector: () => box }, _hass: { states } }); v._vader(); return box.innerHTML; };
  const none = shown({}); assert.doesNotMatch(none, /–|Rain, last|sensors in your/); assert.match(none, />Care</);
  const one = shown({ 'sensor.rain_last_7_days': { state: '12' }, 'sensor.rain_last_30_days': { state: 'unavailable' } }); assert.match(one, /12 mm/); assert.doesNotMatch(one, /Last 30 days/); assert.match(one, /sensors in your/); assert.match(one, />Weather and care</);
});
test('the sun is not reckoned before the place of the home is known', () => { const v = view({ A: [1, 1] }, { _hk: {}, _G: null, _solCache: {}, _S: { soltimmar() { throw new Error('asked'); } } }); assert.equal(v._sol({ id: 'A' }), null); });

const list = { plants: [{ id: 'V001', category: 'Berry bushes', type: 'Currant', nameLabel: 'By the shed', guess: [1, 2] }] };
const loaded = async (files, demo = false) => {
  globalThis.fetch = async () => ({ ok: true, json: async () => list });
  const v = Object.assign(new PlantMap(), { _D: D, _hass: { demo, user: { is_admin: true }, callWS: async (m) => (m.type === 'windowlit/data_info' ? { url: '/windowlit_data/', files } : { exists: false, value: null }) }, _status() {}, _reach() {}, _showLayers() {}, _ritaSnart() {}, _startaFolj() {}, _laddaAnalys() {} });
  await v._ladda(); return v;
};
test('the example garden is never shown as the plants of a home', async () => {
  const v = await loaded({}); assert.deepEqual(v._data, []); assert.equal(v._fil, null, 'nor its weather sensors'); assert.match(v._readText(), /No plants yet/);
  assert.equal((await loaded({}, true))._data.length, 1, 'the demo');
});
test('plants.json in the data area is shown', async () => { assert.equal((await loaded({ 'plants.json': 1 }))._data.length, 1); });

test('in the 3D menu: the element of the dashboard card, today also in Time travel, and gone when the menu is left', async () => {
  const { PlantMapView } = await import('../custom_components/windowlit/www/windowlit/fn/plant-map-view.js'); let removed = 0; const given = [];
  globalThis.document = { createElement: (t) => ({ tag: t, style: { setProperty(n, v) { this[n] = v; } }, setConfig() {}, remove() { removed++; }, set hass(h) { given.push(h); } }) };
  const now = { a: 1 }, k = { _hass: { timeTravel: 1 }, _hassLive: now }, v = new PlantMapView(k), goal = { kids: [], append(e) { this.kids.push(e); } };
  v.mount(goal); assert.equal(goal.kids[0].tag, 'windowlit-plant-map'); assert.deepEqual(given, [now]); v.update(); assert.equal(given.length, 1, 'nothing new'); k._hassLive = { a: 2 }; v.update(); assert.equal(given.length, 2);
  assert.equal(goal.kids[0].style['--primary-text-color'], 'var(--sg-text)'); v.mount(goal); assert.equal(goal.kids[1], goal.kids[0], 'the menu drawn anew keeps what was found'); v.stop(); assert.equal(removed, 1); assert.equal(v.timer, null); k._hassLive = {}; v.update(); assert.equal(given.length, 2);
});
