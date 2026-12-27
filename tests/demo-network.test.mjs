// The made-up network of the example homes: every home has one, everything in it exists, and it reads as a real one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.addEventListener ??= () => {};
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => null }), addEventListener() {}, documentElement: { style: {} } };
const W = '../custom_components/windowlit/www/windowlit/', DIR = new URL(W + 'demo_homes/', import.meta.url);
const { demoSource } = await import(W + 'datasource/demo.js'), { asNew } = await import(W + 'fn/old-words.js'), { accessPoints } = await import(W + 'datasource/demo-network.js');
const homes = [];   // a file for the drawing tool, such as the studio with stairs, is no home with devices
for (const f of await readdir(DIR)) if (f.endsWith('.json') && JSON.parse(await readFile(new URL(f, DIR), 'utf8')).room) homes.push(f);
test('There are example homes to look at', () => assert.ok(homes.length >= 4));
const open = async (file, more = {}) => { const plan = await asNew(JSON.parse(await readFile(new URL(file, DIR), 'utf8'))); return [plan, await demoSource({ plan, planName: file, language: 'en', permanent: false, ...more })]; };
const trackers = (h, type) => Object.values(h.states).filter((s) => s.attributes.device_type === type);

for (const file of homes) test(`${file}: a Wi-Fi with one router, and every client on an access point that exists`, async () => {
  const [plan, source] = await open(file), h = source.hass, points = trackers(h, 'deco'), clients = trackers(h, 'client');
  assert.ok(points.length >= 1 && points.length <= 4, `${points.length} access points`); assert.equal(points.filter((p) => p.attributes.master).length, 1);
  const macs = new Set(points.map((p) => p.attributes.mac)); assert.equal(macs.size, points.length);
  assert.ok(clients.length >= 3); for (const c of clients) assert.ok(macs.has(c.attributes.deco_mac), c.entity_id);
  assert.equal(new Set(clients.map((c) => c.attributes.mac)).size, clients.length, 'each its own address');
  for (const p of points) assert.ok(h.areas[h.devices[h.entities[p.entity_id].device_id].area_id], 'it stands in a room');
  assert.equal(accessPoints(plan).length, points.length);
  for (const s of [...points, ...clients]) assert.match(s.attributes.mac, /^02:00:5e:/, 'a made-up address');
});
for (const file of homes) test(`${file}: the Zigbee map holds the devices of the home, and all of them are reached`, async () => {
  const [, source] = await open(file); source.networkMapDelay = 0;
  const h = source.hass, map = await source.networkMap(), at = new Set(map.nodes.map((n) => n.ieeeAddr)), reached = new Set(['0x00']);
  assert.ok(at.size >= 4, `${at.size} nodes`);
  for (const l of map.links) { assert.ok(at.has(l.source.ieeeAddr) && at.has(l.target.ieeeAddr)); assert.ok(l.lqi >= 28 && l.lqi <= 220); reached.add(l.target.ieeeAddr); }
  assert.deepEqual([...at].filter((x) => !reached.has(x)), []);
  const known = Object.values(h.devices).flatMap((d) => d.identifiers.filter((i) => String(i[1]).startsWith('zigbee2mqtt_')).map((i) => i[1].slice(12)));
  assert.deepEqual(known.sort(), [...at].filter((x) => x !== '0x00').sort());
});
test('The show home has an access point on each floor and one in the garage, and its link is the weak one', async () => {
  const [, source] = await open('show-home.json'), p = trackers(source.hass, 'deco');
  assert.equal(p.length, 3); assert.match(p[2].attributes.friendly_name, /Garage/); assert.ok(p[1].attributes.signal_band5 > p[2].attributes.signal_band5);
});
test('Without a network there is none', async () => { const [, source] = await open('show-home.json', { wifi: 'of' }); assert.equal(trackers(source.hass, 'deco').length, 0); });
