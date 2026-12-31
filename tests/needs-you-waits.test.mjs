/* Control on a phone: the row of buttons under "Needs you" looks as in the other panels, the heading stands only over something, and a wait of more than a few seconds says what is missing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { speakSwedish } from './speak-swedish.mjs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { ControlPanel } = await import(new URL('fn/ui/styrpanel.js', W)), CSS = readFileSync(new URL('fn/ui/styrpanel.js', W), 'utf8');
const L0 = { loading: false, need: [], idling: [], isLit: [], status: [], poster: [], lamps: 2, silent: 0, lit: 0, out: 0, outside: 0, waits: 0, not: 0, B: { level: 'lugnt', sentence: 'x', under: '' }, came: [] };
const panel = (hass = { language: 'en', states: {} }, k = {}) => Object.assign(Object.create(ControlPanel.prototype), { k: { _hass: hass, isAdmin: () => false, _data: {}, _fn: null, ...k }, came: { upcoming: () => [], upcomingHtml: () => '', whenText: () => '' }, born: 0 });
/** After update() has seen the home: the words follow it. */
const heard = (h) => { const p = panel(h, { shadowRoot: { querySelector: () => null }, _data: { roomGroups: [], entityList: {}, surroundings: {} }, _outdoor: [], _on: () => false, _stat: () => null }); p.modeKey(); return p; };
const door = (n, i) => ({ keyName: 'k' + i, type: 'door', text: n + ' open', nameLabel: n, ent: 'binary_sensor.d' + i, order: 2, important: true, t: new Date().toISOString() });

test('All in Check and Security overview are buttons in the row the other panels have, with air over it', () => {
  const l = ['A', 'B', 'C', 'D', 'E'].map(door), x = panel().html({ ...L0, poster: l, need: l }), row = /<div class="genv[^"]*">(?:(?!<\/div>)[\s\S])*data-b="koll"[\s\S]*?<\/div>/.exec(x); assert.ok(row, 'the row of the shortcuts');
  const b = [...row[0].matchAll(/<button[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/button>/g)]; assert.equal(b.length, 2); for (const [, cls, inside] of b) { assert.match(cls, /sekundar/); assert.doesNotMatch(cls, /liten|spok/); assert.match(inside, /<svg/); }
  assert.doesNotMatch(x + CSS, /lank\b/); assert.ok(+/\.sgber ul\+\.genv\{margin-top:(\d+)px\}/.exec(CSS)[1] >= 12); assert.match(CSS, /\.sgber \.genv\{display:grid;[^}]*gap:8px/);
});
test('Needs you is not said over nothing: not while it loads and not when all is well', () => {
  for (const o of [{ loading: true, poster: null }, { poster: null }, {}]) assert.doesNotMatch(panel().html({ ...L0, ...o }), /Needs you/);
  assert.match(panel().html({ ...L0, poster: [door('A', 0)], need: [door('A', 0)] }), /Needs you/);
  assert.match(panel().html({ ...L0, not: 1, dead: ['lock.a'] }), /Needs you/, 'one that does not answer is something');
});
test('after a few seconds the wait says what is missing', (c) => {
  c.mock.timers.enable({ apis: ['Date', 'setTimeout'] }); const errors = new Set(), later = new Set(['everythingOk']), F = { active: () => true, error: errors, toFetch: later };
  const k = { _scen: null, _fn: F }, p = panel(undefined, k); let again = 0; p.update = () => again++; Object.assign(p.k, k);
  assert.equal(p.missing(null), ''); c.mock.timers.tick(4900); assert.equal(p.missing(null), ''); assert.equal(again, 0); c.mock.timers.tick(300); assert.equal(again, 1, 'it is looked at again by itself');
  assert.match(p.missing(null), /when the house has been drawn/); p.k._scen = {}; assert.match(p.missing(null), /has not been loaded yet/); assert.match(p.missing({}), /Home Assistant has not told/);
  errors.add('everythingOk'); assert.match(p.missing(null), /Trying again by itself/); later.clear(); assert.match(p.missing(null), /Reload the page/); assert.equal(p.waits(null, null), true, 'a part that failed is still waited for');
});
test('and it is said in Swedish', async () => {
  const { t } = await import(new URL('fn/lang.js', W)), sv = await speakSwedish(W), F = { active: () => true, error: new Set(), toFetch: new Set() }, p = panel(sv, { _fn: F }); p.waitFrom = Date.now() - 9000;
  const all = [p.missing(null)]; p.k._scen = {}; all.push(p.missing(null), p.missing({})); F.error.add('everythingOk'); all.push(p.missing(null)); F.toFetch.add('everythingOk'); all.push(p.missing(null));
  assert.equal(new Set(all).size, 5); for (const s of all) assert.match(t(sv, s), /[åäö]/, s);
  const l = ['A', 'B', 'C', 'D', 'E'].map(door), x = heard(sv).html({ ...L0, poster: l, need: l, not: 2, dead: ['lock.a', 'binary_sensor.b'] }); assert.match(x, /Behöver dig/); assert.match(x, /1 lås, 1 annan sensor/); assert.doesNotMatch(x.replace(/<[^>]+>/g, ' '), /Needs you|All in Check|Security|Unknown|other sensor/);
});
