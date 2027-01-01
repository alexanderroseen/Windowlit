import test from 'node:test';
import assert from 'node:assert/strict';
// A window is not bent as a door in every language: "öppen" is a door in Swedish, "öppet" a window.
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null }; globalThis.location ??= { href: 'http://home.example/' };
const F = '../custom_components/windowlit/www/windowlit/fn/', PACK = { Open: 'door-open', Closed: 'door-closed', 'Open (window)': 'window-open', 'Closed (window)': 'window-closed' };
globalThis.fetch = async () => ({ ok: true, json: async () => PACK });
const L = await import(F + 'lang.js'), { openWord } = await import(F + 'text.js');
const s = (device_class) => ({ entity_id: 'binary_sensor.a', state: 'on', attributes: { device_class } });
test('in English both are Open and Closed, without the note to the translator', () => {
  const h = { language: 'en', states: {} }; assert.equal(openWord(h, s('window')), 'Open'); assert.equal(openWord(h, s('window'), false), 'Closed'); assert.equal(openWord(h, s('door')), 'Open'); assert.equal(openWord(h, undefined), 'Open');
});
test('a language pack has a word of its own for a window', async () => {
  const h = { language: 'sv', states: {}, connection: {}, callWS: async (m) => (/options/.test(m.type) ? {} : { version: '1', url: '/w/', files: { 'lang/sv.json': 1 } }) };
  L.t(h, 'Open'); await L.loadLanguage(h);
  assert.equal(openWord(h, s('window')), 'window-open'); assert.equal(openWord(h, s('window'), false), 'window-closed'); assert.equal(openWord(h, s('door')), 'door-open'); assert.equal(openWord(h, s('garage_door'), false), 'door-closed');
});
