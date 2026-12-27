// Where the choice of a sensor and a light (fn/point-automation.js) is turned on and found, and that it uses the same way into the editor as Patterns.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { body } from './dashboard-page.mjs';
const W = '../custom_components/windowlit/www/windowlit/', file = (f) => readFileSync(new URL(W + f, import.meta.url), 'utf8');
const L = await import(W + 'functions.js'), P = await import(W + 'fn/patterns.js'), M = await import(W + 'fn/point-automation.js'), { moduleFile } = await import(W + 'fn/module-file.js');
const f = L.FEATURES.find((x) => x.id === M.ID);

test('off on every kind of screen until somebody turns it on, and only an administrator can', () => {
  assert.deepEqual(f.standard, [0, 0, 0]); assert.equal(f.admin, true); assert.equal(moduleFile(M.ID), 'point-automation');
  for (const admin of [true, false]) for (const [type] of L.TYPES) for (const on of [false, true]) {
    const F = Object.assign(Object.create(L.Features.prototype), { card: { isAdmin: () => admin, _config: {}, _data: {} }, display: { id: 'sabcdefg', type }, data: { standard: {}, displays: {} }, custom: on ? { [M.ID]: true } : {}, error: new Set() });
    assert.equal(F.active(M.ID), admin && on, `${type} ${admin} ${on}`); assert.equal(F.finns(M.ID), admin);
  }
});
test('it is turned on under Advanced and found beside Patterns; nothing fetches the file before that', () => {
  assert.match(file('fn/settings.js'), /advanced: \["point-automation"/); assert.match(file('fn/planning-sheet.js'), /rows: \["point-automation", "pattern"\]/);
  for (const x of ['windowlit-card.js', 'functions.js', 'fn/patterns.js', 'fn/planning-sheet.js', 'fn/settings.js']) assert.doesNotMatch(file(x), /point-automation\.js/, x);
});
test('the editor of Home Assistant is opened the way Patterns opens it, filled in and not saved', async () => {
  assert.equal(M.default.opener, P.openUpEditor); assert.equal(M.default.toast, P.toast);
  const ha = document.createElement('home-assistant'), root = ha.attachShadow(), editor = Object.assign(document.createElement('ha-automation-editor'), { _config: { triggers: [] }, requestUpdate() { this.asked = true; } }); root.append(editor); body.append(ha); document.querySelector = (s) => body.querySelector(s);
  const h = { config: { version: '2026.12.3' }, states: { 'binary_sensor.a': { state: 'off', attributes: { device_class: 'motion' } }, 'light.b': { state: 'off', attributes: {} } } }, cfg = M.fill(h, 'binary_sensor.a', 'light.b');
  assert.equal(await P.openUpEditor(cfg), 'ok'); assert.equal(location.pathname, '/config/automation/edit/new'); assert.deepEqual(editor._config, cfg); assert.equal(editor._dirty, true, 'Home Assistant asks before it is thrown away'); assert.equal(editor.asked, true); ha.remove();
});
