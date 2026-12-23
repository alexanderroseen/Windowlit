import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
const { saveUnique } = await import('../custom_components/windowlit/www/windowlit/twin.js');
const source = (type) => { const saved = {}; return { type, saved, readOut: async (k) => saved[k], writeTo: async (k, v) => { saved[k] = v; } }; };
const file = (unique) => JSON.stringify({ format: 'sg-twin', version: 3, storage: {}, unique });

test('loading a twin file over MQTT keeps the names the devices have in Home Assistant', async () => {
  const s = source('mqtt');
  await saveUnique(s, file({ 'light.hall': { unique_id: '0x1_light', platform: 'mqtt' }, 'light.old': '0x2_light', 'not an id': 'x', 'light.empty': {} }));
  assert.deepEqual(s.saved.sg_unika, { 'light.hall': '0x1_light', 'light.old': '0x2_light' });
});
test('other sources and files without names change nothing', async () => {
  const ha = source('ha'), mqtt = source('mqtt');
  await saveUnique(ha, file({ 'light.hall': 'x' })); await saveUnique(mqtt, file(undefined));
  assert.deepEqual([ha.saved, mqtt.saved], [{}, {}]);
});
