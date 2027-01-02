/* The house in 3D always as at night, and "Only function" for the 3D card and the screensaver: on, off, Time travel, the sun on a day, the sun in the rooms, the screensaver, and a start that fetches nothing when it is off.
   The light is worked out by the card's own _apply, with the card's own sky and the modules sun, time and sun-day as they are. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { home, kinds, body, ticks } from './dashboard-page.mjs';
// Local hours in these solar fixtures are those at the chosen coordinates.
process.env.TZ = 'Europe/Stockholm';
const store = {}; let full = false;
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (full) throw new Error('full'); store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const W = '../custom_components/windowlit/www/windowlit/', load = (f) => import(W + f);
await load('windowlit-card.js'); const Card = kinds['windowlit-card'].prototype, THREE = await load('three.module.min.js');
const N = await load('fn/night-mode.js'), Q = await load('fn/quick-model.js'), { Scen } = await load('fn/scene.js'), { default: SUN } = await load('fn/sun.js'), { default: TIME } = await load('fn/time.js'), { SunDay } = await load('fn/sun-day.js');
const { default: IMAGE } = await load('fn/image-mode.js'), IDLE = await load('fn/idle-choice.js'), { IdleCard } = await load('fn/idle-card.js'), { partOn } = await load('fn/part-on.js'), { assignTheme, themeChoice, saveTheme } = await load('fn/style.js');
const G = { lat: 59.33, lon: 18.07 }, src = (f) => readFileSync(new URL(W + f, import.meta.url), 'utf8');
const NOON = new Date(2026, 5, 21, 12).getTime(), ALL = [N.KEY, N.ONLY];
const clean = () => { for (const k of ALL) delete store[k]; full = false; saveTheme('auto'); };

/** A card in the middle of a summer day, with one lamp that is on. Everything that is not about the light is left out. */
function card({ theme = 'isDark', config = {}, weather = true } = {}) {
  const k = Object.create(Card), scene = new THREE.Scene(), no = () => {}, attr = { 'data-tema': theme, 'data-design': '2' }, saved = { weather };
  const pane = new THREE.MeshLambertMaterial(); pane.userData.baseColor = new THREE.Color(0x223344); const states = { 'sun.sun': { state: 'above_horizon', attributes: { elevation: 54, azimuth: 180 } }, 'light.a': { state: 'on', attributes: { brightness: 255 } } };
  const room = { id: 'r', light: ['light.a'] }, own = { isConnected: true, shadowRoot: null, _label: Card._label };
  for (const [n, v] of Object.entries(own)) if (n !== '_label') Object.defineProperty(k, n, { value: v, writable: true, configurable: true });
  Object.assign(k, { _config: { ...config }, _data: { entityList: { sun: 'sun.sun' }, roomGroups: [], room: [], surroundings: { geo: { north: [0, -1] } } }, _hass: { states, config: { latitude: G.lat, longitude: G.lon, components: [] }, language: 'en' }, _scen: scene, _room: [room], _allMat: [], _windowPane: [{ room, m: pane }], _lamps: [], _snow: [], _outdoor: [], _gates: [], _opening: [],
    _skyDomeCanvas: { getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true }) }, _skyDome: {}, _hemi: new THREE.HemisphereLight(), _sun: new THREE.DirectionalLight(), _moon: new THREE.DirectionalLight(), _carU: {}, _carG: {}, drawn: 0,
    _middle: () => new THREE.Vector3(), _lampLight: no, _poleVision: no, _updateChips: no, _floorColor: no, _tvMusic: no, _withoutMotion: () => true, _error: (w, e) => { throw e; }, _message: no, _ovTakeAway: no, _timeRedraw: no, _assignSeason() { this._fn.activeOnes.get('sun')?.tick(); this._apply(); }, isAdmin: () => true,
    getAttribute: (n) => attr[n] ?? null, setAttribute: (n, v) => { attr[n] = v; } });
  k._label = no; k._drawNow = () => k.drawn++; k._scen5 = new Scen(k); k._scen5.edge = no;
  const F = (k._fn = { activeOnes: new Map(), error: null, writes: 0, varde: () => saved.weather, last: () => F.locked || '', assign: async (id, v) => { if (F.fail) throw new Error('no contact'); F.writes++; assert.equal(id, 'weather'); saved.weather = v; } });
  k.set = (id, s) => { states[id] = { ...states[id], ...s }; k._apply(); }; k.sky = () => (scene.onBeforeRender(), k._night); k._apply(); return k;
}
/** The module "sun" as it is when the feature is on, and the row Time travel, closed. */
function rows(k) {
  const sun = Object.assign(Object.create(SUN), { k, g: G, sunIn() {}, drawTrack() {} }), styr = { hidden: true }, time = Object.assign(Object.create(TIME), { k, t: null, el: { styr }, sunTime0: k._sunTime });
  k._fn.activeOnes.set('sun', sun).set('time', time); k._sunReal = true; sun.tick(); return { sun, time, styr };
}
const day = (k) => k._night < 0.05 && k._sun.intensity > 1, night = (k) => k._night > 0.99 && k._sun.intensity < 0.01;
const light = (k) => JSON.stringify([k._night, k._hemi.color.getHex(), k._hemi.groundColor.getHex(), k._hemi.intensity, k._sun.intensity, k._sun.color.getHex(), k._sun.position.toArray(), k._sun.castShadow, k._moon.intensity, k._scen.fog?.color.getHex(), k._windowPane[0].m.emissiveIntensity]);
const freeze = (c, at = NOON) => c.mock.timers.enable({ apis: ['Date', 'setInterval'], now: at });
test.beforeEach(clean);

test('off is as before: the sun decides, and nothing of this is in the card', () => {
  const k = card(); assert.ok(day(k)); assert.equal(k._nightLock, undefined); assert.equal(k._nightOn, undefined); k.set('sun.sun', { attributes: { elevation: -30, azimuth: 0 } }); assert.ok(night(k)); assert.equal(N.chosen(), 'auto');
});
test('on: sky, light and windows as at night in the middle of the day, the lamps from now, and off gives the same light back', () => {
  for (const theme of ['isDark', 'bright']) {
    const k = card({ theme }), was = light(k); N.assignTime(k, 'night'); assert.equal(store[N.KEY], 'night'); assert.ok(night(k), theme); assert.equal(k._sun.castShadow, false);
    const real = card({ theme: 'isDark' }); real.set('sun.sun', { attributes: { elevation: -20, azimuth: 180 } }); assert.equal(light(k), light(real), theme + ': the same night as a real one');
    assert.ok(k._windowPane[0].m.emissiveIntensity > 1); k.set('light.a', { state: 'off' }); assert.equal(k._windowPane[0].m.emissiveIntensity, 0); assert.ok(night(k)); k.set('light.a', { state: 'on' });
    N.assignTime(k, 'auto'); assert.equal(store[N.KEY], undefined); assert.equal(light(k), was, theme); assert.equal(k._nightLock, null); assert.ok(!Object.hasOwn(k._scen5, 'bright')); assert.equal(k._scen5.bright(), theme === 'bright');
  }
});
test('the values are from now: the sun of Home Assistant is not touched, and a screen reader is told the day it is', () => {
  const k = card(), states = JSON.stringify(k._hass.states); N.connect(k); assert.ok(night(k)); assert.equal(k._elev, 54); assert.equal(JSON.stringify(k._hass.states), states); assert.equal(k._sunTime, undefined);
});
test('Time travel goes first while it is open and while another time is shown, and afterwards it is night again', (c) => {
  freeze(c); const k = card(), { time, styr } = rows(k); N.connect(k); assert.ok(night(k));
  styr.hidden = false; k._apply(); assert.ok(day(k), 'open, at now'); time.t = new Date(2026, 5, 21, 1).getTime(); time.sun(time.t); assert.ok(k._night > 0.5, 'one o\'clock last night'); time.t = new Date(2026, 5, 21, 10).getTime(); time.sun(time.t); assert.ok(day(k), 'ten this morning');
  styr.hidden = true; k._apply(); assert.ok(day(k), 'the row is closed and the house stands at ten'); time.t = null; time.sun(null); assert.ok(night(k));
  styr.hidden = false; styr.getClientRects = () => []; k._apply(); assert.ok(night(k), 'open in a panel nobody sees');
});
test('Time travel without the feature Real sun', (c) => {
  freeze(c); const k = card(), { time } = rows(k); k._fn.activeOnes.delete('sun'); k._sunExt = null; k._data.surroundings.geo = { north: [0, -1], lat: G.lat, lon: G.lon, latitude: G.lat, longitude: G.lon }; N.connect(k); assert.ok(night(k));
  time.t = NOON - 36e5; time.sun(time.t); assert.ok(day(k)); time.t = null; time.sun(null); assert.ok(night(k)); assert.equal(k._sunTime, undefined);
});
test('a row that is opened or closed without the card drawing itself is noticed, and nobody listens when it is off', (c) => {
  freeze(c);
  const eyes = []; class Eye { constructor(f) { this.f = f; this.on = []; eyes.push(this); } observe(e) { this.on.push(e); } disconnect() { this.on = []; } } const { MutationObserver: M, IntersectionObserver: I } = globalThis; Object.assign(globalThis, { MutationObserver: Eye, IntersectionObserver: Eye });
  try {
    const k = card(), { styr } = rows(k); assert.equal(eyes.length, 0); N.connect(k); assert.equal(eyes.length, 2); assert.ok(eyes.every((e) => e.on.includes(styr))); const n = k.drawn; eyes[0].f(); assert.equal(k.drawn, n, 'nothing has changed');
    styr.hidden = false; eyes[0].f(); assert.ok(day(k)); assert.ok(k.drawn > n); styr.hidden = true; eyes[1].f(); assert.ok(night(k)); assert.equal(eyes.length, 2); N.release(k); assert.ok(eyes.every((e) => !e.on.length)); assert.ok(day(k));
  } finally { Object.assign(globalThis, { MutationObserver: M, IntersectionObserver: I }); }
});
test('the sun on a day goes first, from sunrise to sunset, and afterwards it is night again', (c) => {
  freeze(c); const k = card(), { sun } = rows(k), els = {}, el = (s) => (els[s] ||= { dataset: {}, setAttribute() {}, value: '' }); N.connect(k); assert.ok(night(k));
  k._data.type = 'apartment'; const s = new SunDay(k, sun, { querySelector: el, setAttribute() {}, innerHTML: '' }, () => {}); s.choose('2026-06-21'); s.go(12 * 60); assert.ok(day(k)); s.choose('2026-12-21'); s.go(s.to); assert.ok(!night(k) && k._elev < 3, 'sunset'); s.close(); assert.ok(night(k)); assert.equal(k._elev > 50, true);
});
test('the sun in the rooms goes first as long as it can be seen', (c) => {
  freeze(c); const k = card(), { sun } = rows(k); N.connect(k); sun.sunBeamBox = { hidden: false }; sun.sunBeamOpen = true; sun.tick(); assert.ok(day(k)); sun.sunBeamBox.getClientRects = () => []; sun.tick(); assert.ok(night(k)); sun.sunBeamBox.getClientRects = undefined; sun.sunBeamOpen = false; sun.tick(); assert.ok(night(k));
});
test('the sun is not in the night sky, whoever puts it there, and is back afterwards', (c) => {
  freeze(c); const k = card(), { sun, styr } = rows(k); k._skyBodies = { vader_sol: new THREE.Sprite(), vader_mane: new THREE.Sprite() }; k._scen.add(k._skyBodies.vader_sol, k._skyBodies.vader_mane); let before = 0; k._scen.onBeforeRender = () => before++;
  k.sky(); assert.ok(sun.sp.visible && k._skyBodies.vader_sol.visible); N.connect(k); k.sky(); assert.ok(!sun.sp.visible && !k._skyBodies.vader_sol.visible && k._skyBodies.vader_mane.visible); sun.tick(); k._skyBodies.vader_sol.visible = true; k.sky(); assert.ok(!sun.sp.visible && !k._skyBodies.vader_sol.visible); assert.equal(before, 3);
  styr.hidden = false; k._apply(); k.sky(); assert.ok(sun.sp.visible && k._skyBodies.vader_sol.visible); styr.hidden = true; k._apply(); k.sky(); N.release(k); k.sky(); assert.ok(sun.sp.visible && k._skyBodies.vader_sol.visible); assert.equal(before, 6);
});
test('the screensaver shows the same night, also when a row was left open behind it', (c) => {
  freeze(c); const k = card(), { time, styr } = rows(k); N.connect(k); styr.hidden = false; k._apply(); assert.ok(day(k)); k._rest = { idling: true }; k._apply(); assert.ok(night(k)); time.sun(NOON); assert.ok(!N.otherHour({ ...k, _sunTime: null }) && N.otherHour(k), 'a clock that has been moved goes first there too'); time.sun(null); k._rest.idling = false; styr.hidden = true; k._apply(); assert.ok(night(k)); N.release(k); k._rest.idling = true; k._apply(); assert.ok(day(k));
});
test('the pictures of the house (Picture mode) are those of the night, or of the evening in a home without one', () => {
  const k = card(), at = (...ids) => IMAGE.light.call({ k, index: { light: ids.map((id) => ({ id })) } }); assert.equal(at('dag', 'skymning', 'natt'), 'dag'); N.connect(k); assert.equal(at('dag', 'skymning', 'natt'), 'natt'); assert.equal(at('dag', 'skymning'), 'skymning'); assert.equal(at('dag'), 'dag'); N.release(k); assert.equal(at('dag', 'skymning', 'natt'), 'dag');
});

// ---------- the start ----------
test('a start with the choice off asks for no new file, and with it on the file is asked for before the house', async () => {
  const text = src('windowlit-card.js'); assert.equal(text.split('night-mode.js').length - 1, 3, 'a comment, one import and its warning'); assert.doesNotMatch(text, /import [^(]*night-mode/); assert.doesNotMatch(src('fn/settings.js'), /^import [^\n]*night-mode/m); assert.doesNotMatch(src('fn/idle-choice.js') + src('fn/image-mode.js'), /import[^\n]*night-mode/);
  const start = async (chosen) => {
    if (chosen) store[N.KEY] = chosen; else delete store[N.KEY]; const k = card(), order = []; k._demohus = () => false; k._loadFailed = () => order.push('failed'); k._retrieveHouse = async () => { order.push(k._nightLock ? 'house after night' : 'house'); await ticks(20); throw new Error('stop here'); };
    k._modelRefChoice = Card._modelRefChoice; k.hasAttribute = () => false; k.shadowRoot = { querySelector: () => ({}) }; const lock = []; let v; Object.defineProperty(k, '_nightLock', { get: () => v, set: (x) => { v = x; lock.push(x); } }); await k._start(); await ticks(20); assert.equal(order.at(-1), 'failed'); return lock.length;
  };
  assert.equal(await start(null), 0); assert.equal(await start('auto'), 0); assert.equal(await start('night'), 1);
});

// ---------- "Only function" ----------
const four = (k) => { const { theme, time_of_day, weather, effects } = N.four(k); return [theme, time_of_day, weather, effects]; }, QUIET = ['isDark', 'night', false, 'off'];
test('Only function sets all four, and off gives back what was there, also after a reload', async () => {
  for (const [theme, time, weather] of [['auto', 'auto', true], ['bright', 'auto', false], ['isDark', 'auto', true], ['bright', 'night', true]]) {
    clean(); saveTheme(theme); const k = card({ weather }); N.assignTime(k, time); const was = four(k); assert.equal(N.state(k, Q).state, 'off');
    await N.assignOnly(k, Q, true); assert.deepEqual(four(k), QUIET); assert.equal(N.state(k, Q).state, 'on'); assert.ok(night(k)); assert.equal(k.getAttribute('data-tema'), 'isDark');
    const again = card({ weather: false }); again._fn = k._fn; assert.equal(N.state(again, Q).state, 'on'); await N.assignOnly(again, Q, false); assert.deepEqual(four(again), was); assert.equal(store[N.ONLY], undefined); assert.equal(N.state(again, Q).state, 'off');
  }
});
test('one part changed by hand is said, one press puts it on again, and put back by hand nothing is kept', async () => {
  const k = card(); await N.assignOnly(k, Q, true); N.assignTime(k, 'auto'); let s = N.state(k, Q); assert.deepEqual([s.state, s.rest], ['partly', ['time_of_day']]); await N.assignOnly(k, Q, true); assert.equal(N.state(k, Q).state, 'on'); await N.assignOnly(k, Q, false); assert.deepEqual(four(k), ['auto', 'auto', true, 'full']);
  await N.assignOnly(k, Q, true); N.assignTime(k, 'auto'); saveTheme('auto'); assert.equal(N.state(k, Q).state, 'partly'); await k._fn.assign('weather', true); assert.equal(N.state(k, Q).state, 'off'); assert.equal(store[N.ONLY], undefined);
});
test('a dark screen, or one without weather, has not made the choice', () => {
  saveTheme('isDark'); assert.equal(N.state(card(), Q).state, 'off'); assert.equal(N.state(card({ weather: false }), Q).state, 'off'); store[N.KEY] = 'night'; assert.equal(N.state(card(), Q).state, 'partly');
});
test('what is locked in YAML or by an administrator is left alone and said', async () => {
  const k = card({ config: { theme: 'light' } }); k._fn.locked = 'yaml'; await N.assignOnly(k, Q, true); assert.equal(k._fn.writes, 0); assert.equal(themeChoice(), 'auto'); assert.deepEqual(N.state(k, Q).rest, ['theme', 'weather']); assert.ok(night(k)); await N.assignOnly(k, Q, false); assert.equal(k._fn.writes, 0); assert.ok(day(k));
});
test('Home Assistant does not answer: nothing is changed', async () => {
  const k = card(); k._fn.fail = true; await assert.rejects(N.assignOnly(k, Q, true)); assert.deepEqual(four(k), ['auto', 'auto', true, 'full']); assert.ok(day(k)); assert.deepEqual(ALL.filter((x) => store[x]), []);
});
test('a memory that somebody has spoiled does no harm', async () => {
  for (const bad of ['{', '[]', '7', 'null', '"x"']) { clean(); store[N.ONLY] = bad; const k = card({ weather: false }); assert.deepEqual(N.before(), {}); await N.assignOnly(k, Q, false); assert.deepEqual(four(k).slice(0, 2), ['auto', 'auto']); assert.equal(store[N.ONLY], undefined); }
});
test('the screensaver leaves out rain, sky, northern lights and frost on this screen, and what is saved for all panels is back afterwards', async () => {
  const parts = ['nederbord', 'skyDome', 'norrsken', 'frost'], saved = { vila_frost: false, vila_moon: true }; let gone = false;
  const k = card({ config: { vila_sun: true } }); k._readOut = async () => { if (gone) throw new Error('away'); return saved; }; const seen = () => parts.map((p) => partOn(k._config, p, k._hass)), layer = () => IdleCard.prototype.layer.call({ k }, 'weather');
  await IDLE.apply(k); assert.deepEqual(seen(), [true, true, true, false]); assert.equal(layer(), true); const plain = JSON.stringify(k._config);
  await N.assignOnly(k, Q, true); await IDLE.apply(k); assert.deepEqual(seen(), [false, false, false, false]); assert.equal(layer(), false); assert.ok(partOn(k._config, 'weather') && partOn(k._config, 'sun') && partOn(k._config, 'moon'), 'the weather in words stays'); assert.deepEqual(saved, { vila_frost: false, vila_moon: true });
  gone = true; await N.assignOnly(k, Q, false); await IDLE.apply(k); assert.equal(JSON.stringify(k._config), plain, 'also when Home Assistant does not answer');
});

// ---------- the form ----------
async function form(k) {
  const el = document.createElement('div'); body.appendChild(el); const said = [], theme = { value: themeChoice(), disabled: false }, setting = { k, status: (t) => said.push(t), q: (s) => (s === '#fntema' ? theme : null) }; await N.mount(setting, el); const $ = (s) => el.querySelector(s);
  const change = async (t) => { for (const f of [...el.on.change]) await f({ target: t, stopPropagation() {} }); await ticks(5); }; return { el, $, said, theme, setting, change };
}
test('the form: the words of the quick card, both choices work, and the theme beside it follows', async () => {
  const k = card(), f = await form(k), text = f.el.textContent; assert.match(text, /Only function/); assert.match(text, /Time of day:/); assert.deepEqual([...f.el.querySelectorAll('option')].map((o) => o.textContent), ['Follow the sun', 'Night']); for (const l of [...f.el.querySelectorAll('label')].filter((x) => x.getAttribute('for'))) assert.ok(f.$('#' + l.getAttribute('for')));
  for (const id of ['fnonly', 'fntime']) for (const d of f.$('#' + id).getAttribute('aria-describedby').split(' ')) assert.ok(f.$('#' + d), d);
  f.$('#fntime').value = 'night'; await f.change(f.$('#fntime')); assert.ok(night(k)); assert.equal(f.said.at(-1), 'Time of day: Night.'); f.$('#fntime').value = 'auto'; await f.change(f.$('#fntime')); assert.ok(day(k)); assert.equal(f.said.at(-1), 'Time of day: Follow the sun.');
  f.$('#fnonly').checked = true; await f.change(f.$('#fnonly')); assert.ok(night(k)); assert.equal(f.theme.value, 'isDark'); assert.equal(f.said.at(-1), 'Only function on.'); assert.ok(f.$('#fnonly').hasAttribute('checked'));
  saveTheme('bright'); f.setting.nightAgain(); assert.equal(f.$('#fnonly').indeterminate, true); assert.match(f.$('#fnonly-now').textContent, /Partly on\. Set in another way: Colour theme\./);
  f.$('#fnonly').checked = false; await f.change(f.$('#fnonly')); assert.ok(day(k)); assert.equal(f.theme.value, 'auto'); assert.equal(f.said.at(-1), 'Only function off.');
});
test('the form when it cannot be saved', async (c) => {
  c.mock.method(console, 'error', () => {}); const k = card(), f = await form(k); full = true; f.$('#fntime').value = 'night'; await f.change(f.$('#fntime')); assert.match(f.said.at(-1), /Could not save/); assert.ok(day(k)); full = false;
  k._fn.fail = true; f.$('#fnonly').checked = true; await f.change(f.$('#fnonly')); assert.match(f.said.at(-1), /Could not save/); assert.ok(!f.$('#fnonly').hasAttribute('checked')); assert.ok(!f.$('#fnonly').disabled);
});
