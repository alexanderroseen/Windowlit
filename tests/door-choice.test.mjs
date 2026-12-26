// The kind of door is chosen in the box of the door itself: who is asked, about which sensors, what is saved, and what the box says afterwards.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { asksDoor, doorHtml, doorIn, showDoor } = await import(W + 'door-choice.js'), { doorType } = await import(W + 'door-type.js');
const ID = 'binary_sensor.office', sensor = (friendly_name, device_class = 'door') => ({ state: 'on', last_changed: '2026-12-26T10:00:00Z', attributes: { friendly_name, device_class } });
function home(more = {}, states = {}) {
  const store = {}, k = { isAdmin: () => true, _hass: { states: { [ID]: sensor('Office door'), ...states }, entities: {} }, _data: { openings: [{ ent: ID, object: ['dorr_o1'] }] }, _control: { timeTravel: () => false, modeText: () => 'Open' },
    _name: (id) => k._hass.states[id].attributes.friendly_name, _stat: (id) => k._hass.states[id], _readOut: async () => ({ ...store }), _others: async (key, change) => { change(store); return { ...store }; }, ...more };
  return { k, store };
}
/** As much of a page as the box needs: the buttons of the choice and the line under them. */
function box() {
  const b = ['outdoor', 'indoor', 'windowPane'].map((door) => ({ dataset: { door }, pressed: '', setAttribute(n, v) { this.pressed = v; }, closest() { return this; } })), note = { textContent: '' }, attrs = {}; let click = null;
  const at = { isConnected: true, querySelectorAll: () => b, querySelector: () => note, addEventListener: (n, f) => { click = f; }, setAttribute: (n, v) => { attrs[n] = v; }, getAttribute: (n) => attrs[n], removeAttribute: (n) => { delete attrs[n]; } };
  return { box: { querySelector: () => at }, note, attrs, press: (door) => click({ target: b.find((x) => x.dataset.door === door), stopPropagation() {} }), on: () => b.filter((x) => x.pressed === 'true').map((x) => x.dataset.door).join() };
}

test('a drawn door is asked about, also one that never stands open for long', () => assert.equal(asksDoor(home().k, ID), true));
test('not about a window, a garage door, a fridge, a car or a lamp', () => {
  const { k } = home({}, { 'binary_sensor.w': sensor('Kitchen window', 'window'), 'binary_sensor.n': sensor('Bathroom window'), 'binary_sensor.g': sensor('Garage', 'garage_door'), 'binary_sensor.f': sensor('Fridge door'), 'light.x': sensor('Lamp') });
  for (const id of ['binary_sensor.w', 'binary_sensor.n', 'binary_sensor.g', 'binary_sensor.f', 'light.x', 'binary_sensor.gone']) assert.equal(asksDoor(k, id), false, id);
});
test('only an administrator is asked, in a real home, about now, on a screen that may change things', () => {
  for (const more of [{ isAdmin: () => false }, { _data: { exampleHouse: true } }, { _control: { timeTravel: () => true } }, { _fn: { only: () => true, limited: () => false } }, { _fn: { only: () => false, limited: () => true } }, { _readOut: undefined }]) {
    const { k } = home(more); assert.equal(asksDoor(k, ID), false); assert.equal(doorHtml(k, ID), ''); k._panel = {}; assert.equal(showDoor(k, ID), false, 'Home Assistant shows the sensor as before');
  }
});
test('a choice is saved for all screens, is shown, and is taken back with a second press', async () => {
  const { k, store } = home(), p = box(); assert.match(doorHtml(k, ID), /aria-pressed="false"[^]*Nothing is chosen/); doorIn(k, p.box, ID); await new Promise((ok) => setTimeout(ok));
  await p.press('indoor'); assert.deepEqual(store, { [ID]: 'indoor' }); assert.equal(p.on(), 'indoor'); assert.match(p.note.textContent, /Never warns/); assert.equal(doorType(k, ID, 'door'), 'indoor'); assert.match(doorHtml(k, ID), /data-door="indoor"[^>]*aria-pressed="true"/);
  await p.press('outdoor'); assert.deepEqual(store, { [ID]: 'outdoor' }); assert.equal(p.on(), 'outdoor'); assert.match(p.note.textContent, /Tells when it is open/);
  await p.press('outdoor'); assert.deepEqual(store, {}); assert.equal(p.on(), ''); assert.match(p.note.textContent, /Nothing is chosen/); assert.equal(doorType(k, ID, 'door'), 'outdoor');
});
test('what was chosen earlier is read when the box opens', async () => {
  const { k, store } = home(), p = box(); store[ID] = 'indoor'; k._doorType = undefined; doorIn(k, p.box, ID); await new Promise((ok) => setTimeout(ok)); assert.equal(p.on(), 'indoor');
});
test('a save that fails says so and leaves the choice as it was', async () => {
  const { k } = home({ _others: async () => { throw new Error('Connection lost'); } }), p = box(); doorIn(k, p.box, ID); await p.press('indoor'); assert.equal(p.on(), ''); assert.ok(p.note.textContent.length > 5); assert.equal(p.attrs['aria-busy'], undefined, 'can be tried again');
});
