// Parcels: which ones, not how many. What the integrations tell differs, and a number alone falls back to Home Assistant's own dialog.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const { parcelsOf, parcelText, openParcels } = await import('../custom_components/windowlit/www/windowlit/fn/parcels.js');
const p = (o) => ({ carrier: 'PostNord', barcode: '1', sender: 'A shop', status: 'in_transit', delivered: false, planned_from: '2026-12-30T17:00:00Z', planned_to: '2026-12-30T19:00:00Z', url: 'https://example.com/1', ...o });
const home = (lists) => ({ locale: { time_zone: 'server' }, config: { time_zone: 'UTC' }, states: { 'sensor.count': { state: '2', attributes: {} }, ...Object.fromEntries(Object.entries(lists).map(([e, parcels]) => [e, { state: String(parcels.length), attributes: { parcels } }])) } });
test('each parcel once, with the place to collect it, the first to arrive first, and nothing that is delivered or sent from home', () => {
  const h = home({ 'sensor.in': [p({ barcode: '2', sender: 'B', planned_from: '2026-12-31T08:00:00Z' }), p(), p({ barcode: '3', delivered: true })], 'sensor.pickup': [p({ pickup_point: 'The corner shop' })], 'sensor.out': [p({ barcode: '4', sender: null, receiver: 'Somebody' })] });
  const l = parcelsOf(h, 'sensor.count'); assert.deepEqual(l.map((x) => x.barcode), ['1', '2']); assert.equal(l[0].pickup_point, 'The corner shop'); assert.equal(parcelsOf(h, 'sensor.pickup').length, 1, 'a sensor with a list of its own is enough');
});
test('what is said: sender, state, when and where, and an unknown state in the words of the carrier', () => {
  const h = home({}), now = Date.parse('2026-12-29T12:00:00Z'), text = parcelText(h, p({ pickup_point: 'The corner shop' }), now); assert.equal(text[0], 'A shop'); assert.equal(text[1], 'On its way · PostNord'); assert.match(text[2], /^Tomorrow .*–/); assert.equal(text[3], 'Collect at The corner shop');
  assert.deepEqual(parcelText(h, { carrier: 'X', status: 'odd', raw_status: 'At the depot' }, now), ['X', 'At the depot']); assert.equal(parcelText(h, p({ planned_from: '2026-12-01T10:00:00Z', planned_to: null }), now).length, 2, 'a day that has been is not said');
});
test('a number alone opens nothing here, and only a safe link is a button', async () => {
  let asked = null; const ask = async (c, o) => { asked = o; return ''; };
  assert.equal(await openParcels({ hass: home({}) }, 'sensor.count', ask), false); assert.equal(asked, null);
  assert.equal(await openParcels({ hass: home({ 'sensor.in': [p(), p({ barcode: '2', url: 'javascript:alert(1)' })] }) }, 'sensor.count', ask), true); assert.deepEqual(asked.choice.map((x) => x.id), ['https://example.com/1', '']);
});
