/* A card can have a colour theme of its own: chosen in its settings, kept when something else is changed, and worn by the house on the dashboard too. */
import test from 'node:test';
import assert from 'node:assert/strict';
import './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { LOOKS, THEMES, lookFor, setHome } = await import(W + 'themes.js'), { normalize, toYaml } = await import(W + 'quick-model.js'), { houseConfig } = await import(W + 'dashboard-home.js'), { house3dForm } = await import(W + 'editor.js');

test('the choice of the card goes before the one of the home, and a theme nobody knows does not', () => {
  setHome('birch'); assert.equal(lookFor({ look: 'neon' }), 'neon'); assert.equal(lookFor({}), 'birch'); assert.equal(lookFor({ look: 'nope' }), 'birch'); setHome('');
});
test('every theme can be chosen, and following the home comes first', () => { assert.deepEqual(LOOKS.map(([v]) => v), ['', ...Object.keys(THEMES)]); });
test('the quick card keeps its colours when another setting is changed, and writes nothing when none are chosen', () => {
  const m = normalize({ look: 'sketch', theme: 'isDark' }); m.size = 'large'; const y = toYaml(m); assert.equal(y.look, 'sketch'); assert.equal(y.theme, 'isDark');
  assert.ok(!('look' in toYaml(normalize({})))); assert.ok(!('look' in toYaml(normalize({ look: '' }))));
});
test('the house on the dashboard has the colours of the dashboard, unless it has its own', () => {
  assert.equal(houseConfig({ look: 'neon' }).look, 'neon'); assert.equal(houseConfig({ look: 'neon', house: { look: 'focus' } }).look, 'focus'); assert.ok(!('look' in houseConfig({})));
});
test('the 3D card offers the same themes', () => {
  const f = house3dForm().schema.find((s) => s.name === 'look'); assert.deepEqual(f.selector.select.options.map((o) => o.value), Object.keys(THEMES));
});
