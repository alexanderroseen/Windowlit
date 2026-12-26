/* A tap on a garage door or a lock in the house opens the box with Open … and Lock …. Nothing moves before the question is answered. */
import test from 'node:test';
import assert from 'node:assert/strict';
import './lamp-home.mjs';
const { Control } = await import('../custom_components/windowlit/www/windowlit/fn/control.js');
const home = (more = {}) => { const did = { menu: [], info: [], calls: [] }, states = { 'cover.gate': { state: 'closed', attributes: { device_class: 'garage' } }, 'lock.front': { state: 'locked', attributes: {} }, 'sensor.t': { state: '4', attributes: {} } };
  const k = { did, _hass: { states, callService: async (...a) => { did.calls.push(a); } }, _stat: (e) => states[e], _name: (e) => e, _fn: { only: () => false, limited: () => false, profile: () => '', activeOnes: new Map() }, profileAllows: () => true, isAdmin: () => false, getAttribute: () => '2',
    _data: {}, _menu: { openUp: (e) => did.menu.push(e) }, _moreInfo: (e) => did.info.push(e), ...more }; k._control = Object.assign(Object.create(Control.prototype), { k, waiting: new Set() }); return k; };
test('the gate and the lock get the box of the card, and nothing is sent by the tap', () => {
  const k = home(); assert.equal(k._control.press('cover.gate'), false); k._control.press('lock.front'); assert.deepEqual(k.did.menu, ['cover.gate', 'lock.front']); assert.deepEqual(k.did.info, []); assert.deepEqual(k.did.calls, []);
});
test('a sensor is shown as before, and so is a gate while something is planned', () => {
  const k = home(); k._control.press('sensor.t'); assert.deepEqual(k.did.info, ['sensor.t']);
  const p = home({ _statusRow: { active: true }, _mode: { modeKey: 'planera' } }); p._control.press('cover.gate'); assert.deepEqual(p.did.menu, []); assert.deepEqual(p.did.info, ['cover.gate']);
});
test('the gate, the doors and the windows of a drawn home can be tapped, each for its own entity', async () => {
  const { readFileSync } = await import('node:fs'), { buildHouse, normPlan } = await import('../custom_components/windowlit/www/windowlit/fn/planbuild.js');
  const d = buildHouse(normPlan(JSON.parse(readFileSync(new URL('../demo_homes/show-home.json', import.meta.url), 'utf8')))), gate = d.entityList.garageDoor['cover.demo_garage_door'];
  assert.equal(d.clickable[gate], 'cover.demo_garage_door'); assert.ok(d.object.some((o) => o.n === gate));
  for (const e of ['binary_sensor.demo_terrace_door_contact', 'binary_sensor.demo_kitchen_window_contact']) assert.ok(Object.values(d.clickable).includes(e), e); assert.ok(Object.keys(d.clickable).every((n) => d.object.some((o) => o.n === n)));
});
