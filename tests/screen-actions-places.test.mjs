// Where the name of a screen (fn/screen-actions.js) is chosen, and what it costs a page that has none.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dashboard-page.mjs';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const F = '../custom_components/windowlit/www/windowlit/fn/', file = (f) => readFileSync(new URL(F + f, import.meta.url), 'utf8');
const D = await import(F + 'dashboard-settings.js'), S = await import(F + 'screen-actions.js');
const card = () => ({ config: {}, dataset: {}, hass: { language: 'en' }, farOn: false, farLocked: false, phone: false, preview: false, redraw() {}, say(x) { this.said = x; } });
afterEach(() => { S.choose(''); });

test('every page: the loader fetches the file only on a screen that has a name or is given one', () => {
  const s = file('loader.js'), row = s.split('\n').find((l) => l.startsWith('const shown')); assert.match(row, /if \(localStorage\.getItem\("windowlit-screen"\) \|\| /); assert.doesNotMatch(row, /addEventListener|setInterval|setTimeout/); assert.match(s, /const warm = \(\) => \{ shown\(\);/); assert.ok(s.includes('"' + S.KEY + '"'));
  assert.doesNotMatch(s, /^import .*screen-actions/m); for (const f of ['dashboard-card.js', 'dashboard-more.js', '../windowlit-card.js']) assert.doesNotMatch(file(f), /screen-actions\.js/, f);
});
test('the same field in both settings; it is empty from the start, kept when it is changed, and says so', () => {
  const k = card(); let s = D.restHtml(k.hass, k); assert.ok(s.includes(S.control(k.hass))); assert.match(s, /id="wl-screen"[^>]* value=""/); assert.match(file('idle-choice.js'), /N\.control\(/);
  const P = Object.assign(Object.create(D.SettingsPage.prototype), { card: k }), field = { id: S.ID, value: '  Hall  tablet ' }; P.change(field); assert.equal(store[S.KEY], 'Hall tablet'); assert.equal(field.value, 'Hall tablet'); assert.equal(k.said, 'Saved on this screen.'); assert.match(D.restHtml(k.hass, k), /value="Hall tablet"/);
  P.change({ id: S.ID, value: '' }); assert.equal(store[S.KEY], undefined);
});
