/* Move, Sensors and devices: every kind is shown while the moving goes on, and the person's own choice under Layers is as it was afterwards (FB14-8). */
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.customElements ??= { get: () => undefined, define() {} };
const saved = {}; Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => saved[k] ?? null, setItem: (k, v) => { saved[k] = v; } }, configurable: true });
const { Methods } = await import('../custom_components/windowlit/www/windowlit/fn/devices3d.js');
function card(choice, entities = { 'binary_sensor.door': { entity_id: 'binary_sensor.door', device_id: 'a' } }) {
  const k = Object.create(Methods.prototype), states = Object.fromEntries(Object.keys(entities).map((e) => [e, { entity_id: e, state: 'off', attributes: { device_class: 'door' } }]));
  return Object.assign(k, { shown: 0, _entChoice: new Set(choice), _scen: {}, _data: { zigbee: {} }, _config: {}, _hass: { states, entities, devices: { a: { name: 'Door' } } }, _isHidden: () => false, _seasonDate: () => new Date(), _entShow() { this.shown++; } });
}

test('nothing chosen under Layers: all kinds are shown to be moved, and put away again', () => {
  const k = card(['lamps']); k._entShowToMove(true); assert.ok(k._entChoice.has('opening') && k._entChoice.has('camera')); assert.equal(k.shown, 1);
  k._entShowToMove(false); assert.deepEqual([...k._entChoice], ['lamps']); assert.equal(k.shown, 2); k._entShowToMove(false); assert.equal(k.shown, 2, 'nothing more to put away');
});

test('kinds the person has chosen are left alone', () => {
  const k = card(['camera']); k._entShowToMove(true); assert.deepEqual([...k._entChoice], ['camera']); k._entShowToMove(false); assert.deepEqual([...k._entChoice], ['camera']);
});

test('a kind chosen or put away while the moving goes on is the only thing that is saved', () => {
  const k = card([]); k._entShowToMove(true); k._entChoose('opening'); assert.ok(!k._entChoice.has('opening')); assert.ok(Object.values(saved).every((v) => v === '[]'));
  k._entChoose('opening'); assert.ok(Object.values(saved).some((v) => v === '["opening"]')); k._entShowToMove(false); assert.deepEqual([...k._entChoice], ['opening']);
});

test('a home without devices does not offer to move them, and is counted again when it gets one', () => {
  const k = card([], {}); assert.equal(k._entCanMove(), false); k._hass = card([])._hass; assert.equal(k._entCanMove(), true);
});
