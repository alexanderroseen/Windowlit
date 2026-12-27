// Where the house over every page (fn/idle-anywhere.js) is chosen, and what it costs a page: the file on every page, More on the dashboard, and the darkness of the 3D card at night.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { page, home as house, ticks, clean } from './dashboard-page.mjs';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const F = '../custom_components/windowlit/www/windowlit/fn/', file = (f) => readFileSync(new URL(F + f, import.meta.url), 'utf8');
const S = await import(F + 'dashboard-settings.js'), A = await import(F + 'idle-anywhere.js'), D = await import(F + 'dashboard-card.js'), IDLE = (await import(F + 'idle.js')).default;
afterEach(() => { A.choose(0); D.setFar(''); clean(); globalThis.innerWidth = 1024; delete globalThis.__sgIdle; delete globalThis.__windowlitSaver; });
const card = (o = {}) => ({ config: {}, dataset: {}, get house() { return !!globalThis.__windowlitSaver?.on; }, farOn: false, farLocked: false, phone: false, preview: false, ...o });

test('every page: the loader asks this browser once, and fetches the file only on a screen that has chosen it, without a listener of its own', () => {
  const s = file('loader.js'), row = s.split('\n').find((l) => l.startsWith('const house')); assert.match(row, /if \(localStorage\.getItem\("windowlit-saver"\)\) import\("\.\/idle-anywhere\.js"\)/); assert.doesNotMatch(row, /addEventListener|setInterval|setTimeout/); assert.match(s, /load\(tag\); house\(\); \};/);
  assert.ok(gzipSync(row).length < 400); assert.doesNotMatch(s, /^import .*idle-anywhere/m); assert.doesNotMatch(file('dashboard-card.js'), /idle-anywhere\.js"/); assert.doesNotMatch(file('dashboard-more.js'), /idle-anywhere\.js"/);
});
test('the start of the dashboard and of the 3D card does not reach it', () => {
  for (const start of ['dashboard-card.js', '../windowlit-card.js']) {
    const seen = new Set(), go = (u) => { if (seen.has(u.href)) return; seen.add(u.href); for (const [, from] of readFileSync(u, 'utf8').matchAll(/^(?:import|export)\s[^;]*?from\s*"(\.[^"]+\.js)"/gm)) go(new URL(from, u)); };
    go(new URL(F + start, import.meta.url)); assert.ok(seen.size > 5); assert.ok(![...seen].some((x) => x.endsWith('/idle-anywhere.js')), start);
  }
});
test('More on the dashboard: the same control as in the 3D card; chosen, it is said to come instead of the large text', () => {
  const h = { language: 'en' }; let s = S.restHtml(h, card()); assert.ok(s.includes(A.control(h))); assert.match(s, /id="mer-far"/); assert.match(file('idle-choice.js'), /A\.control\(/);
  A.choose(5); s = S.restHtml(h, card()); assert.match(s, /<option value="5" selected>/); assert.match(s, /It comes instead of the large text\./); assert.doesNotMatch(s, /mer-far|three metres/); assert.match(s, /data-rest/);
  assert.match(S.restHtml(h, card({ config: { far: true }, farLocked: true, farOn: true })), /mer-far" disabled[\s\S]*Locked in the card settings/, 'the text that is written in the card goes first there'); assert.match(S.restHtml(h, card({ phone: true })), /data-rest/, 'a phone can show the house'); globalThis.__sgIdle = true; s = S.restHtml(h, card()); assert.match(s, /Another script on this page/); assert.match(s, /mer-far/, 'the large text is there as before');
});
test('chosen on the page it is kept, said, and holds at once; the large text does not start by itself, but one that is written in the card does', async () => {
  const k = await page(house({}), {}); D.setFar('yes'); assert.equal(k.farOn, true); let said = ''; const P = Object.assign(Object.create(S.SettingsPage.prototype), { card: { hass: k.hass, redraw() {}, say: (x) => { said = x; } } });
  P.change({ id: A.ID, value: '2' }); assert.equal(store['windowlit-saver'], '2'); assert.match(said, /Saved on this screen/); assert.equal(k.house, true); assert.equal(k.farOn, false); k.touched = k.woke = k.born = -1e9; k._look(); await ticks(); assert.ok(!k.asleep);
  let asked = 0; const api = globalThis.__windowlitSaver; globalThis.__windowlitSaver = { on: true, showing: false, show: () => asked++ }; k.rest(); assert.equal(asked, 1); assert.ok(!k.asleep, 'the house and not the text');
  k.config = { ...k.config, far: true }; assert.equal(k.farOn, true); globalThis.__windowlitSaver = { on: true, showing: true }; k._look(); assert.ok(!k.asleep, 'not under the house'); globalThis.__windowlitSaver = api; P.change({ id: A.ID, value: '0' }); assert.equal(store['windowlit-saver'], undefined);
});
test('the 3D card does not turn dark at night under it, so that one press is enough', () => {
  const at = (on) => { globalThis.__windowlitSaver = { on }; const me = { now: () => new Date(2026, 0, 1, 23), night: { hidden: true }, later: 0, idling: true, ring: null, alarm: () => [], clock() {}, k: { _config: {}, _rest: null, isConnected: true, offsetParent: {} } }; IDLE.inspect.call(me); return me.night.hidden; };
  assert.equal(at(false), false, 'as before'); assert.equal(at(true), true);
});
