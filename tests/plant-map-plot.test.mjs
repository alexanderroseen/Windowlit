import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The plant map draws the plot of the home itself, never the fictional one, and no line when the home has no boundary.
let PlantMap;
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class { getAttribute(k) { return this.at?.[k] ?? null; } setAttribute(k, v) { (this.at ??= {})[k] = v; } }; globalThis.customElements = { get() {}, define(n, t) { if (n === 'windowlit-plant-map') PlantMap = t; } };
const base = '../custom_components/windowlit/www/windowlit/';
await import(base + 'plants/windowlit-plant-map.js');
const { buildHouseEverything } = await import(base + 'fn/planbuild.js');
const { plot, mark, lines, tree, height, ...villa } = JSON.parse(readFileSync(new URL(base + 'demo_homes/villa-1-storey.json', import.meta.url), 'utf8'));   // the house without its garden
const RING = [[25, 9], [19, 13], [-10, 13], [-15, -22]], room = [{ id: 'a', box: [0, 0, 8, 6] }];
const points = (uri) => [...decodeURIComponent(uri).matchAll(/points='([^']+)'/g)].map((m) => m[1].split(' ').map((q) => q.split(',').map(Number)));
let files = {}, asked = [];
globalThis.fetch = async (u) => { asked.push(String(u)); const f = Object.entries(files).find(([n]) => String(u).includes(n)); return f ? { ok: true, json: async () => f[1] } : { ok: false, status: 404 }; };
// a home with a plan drawn in the card, a house file in the data area, both or neither
const hassFor = ({ plan = null, house = null, more = {} }) => {
  files = house ? { 'house.json': house } : {}; asked = [];
  return { states: {}, user: {}, config: {}, connection: {}, callWS: async (m) => m.type.endsWith('/data_info') ? { url: '/windowlit_data/k/', files: house ? { 'house.json': 1 } : {} } : m.type.endsWith('/options') ? {} : { exists: m.key === 'sg_planritning' && !!plan, value: m.key === 'sg_planritning' ? plan : null }, ...more };
};
async function shown(hass, config = {}) {
  const v = new PlantMap(); v._waiting = v._bygg = v._ladda = v._spraka = () => {};
  v.setConfig(config); v.hass = hass; const first = v._tomtU; await v._findHome(); for (let i = 0; i < 200 && v._seeking; i++) await new Promise((r) => setTimeout(r, 10));
  return { v, first };
}

test('a home with a finished house file gets its own boundary', async () => {
  const { v, first } = await shown(hassFor({ house: { room, plotBoundary: RING, mark: { plot: [-20, -24, 32, 12] }, surroundings: { geo: { lat: 59, lon: 18, north: [0.6, 0.8] } } } }));
  assert.equal(first, null, 'no line before the home is known'); assert.deepEqual(points(v._tomtU), [RING]);
  assert.deepEqual(v._E, { x0: -18, y0: -25, x1: 28, y1: 16 }); assert.equal(points(v._plan).length, 2, 'the plot and the room');
});

test('a file with the older field names is read too', async () => {
  const { v } = await shown(hassFor({ house: { rum: [{ id: 'a', box: [0, 0, 8, 6] }], tomtgrans: RING, mark: { tomt: [-20, -24, 32, 12] } } }));
  assert.deepEqual(points(v._tomtU), [RING]);
});

test('the place in the world agrees with the 3D model', async () => {
  const { v } = await shown(hassFor({ house: { room, plotBoundary: RING, surroundings: { geo: { lat: 59, lon: 18, north: [0.6, 0.8] } } } }));
  const { franLatLon } = await import(base + 'plants/plantdata.js'), { toXZ } = await import(base + 'fn/planbuild-neighbors.js');
  const a = franLatLon(v._G, 59.0001, 18.0002), b = toXZ(59.0001, 18.0002, { lat: 59, lon: 18, north: [0.6, 0.8] });
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05, JSON.stringify([a, b]));
});

test('a drawn home gets the boundary from its plan, in the place it has in 3D, also when a house file is there', async () => {
  const plan = { ...villa, plot: { p: [[-5, -5], [23, -5], [23, 14], [-5, 16]] } }, d = await buildHouseEverything(plan);
  const { v } = await shown(hassFor({ plan, house: { room, plotBoundary: RING } }));
  assert.deepEqual(points(v._tomtU), [d.plotBoundary]);
});

test('a home without a boundary shows no line, whether it is drawn or a file', async () => {
  for (const h of [{ plan: villa }, { house: { room, mark: { plot: [-9, -9, 15, 12] } } }, { house: { room } }, {}]) {
    const { v } = await shown(hassFor(h));
    assert.equal(v._tomtU, null); assert.doesNotMatch(v._plan + v._fotoU, /windowlit_static/);
  }
});

test('the button and the picture of the line are hidden without a boundary, also when the line was on', () => {
  const v = new PlantMap(), q = { '#tomt': {}, '.tg': { removeAttribute(n) { delete this[n]; }, src: 'old' } };
  Object.assign(v, { shadowRoot: { querySelector: (k) => q[k] }, _tomt: true, _tomtU: null }); v._showLine();
  assert.deepEqual([q['#tomt'].hidden, q['.tg'].hidden, 'src' in q['.tg']], [true, true, false]);
  v._tomtU = 'data:x'; v._showLine(); assert.deepEqual([q['#tomt'].hidden, q['.tg'].hidden, q['.tg'].src], [false, false, 'data:x']);
});

test('the demo keeps its fictional plot, and typed coordinates win over the home', async () => {
  const demo = await shown(hassFor({ house: { room, plotBoundary: RING }, more: { demo: true } })); assert.match(demo.v._tomtU, /plants\/plot-boundary\.svg$/); assert.deepEqual(asked, []);
  const typed = [[0, 0], [24, 0], [24, 15]], own = await shown(hassFor({ house: { room, plotBoundary: RING } }), { plot: { boundary: typed } }); assert.deepEqual(points(own.v._tomtU), [typed]);
});

test('an aerial photo of the home lies where plants.json says, and is hidden and shown', async () => {
  const { photoOf } = await import(base + 'plants/windowlit-plant-map.js'), photo = { file: 'bild/aerial.jpg', box: [-10, -8, 20, 12] };
  assert.deepEqual(photoOf({ photo }), photo);
  for (const bad of [null, {}, { photo: { ...photo, file: '../secrets.jpg' } }, { photo: { ...photo, file: 'https://x.y/a.jpg' } }, { photo: { ...photo, box: [0, 0, 0, 5] } }, { photo: { ...photo, box: [0, 0, "5' onload='x", 5] } }]) assert.equal(photoOf(bad), null);
  const { v } = await shown(hassFor({ house: { room, plotBoundary: RING } })), before = v._fotoU, image = () => decodeURIComponent(v._fotoU).match(/<image [^>]+>/)?.[0];
  assert.equal(image(), undefined, 'none until the file names one');
  globalThis.FileReader = class { readAsDataURL(b) { this.result = 'data:image/jpeg;base64,' + b.name; this.onload(); } };
  const info = { url: '/windowlit_data/k/', files: { 'bild/aerial.jpg': 7 } }, get = globalThis.fetch; let size = 100; v._hass.callWS = async () => info; v._foto = true; v._showPlot = () => {};
  globalThis.fetch = async (u) => { asked.push(String(u)); return { ok: true, blob: async () => ({ size, name: 'AAAA' }) }; };
  const warn = console.warn; console.warn = () => {};
  try {
    v._fil = { photo }; asked = []; await v._readPhoto(); await v._readPhoto(); assert.deepEqual(asked, ['/windowlit_data/k/bild/aerial.jpg?v=7'], 'read once');
    assert.match(image(), /x='-10' y='-8' width='30' height='20'.*AAAA/); assert.match(decodeURIComponent(v._plan), /fill-opacity='0'/, 'the grass of the plot does not cover it');
    v.shadowRoot = { querySelector: () => ({}) }; v._showLayers = () => {}; v._foto = false; v._photoShown(); assert.equal(v._fotoU, before, 'hidden: as without it'); v._foto = true; v._photoShown(); assert.ok(image()); v.shadowRoot = null;
    v._fil = { photo: { ...photo, box: [0, 0, 9, 9] } }; size = 9e6; await v._readPhoto(); assert.equal(image(), undefined, 'too large: the map without it'); size = 100; await v._readPhoto(); assert.match(image(), /width='9'/, 'asked again');
    v._fil = null; await v._readPhoto(); assert.equal(v._fotoU, before, 'taken away');
  } finally { globalThis.fetch = get; console.warn = warn; delete globalThis.FileReader; }
});
