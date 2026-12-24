import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from '../custom_components/windowlit/www/windowlit/fn/realism.js';

/* Where Ultra looks for the worked-out light of the rooms: in the data area, and only when the integration lists the files. */
const card = (files, fail) => ({ _hass: { connection: {}, callWS: async () => { if (fail) throw new Error('unknown command'); return { url: '/windowlit_data/key/', files }; } } });
const keep = (v) => { globalThis.localStorage = { getItem: (n) => (n === 'sg_bakat' ? v : null), setItem() {}, removeItem() {} }; };
globalThis.location ||= new URL('http://home.test/');

test('the files of the home are found, with their version, and other files are left alone', async () => {
  keep(null); const urls = await prepare(card({ 'house.json': 1, 'bild/baked-hall.json': 7, 'bild/baked-tv-2.json': 8, 'bild/quick-plan.json': 2, 'bild/baked-hall.png': 3, 'baked-loose.json': 4 }));
  assert.deepEqual(urls.map((u) => u.split('/windowlit_data/')[1]), ['key/bild/baked-hall.json?v=7', 'key/bild/baked-tv-2.json?v=8']);
});

test('a home without such files, or without the integration, gets point lights and no request', async () => {
  let asked = 0; globalThis.fetch = async () => { asked++; throw new Error('no'); }; keep(null);
  assert.deepEqual(await prepare(card({ 'house.json': 1 })), []); assert.deepEqual(await prepare(card(null, true)), []); assert.deepEqual(await prepare({}), []); assert.equal(asked, 0);
});

test('files can be tried out from beside the card, and all of it can be turned off', async () => {
  const files = { 'house.json': 1, 'bild/baked-hall.json': 7 };
  keep('off'); assert.deepEqual(await prepare(card(files)), []);
  keep('hall,../x'); assert.deepEqual((await prepare(card(files))).map((u) => u.split('/').pop()), ['baked-hall.json', 'baked-x.json']);
  keep('all'); globalThis.fetch = async (u) => ({ ok: true, json: async () => (assert.match(String(u), /baked-all\.json$/), ['a', 'b']) }); assert.deepEqual((await prepare(card(files))).map((u) => u.split('/').pop()), ['baked-a.json', 'baked-b.json']);
  globalThis.fetch = async () => ({ ok: false }); assert.deepEqual(await prepare(card(files)), []);
});
