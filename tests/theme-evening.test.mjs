// Another theme in the evening (fn/themes.js, fn/theme-choice.js) and a theme from an automation (screens.py: windowlit.set_theme).
// A page of its own for each screen: the modules are read again from a copy, for what is chosen lives in them.
import test, { after, afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { El, body } from './dashboard-page.mjs';
El.prototype.matches ??= El.prototype.fits; CustomEvent.prototype.stopPropagation ??= () => {};
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = '../custom_components/windowlit/www/windowlit/fn/';
let store = {}, full = false; const kept = (o) => ({ getItem: (k) => o()[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); o()[k] = String(v); }, removeItem: (k) => { if (full) throw new Error('full'); delete o()[k]; } });
globalThis.localStorage = kept(() => store);
const heard = new Set(), page = { hidden: false }; document.addEventListener = (n, f) => { if (n === 'visibilitychange') heard.add(f); }; document.removeEventListener = (n, f) => heard.delete(f);
Object.defineProperty(document, 'hidden', { configurable: true, get: () => page.hidden }); let ha = null; document.querySelector = (s) => (s === 'home-assistant' ? ha : body.querySelector(s));
const T = await import(F + 'themes.js'), C = await import(F + 'theme-choice.js');
const folders = []; after(() => { for (const f of folders) rmSync(f, { recursive: true, force: true }); });
/** The same files once more, as on another screen. */
async function another() { const f = mkdtempSync(join(tmpdir(), 'wl-screen-')); folders.push(f); cpSync(new URL('fn/', W), join(f, 'fn'), { recursive: true, filter: (s) => !/\.(json|webp|png|glb)$/.test(s) }); return import(pathToFileURL(join(f, 'fn/themes.js')).href); }

const at = (s) => Date.parse(s), iso = (t) => new Date(t).toISOString(), HOUR = 36e5;
const sun = (set, rise, state) => ({ state: state || (at(set) < at(rise) ? 'above_horizon' : 'below_horizon'), attributes: { next_setting: set, next_rising: rise } });
const home = (s, zone = 'Europe/Stockholm', more = {}) => ({ states: s ? { 'sun.sun': s } : {}, config: { time_zone: zone, latitude: 59 }, language: 'en', ...more });
const NIGHT = { look: 'neon', when: 'clock', from: '21:00', to: '06:00' }, BY_SUN = { look: 'neon', when: 'sun', from: '21:00', to: '07:00' };
const card = (config = {}, h = null, mode = 'light', M = T) => ({ a: {}, n: 0, config, h, getAttribute(k) { return this.a[k] ?? null; }, setAttribute(k, v) { this.a[k] = v; }, _lookChanged() { this.n++; this.wear(); }, wear() { this.a['data-tema'] = M.wear(this, this.h, this.config, mode) === 'light' ? 'bright' : 'isDark'; return this.a['data-look']; } });
const clean = () => { full = false; page.hidden = false; ha = null; T.showTheme(''); T.setScreen(''); T.setHome(''); store = {}; for (const n of [...body.childNodes]) n.remove(); }; beforeEach(clean); afterEach(clean);
const clock = (c, t) => c.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now: at(t) });

test('by the sun: from sunset to sunrise, at the second it happens and not when Home Assistant next says something', () => {
  const day = home(sun('2026-12-27T14:00:00Z', '2026-12-28T08:00:00Z')), night = home(sun('2026-12-28T14:01:00Z', '2026-12-28T08:00:00Z')), is = (h, t) => T.isEvening(BY_SUN, h, at(t));
  assert.deepEqual(['2026-12-27T09:00:00Z', '2026-12-27T13:59:59Z', '2026-12-27T14:00:00Z', '2026-12-28T07:59:59Z', '2026-12-28T08:00:00Z'].map((t) => is(day, t)), [false, false, true, true, false]);
  assert.deepEqual([is(night, '2026-12-27T14:00:01Z'), is(night, '2026-12-28T07:59:00Z'), is(night, '2026-12-28T08:00:00Z')], [true, true, false]);
  assert.deepEqual([is(day, '2026-12-31T12:00:00Z'), is(day, '2026-12-31T20:00:00Z')], [false, true], 'a tablet that has been away for days still knows the hour of the day');
  assert.equal(T.isEvening(BY_SUN, home(sun('2026-12-28T14:01:00Z', '2026-12-28T08:00:00Z', 'above_horizon')), at('2026-12-27T14:00:01Z')), true, 'the state comes a little later than the next times');
  assert.deepEqual([T.sunAt(home({ state: 'below_horizon', attributes: {} })), T.sunAt(home({ state: 'above_horizon' })), T.sunAt(home({ state: 'unavailable', attributes: {} })), T.sunAt(home(null))], ['down', 'up', '', '']);
});
test('polar night, midnight sun and a home without the sun: the times are used, by the clock at home', () => {
  const up = home(sun('2026-07-18T22:00:00Z', '2026-07-19T00:30:00Z')), down = home(sun('2027-01-16T11:30:00Z', '2027-01-16T10:30:00Z')), is = (h, t) => T.isEvening(BY_SUN, h, at(t));
  assert.deepEqual([T.sunAt(up, at('2026-06-20T20:00:00Z')), T.sunAt(down, at('2026-12-20T12:00:00Z'))], ['always up', 'always down']);
  assert.deepEqual([is(up, '2026-06-20T18:59:00Z'), is(up, '2026-06-20T19:00:00Z'), is(up, '2026-06-21T04:59:00Z'), is(up, '2026-06-21T05:00:00Z')], [false, true, true, false], '21 and 7 in Swedish summer time');
  assert.deepEqual([is(down, '2026-12-20T12:00:00Z'), is(down, '2026-12-20T20:00:00Z')], [false, true]); assert.equal(is(home(null), '2026-12-20T20:00:00Z'), true);
});
test('two times over midnight, two in the same night, and the same time twice is never', () => {
  const h = home(null), is = (e, t) => T.isEvening({ ...NIGHT, ...e }, h, at(t));
  assert.deepEqual(['19:59', '20:00', '23:30'].map((t) => is({}, `2026-12-27T${t}:00Z`)), [false, true, true]); assert.deepEqual(['04:59', '05:00', '12:00'].map((t) => is({}, `2026-12-28T${t}:00Z`)), [true, false, false]);
  assert.deepEqual(['16:59', '17:00', '20:59', '21:00'].map((t) => is({ from: '18:00', to: '22:00' }, `2026-12-27T${t}:00Z`)), [false, true, true, false]); assert.equal(is({ from: '08:00', to: '08:00' }, '2026-12-27T07:00:00Z'), false);
});
test('the clocks change in the night: no hour gives the evening twice, and none is lost', () => {
  const h = home(null), seen = (e, from, hours) => { let was = null; const out = []; for (let t = at(from); t < at(from) + hours * HOUR; t += 6e4) { const x = T.isEvening({ ...NIGHT, ...e }, h, t); if (was !== null && x !== was) out.push(iso(t).slice(5, 16)); was = x; } return out; };
  assert.deepEqual(seen({}, '2026-10-24T12:00:00Z', 24), ['10-24T19:00', '10-25T05:00'], 'autumn: 21 is 19 UTC, 6 is 5 UTC'); assert.deepEqual(seen({}, '2026-03-28T12:00:00Z', 24), ['03-28T20:00', '03-29T04:00'], 'spring');
  assert.deepEqual(seen({ to: '02:30' }, '2026-10-24T12:00:00Z', 24).length, 2, '02:30 comes twice in autumn'); assert.equal(seen({ to: '02:30' }, '2026-03-28T12:00:00Z', 24).length, 2, 'and not at all in spring');
});
test('the clock is that of the home: a screen in another time zone changes at the same moment, whatever its profile says', () => {
  const was = process.env.TZ; try { for (const z of ['America/New_York', 'Asia/Tokyo', 'Europe/Stockholm']) { process.env.TZ = z; for (const time_zone of ['server', 'local']) { const h = home(null, 'Europe/Stockholm', { locale: { language: 'en', time_zone } });
    assert.deepEqual(['19:59', '20:00'].map((t) => T.isEvening(NIGHT, h, at(`2026-12-27T${t}:00Z`))), [false, true], `${z} ${time_zone}`); } } } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
});
test('it changes while the page is open, once for each card, and only a page with an evening has a clock', (c) => {
  clock(c, '2026-12-27T19:59:50Z'); const h = home(null), a = card({}, h), b = card({}, h), locked = card({ look: 'birch' }, h); for (const k of [a, b, locked]) k.wear(); assert.equal(heard.size, 0); T.setHome('terracotta', NIGHT); assert.equal(heard.size, 1);
  assert.deepEqual([a, b, locked].map((k) => k.a['data-look']), ['terracotta', 'terracotta', 'birch']); const n = a.n; c.mock.timers.tick(15e3); assert.deepEqual([a, b, locked].map((k) => k.a['data-look']), ['neon', 'neon', 'birch'], 'a theme in the card is the whole day');
  c.mock.timers.tick(HOUR); assert.equal(a.n, n + 1, 'told once'); assert.equal(T.dayFor({}), 'terracotta'); T.setHome('terracotta'); assert.equal(a.a['data-look'], 'terracotta'); assert.equal(heard.size, 0);
});
test('a tablet that has slept over the hour is right as soon as it is seen, and a hidden page is left alone', (c) => {
  clock(c, '2026-12-27T19:00:00Z'); const a = card({}, home(null)); a.wear(); T.setHome('birch', NIGHT); page.hidden = true; c.mock.timers.tick(2 * HOUR); assert.equal(a.a['data-look'], 'birch');
  c.mock.timers.setTime(at('2026-12-27T23:00:00Z')); page.hidden = false; for (const f of heard) f(); assert.equal(a.a['data-look'], 'neon');
});
test('Home Assistant as it is now decides, not a card that shows an earlier hour', () => {
  const now = Date.now(), live = home(sun(iso(now + HOUR), iso(now + 12 * HOUR))), then = { ...live, states: { 'sun.sun': sun(iso(now + 20 * HOUR), iso(now + HOUR)) }, liveHome: live }, a = card({}, then); T.setHome('birch', BY_SUN); assert.equal(a.wear(), 'birch');
  ha = { hass: then.liveHome }; T.wear(card(), { ...then, liveHome: undefined }, {}, 'dark'); assert.equal(a.wear(), 'birch', 'the page itself goes first');
});

// ---------- whose choice ----------
const ALWAYS = (look) => ({ look, when: 'clock', from: '00:00', to: '23:59' });
/** The clock at noon at home, so that ALWAYS is evening. */
const noon = (c) => clock(c, '2026-12-27T11:00:00Z');
test('the order: an automation, the theme in the card, this screen, the home', (c) => {
  noon(c); const on = home(null), a = card({}, on), locked = card({ look: 'birch' }, on), now = () => [a.wear(), locked.wear()]; assert.deepEqual(now(), ['graphite', 'birch']); T.setHome('terracotta', ALWAYS('sketch')); assert.deepEqual(now(), ['sketch', 'birch']);
  T.setScreen('focus'); assert.deepEqual(now(), ['focus', 'birch'], 'a screen with its own theme keeps it all day, as before'); T.setScreen('focus', ALWAYS('neon')); assert.deepEqual(now(), ['neon', 'birch']); T.setScreen('', null); assert.deepEqual(now(), ['terracotta', 'birch'], 'no evening here');
  T.showTheme('graphite'); assert.deepEqual(now(), ['graphite', 'graphite']); T.showTheme(''); assert.deepEqual(now(), ['terracotta', 'birch']); T.setScreen(''); assert.deepEqual(now(), ['sketch', 'birch']);
});
test('an old choice works as before, rubbish is passed over, and an older screen reads the theme where it always was', async (c) => {
  noon(c); store = { sg_look: 'birch' }; let M = await another(); M.setHome('terracotta', ALWAYS('neon')); M.wear(card(), home(null), {}, 'dark'); assert.equal(M.lookFor({}), 'birch'); assert.deepEqual(store, { sg_look: 'birch' }); M.setHome('');
  for (const bad of ['{', '3', 'null', '{"look":"x"}', '[]', '"no"']) { store = { sg_look_evening: bad }; M = await another(); assert.equal(M.lookFor({}), 'graphite', bad); assert.equal(M.chosen().screenEvening, undefined, bad); }
  assert.deepEqual(T.eveningOf({ look: 'neon', when: 'x', from: '25:00', to: 7 }), BY_SUN); assert.equal(T.eveningOf({ look: 'constructor' }), null);
  T.setScreen('birch', NIGHT); assert.equal(store.sg_look, 'birch', 'a word, not an object'); assert.deepEqual(JSON.parse(store.sg_look_evening), NIGHT); T.setScreen('birch'); assert.deepEqual(store, { sg_look: 'birch' }); T.setScreen('', null); assert.deepEqual(store, { sg_look_evening: 'no' });
});
test('two screens: one has its own evening, the other follows the home, and both hear what is saved for the home', async (c) => {
  noon(c); const boxes = [{}, {}], subs = [], use = (i) => { store = boxes[i]; }, conn = () => ({ subscribeMessage: (cb, m) => { subs.push({ cb, m }); return Promise.resolve(() => {}); }, addEventListener() {}, removeEventListener() {} });
  const M = [T, await another()], h = [0, 1].map(() => home(null, undefined, { connection: conn(), callWS: async () => { throw { code: 'unknown_command' }; } })), k = [0, 1].map((i) => card({}, h[i], 'dark', M[i]));
  for (const i of [0, 1]) { use(i); k[i].wear(); } for (let i = 0; i < 40; i++) await null; const mine = subs.filter((s) => s.m.key === 'sg_look'); assert.equal(mine.length, 2); use(0); M[0].setScreen('', ALWAYS('focus'));
  const say = async (value) => { for (const [i, s] of mine.entries()) { use(i); s.cb({ value }); for (let n = 0; n < 40; n++) await null; } }; await say({ look: 'birch', evening: ALWAYS('neon') }); assert.deepEqual(k.map((x) => x.a['data-look']), ['focus', 'neon']);
  await say({ look: 'birch' }); assert.deepEqual(k.map((x) => x.a['data-look']), ['focus', 'birch'], 'the home has no evening any more'); await say({ look: 'terracotta', evening: { look: 'gone' } }); assert.equal(k[1].a['data-look'], 'terracotta'); use(1); M[1].setHome('');
});
test('a browser whose storage is full keeps the choice as long as the page is open, and says so', () => {
  full = true; assert.equal(T.setScreen('birch', ALWAYS('neon')), false); assert.deepEqual([T.dayFor({}), T.chosen().evening.look], ['birch', 'neon']); full = false; assert.equal(T.setScreen('birch', ALWAYS('neon')), true);
});

// ---------- pictures ----------
test('the house in the evening: its own pictures, else those of the day, and a theme that only has menus has the ordinary ones', (c) => {
  noon(c); const a = card({}, home(null)), looks = () => { a.wear(); return T.pictureLooks(a); }; T.setHome('sketch', ALWAYS('neon')); assert.deepEqual(looks(), ['neon', 'sketch'], 'the day is on paper though Neon is always dark'); T.setHome('sketch', ALWAYS('graphite')); assert.deepEqual(looks(), []);
  T.setHome('graphite', ALWAYS('focus')); assert.deepEqual(looks(), ['focus']); T.setHome('focus'); assert.deepEqual(looks(), ['focus']); T.showTheme('neon'); assert.deepEqual(looks(), ['neon', 'focus']);
});

// ---------- an automation ----------
test('an automation shows a theme for a while and nothing is kept; the choice comes back by itself, by a word or by a press', (c) => {
  noon(c); const a = card({}, home(null)); T.setScreen('birch'); a.wear(); const was = { ...store }; T.showTheme('neon', 60); assert.equal(a.a['data-look'], 'neon'); assert.deepEqual(store, was); c.mock.timers.tick(45e3); assert.equal(a.a['data-look'], 'neon'); c.mock.timers.tick(15e3); assert.equal(a.a['data-look'], 'birch'); assert.equal(heard.size, 0, 'the clock stops');
  T.showTheme('neon'); c.mock.timers.tick(48 * HOUR); assert.equal(a.a['data-look'], 'neon', 'without a time it stays'); T.showTheme(''); assert.equal(a.a['data-look'], 'birch'); T.showTheme('nonsense'); assert.equal(a.a['data-look'], 'birch');
  T.showTheme('neon'); T.setScreen('birch'); assert.equal(a.a['data-look'], 'neon', 'the same choice again is no new one'); T.setScreen('terracotta'); assert.equal(a.a['data-look'], 'terracotta', 'whoever chooses here sees it');
  T.showTheme('neon'); T.setScreen('terracotta', ALWAYS('focus')); T.showTheme('neon'); T.setScreen('terracotta', ALWAYS('sketch')); assert.equal(a.a['data-look'], 'sketch', 'also when it is only the evening');
});
test('the action has the themes that there are', () => {
  const py = readFileSync(new URL('../custom_components/windowlit/screens.py', import.meta.url), 'utf8'); assert.deepEqual([.../^THEMES = \((.*?)\)/m.exec(py)[1].matchAll(/"([\w-]+)"/g)].map((m) => m[1]), Object.keys(T.THEMES));
});
test('the screen hears the action by its name, and one without a name shows nothing', async () => {
  const S = await import(F + 'screen-actions.js'), subs = [], conn = { subscribeMessage: (cb) => { subs.push(cb); return Promise.resolve(() => {}); } }; ha = { hass: { ...home(null), connection: conn, callWS: async () => null } }; globalThis.location ??= { search: '' };
  const wait = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); }; S.choose('Kitchen'); await wait(); assert.equal(subs.length, 1); const was = { ...store };
  subs[0]({ action: 'set_theme', theme: 'neon', duration: 60 }); await wait(); assert.equal(T.lookFor({}), 'neon'); assert.equal(T.lookFor({ look: 'birch' }), 'neon'); assert.deepEqual(store, was); const real = Date.now; try { Date.now = () => real() + 61e3; assert.equal(T.lookFor({}), 'graphite', 'the time came with it'); } finally { Date.now = real; } subs[0]({ action: 'set_theme', theme: '' }); await wait(); assert.equal(T.lookFor({}), 'graphite');
  S.choose(''); subs[0]({ action: 'set_theme', theme: 'neon' }); await wait(); assert.equal(T.lookFor({}), 'graphite');
});

// ---------- the choice in Settings ----------
async function settings({ admin = false, look, h = home(null), refuse } = {}) {
  ha = { hass: h }; const said = [], writes = [], value = {}, el = document.createElement('div'); body.appendChild(el);
  C.mount({ status: (s) => said.push(s), k: { _config: { look }, isAdmin: () => admin, getAttribute: () => null, _others: async (key, f) => { if (refuse) throw { code: 'unauthorized' }; f(value); writes.push(key); } } }, el); await ticks(); return { el, said, writes, value, words: () => el.textContent.replace(/\s+/g, ' ') };
}
const ticks = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
const change = async (s, sel, o) => { const t = s.el.querySelector(sel); assert.ok(t, sel); Object.assign(t, o); t.focus(); t.dispatchEvent({ type: 'change', target: t, stopPropagation() {} }); await ticks(); };
const pick = (s, id) => change(s, `[value=${id}]`, { checked: true, name: 'tema', value: id });
test('an account that only reads chooses an evening for its own screen: by the sun, or two times, and nothing is asked of the server', async () => {
  const s = await settings(); assert.equal(s.el.querySelector('#tema-kvall'), null); await change(s, '[data-tema-kvall]', { checked: true }); assert.deepEqual(JSON.parse(store.sg_look_evening), { ...BY_SUN, look: 'focus' }); assert.equal(store.sg_look, undefined); assert.equal(s.said.at(-1), 'Saved on this screen.');
  await change(s, '#tema-kvall', { value: 'neon' }); await change(s, '#tema-nar', { value: 'clock' }); const time = s.el.querySelector('#tema-fran'); await change(s, '#tema-fran', { value: '20:30' }); assert.equal(s.el.querySelector('#tema-fran'), time, 'not drawn anew while somebody writes'); assert.deepEqual(JSON.parse(store.sg_look_evening), { look: 'neon', when: 'clock', from: '20:30', to: '07:00' });
  await change(s, '#tema-till', { value: '20:30' }); assert.equal(s.said.at(-1), 'Choose two different times.'); await change(s, '#tema-till', { value: '' }); assert.equal(JSON.parse(store.sg_look_evening).to, '07:00'); assert.match(s.words(), /By the clock at home\./);
  await pick(s, 'birch'); assert.equal(store.sg_look, 'birch'); assert.equal(JSON.parse(store.sg_look_evening).look, 'neon', 'the evening goes with it'); await change(s, '[data-tema-kvall]', { checked: false }); assert.deepEqual(store, { sg_look: 'birch' }); assert.deepEqual(s.writes, []);
});
test('Glass: A photo stays chosen and has its button, also where the browser does not open its files by itself, and a camera that cannot be used says why', async () => {
  const s = await settings({ look: undefined }); await pick(s, 'glass'); const option = (v) => s.el.querySelector(`#tema-glas option[value=${v}]`) || s.el.querySelectorAll('option').find((o) => o.getAttribute('value') === v), button = () => s.el.querySelector('[data-glas-foto]'); assert.equal(button(), null);
  assert.ok(option('camera').hasAttribute('disabled')); assert.match(s.words(), /only be used when the address of Home Assistant begins with https/);
  await change(s, '#tema-glas', { value: 'photo' }); assert.ok(option('photo').hasAttribute('selected')); assert.ok(button(), 'a button to press'); assert.match(s.said.at(-1), /Press the button/); assert.equal(store.sg_glass, undefined, 'nothing is kept before there is a photo');
  let opened = 0; s.el.querySelector('[data-glas-fil]').click = () => { opened++; }; button().click(); assert.equal(opened, 1);
  await change(s, '#tema-glas', { value: 'none' }); assert.equal(button(), null);
});
test('an administrator chooses for the home: the theme stays where it was read before, and a refusal puts everything back', async () => {
  const s = await settings({ admin: true }); await pick(s, 'birch'); assert.deepEqual(s.value, { look: 'birch' }); await change(s, '[data-tema-kvall]', { checked: true }); assert.deepEqual(s.value, { look: 'birch', evening: { ...BY_SUN, look: 'focus' } }); assert.equal(s.said.at(-1), 'Saved for every screen.'); assert.deepEqual(store, {});
  await change(s, '[data-tema-kvall]', { checked: false }); assert.deepEqual(s.value, { look: 'birch' }); T.setHome('birch', NIGHT); const no = await settings({ admin: true, refuse: true }); await change(no, '[data-tema-kvall]', { checked: false }); assert.deepEqual(T.chosen().homeEvening, NIGHT); assert.equal(no.said.at(-1), 'Only an administrator can change this.');
});
test('a screen that differs says so and can follow the home again; somebody who may not change the home is told what it has', async () => {
  T.setHome('birch', NIGHT); const s = await settings(); assert.match(s.words(), /For every screen in the home.*Birch.*Another theme in the evening.*Neon: 21:00–06:00/); assert.equal(s.el.querySelector('[data-tema-folj]'), null); await change(s, '[data-tema-kvall]', { checked: false }); assert.deepEqual(store, { sg_look_evening: 'no' });
  assert.match(s.words(), /Only this screen has this choice for the evening\. ?As the rest of the home/); s.el.querySelector('[data-tema-folj]').click(); await ticks(); assert.deepEqual(store, {}); assert.deepEqual(T.chosen().evening, NIGHT);
  await pick(s, 'terracotta'); assert.deepEqual(JSON.parse(store.sg_look_evening), NIGHT, 'the evening that was seen is still there'); await pick(s, 'birch'); assert.deepEqual(store, {}, 'as the home again');
});
test('in the evening the choice shows the theme of the day, says which one is on, and choosing does not save the wrong one', async (c) => {
  clock(c, '2026-12-27T22:00:00Z'); T.setHome('birch', NIGHT); const s = await settings({ admin: true }); assert.equal(T.lookFor({}), 'neon'); assert.ok(s.el.querySelector('[value=birch]').hasAttribute('checked')); assert.match(s.words(), /It is evening now: Neon is shown\./);
  await change(s, '[data-tema-alla]', { checked: false }); assert.deepEqual(store, {}, 'the same as the home'); await change(s, '[data-tema-alla]', { checked: true }); assert.deepEqual(s.value, { look: 'birch', evening: NIGHT });
});
test('a card with a theme in YAML has no choice of an evening, and says when an automation shows another', async () => {
  const s = await settings({ look: 'birch', admin: true }); assert.equal(s.el.querySelector('[data-tema-kvall]'), null); assert.match(s.words(), /locked in the card settings/); T.showTheme('neon', 60); assert.match(s.words(), /An automation shows Neon here now\./); s.el.querySelector('[data-tema-valt]').click(); await ticks(); assert.equal(T.shownNow(), ''); assert.equal(s.el.querySelector('[data-tema-valt]'), null); assert.deepEqual(store, {});
});
test('polar night, midnight sun, far north and no sun: the choice says which times are used', async () => {
  const now = Date.now(), D = 24 * HOUR, far = (s) => home(s, 'Europe/Stockholm', { config: { time_zone: 'Europe/Stockholm', latitude: 68 } }); T.setHome('birch', BY_SUN);
  for (const [h, text] of [[far(sun(iso(now + 20 * D), iso(now + 21 * D))), /The sun does not set at home now\./], [far(sun(iso(now + 21 * D), iso(now + 20 * D))), /The sun does not rise at home now\./], [home(null), /does not say when the sun sets/], [far(sun(iso(now + HOUR), iso(now + 9 * HOUR))), /On days when the sun does not set or does not rise/]]) { const s = await settings({ h }); assert.match(s.words(), text); assert.equal(s.el.querySelector('#tema-fran').getAttribute('value'), '21:00'); s.el.remove(); }
  const s = await settings({ h: home(sun(iso(now + HOUR), iso(now + 9 * HOUR))) }); assert.equal(s.el.querySelector('#tema-fran'), null); assert.doesNotMatch(s.words(), /these times/);
});
test('the choice says when the pictures of the house have to be drawn in the theme of the evening', async () => {
  const saved = (looks) => home(null, undefined, { callWS: async (m) => { if (m.type === 'frontend/get_system_data') return { value: m.key === 'sg_snabbkort_hus' && looks ? { format: 1, room: { looks }, filer: {} } : null }; throw { code: 'unknown_command' }; } }), says = async (looks, look = 'neon') => { T.setHome('birch', { ...BY_SUN, look }); const s = await settings({ h: saved(looks) }); await ticks(); const yes = /not drawn in \w+ yet: those of the day are shown/.test(s.words()); s.el.remove(); return yes; };
  assert.deepEqual([await says(['focus']), await says([]), await says(['neon']), await says(['focus'], 'graphite'), await says(['focus'], 'terracotta'), await says(null)], [true, true, false, false, true, false]);
});
