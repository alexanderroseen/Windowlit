import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The mark of a room where something moved: it says that it may be dimmed at night, and the card dims it as the daylight goes.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), home = (await import(W + 'fn/home.js')).default;

test('the mark of a movement is soft, and fades with the time since it', () => {
  const now = Date.parse('2026-08-20T21:40:00Z'), sensor = (state, minutes) => ({ state, last_changed: new Date(now - minutes * 60000).toISOString(), attributes: { device_class: 'motion' } }), got = [];
  const k = { _scen: {}, _roomGroup: { hall: { id: 'hall' }, office: { id: 'office' }, bath: { id: 'bath' } }, _entRoom: (id) => id.split('.')[1], _now: () => now, _timeT: now, _floorAssign: (source, map) => got.push([source, map]) };
  home.glow.call({ k, waves: null }, { states: { 'binary_sensor.hall': sensor('on', 1), 'binary_sensor.office': sensor('off', 20), 'binary_sensor.bath': sensor('off', 45) } });
  const [source, map] = got[0]; assert.equal(source, 'atHome'); assert.deepEqual(Object.keys(map), ['hall', 'office']); assert.ok(map.hall.soft && map.office.soft); assert.ok(map.hall.i > map.office.i && map.office.i > 0);
});
test('a soft mark follows the night, what other layers paint does not', () => {
  const card = readFileSync(new URL('windowlit-card.js', W), 'utf8'), rule = /i = ex\.i \* \((.+?) : 1\); \}/.exec(card); assert.ok(rule);
  const at = (ex, night) => ex.i * new Function('ex', `return ${rule[1]} : 1`).call({ _night: night }, ex);
  assert.equal(at({ i: 0.26, soft: true }, 0), 0.26); assert.ok(at({ i: 0.26, soft: true }, 1) < 0.06 && at({ i: 0.26, soft: true }, 1) > 0.03); assert.equal(at({ i: 0.5 }, 1), 0.5);
});
