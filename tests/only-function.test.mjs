/* "Only function": one choice that sets four settings that are there already, in the quick card and in the dashboard. On, off, partly, written by hand, and a home without a picture of the night. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { page, home, kinds, body, ticks } from './dashboard-page.mjs';
delete kinds['windowlit-quick-card'];   // the page has a stand-in for the card
globalThis.CSS ??= { escape: (s) => s }; globalThis.fetch = async () => ({ ok: false, json: async () => null });
const F = '../custom_components/windowlit/www/windowlit/fn/', Q = await import(F + 'quick-model.js'), D = await import(F + 'dashboard-editor.js'), H = await import(F + 'dashboard-home.js');
await import(F + 'quick-card.js'); await import(F + 'quick-editor.js'); const Editor = Object.values(kinds).find((K) => K.prototype._emit), Card = kinds['windowlit-quick-card'];
const T = 'custom:windowlit-quick-card', FOUR = { theme: 'isDark', image: { time_of_day: 'night', weather: false, effects: 'off' } }, copy = (o) => JSON.parse(JSON.stringify(o)), wrote = (c) => JSON.stringify(Q.toYaml(Q.normalize(c), T));

// ---------- the quick card ----------
function quick(c) { const e = Object.assign(new Editor(), { tag: 'editor' }), out = []; e.setConfig(copy(c)); body.appendChild(e); e.dispatchEvent = (ev) => { out.push(ev.detail.config); return true; }; e.hass = home({}, { language: 'en', locale: { language: 'en' } });
  const $ = (s) => e.shadowRoot.querySelector(s), set = (s, p) => { Object.assign($(s), p); e._change({ target: $(s) }); return out.at(-1); };
  return { e, $, out, tick: (checked) => set('[data-only]', { checked }), sel: (k, value) => set(`[data-sel="${k}"]`, { value }), state: () => ($('[data-only]').indeterminate ? 'partly' : $('[data-only]').hasAttribute('checked') ? 'on' : 'off') }; }
const SAVED = [{}, { theme: 'bright', image: { time_of_day: 'dusk', effects: 'low', plot: 'including' } }, { theme: 'dark' }, { title: 'Home', image: { weather: false, hide: ['car'] }, scenes: { entities: ['scene.a'] } }, { photo: false, theme: 'isDark', image: { effects: 'off', weather: false } }];

test('a saved card without the choice is written exactly as before', () => {
  assert.equal(wrote({}), `{"type":"${T}"}`); assert.equal(wrote(FOUR), JSON.stringify({ type: T, ...FOUR })); assert.equal(wrote(SAVED[1]), JSON.stringify({ type: T, theme: 'bright', image: { plot: 'including', time_of_day: 'dusk', effects: 'low' } }));
  for (const c of SAVED) { assert.doesNotMatch(wrote(c), /only_/); assert.ok(!('onlyWas' in Q.normalize(c))); }
});
test('on sets the four settings that are there, and off gives back every card as it was', () => {
  for (const c of SAVED) { const k = quick({ type: T, ...c }), was = wrote(c); const on = k.tick(true), m = Q.normalize(on);
    assert.match(on.theme, /^(isDark|dark)$/); assert.deepEqual([m.image.time, m.image.weather, m.image.effects], ['night', false, 'off']); assert.equal(k.state(), 'on');
    const again = quick(on); assert.equal(again.state(), 'on', 'the settings are opened another day'); assert.equal(JSON.stringify(again.tick(false)), was); }
});
test('one part changed by hand: partly, with what it is, and one press puts the choice on again', () => {
  const k = quick({ type: T, theme: 'bright', image: { effects: 'low' } }); k.tick(true); k.sel('time_of_day', 'day'); assert.equal(k.state(), 'partly'); assert.match(k.$('#only-help').textContent, /Partly on\. Set in another way: Time of day\./);
  assert.ok(!k.$('[data-only]').hasAttribute('checked')); k.tick(true); assert.equal(k.state(), 'on'); const off = k.tick(false); assert.deepEqual(off, { type: T, theme: 'bright', image: { time_of_day: 'day', effects: 'low' } }, 'what was changed by hand is what one had');
});
test('put back by hand, part by part, there is nothing left of the choice and nothing is remembered', () => {
  const k = quick({ type: T }); k.tick(true); k.sel('theme', 'auto'); k.sel('time_of_day', 'auto'); k.sel('effects', 'full'); assert.equal(k.state(), 'partly'); assert.ok(k.out.at(-1).only_function_before);
  k.$('[data-pic="weather"]').checked = true; k.e._change({ target: k.$('[data-pic="weather"]') }); assert.deepEqual(k.out.at(-1), { type: T }); assert.equal(k.state(), 'off');
});
test('written by hand: the four make it on, some of them partly, and a dark card is only a dark card', () => {
  const st = (c) => Q.quickOnly(Q.normalize(c)).state; assert.equal(st(FOUR), 'on'); assert.equal(st({ ...FOUR, theme: 'dark' }), 'on'); assert.equal(st({ ...FOUR, theme: 'light' }), 'partly');
  assert.equal(st({ theme: 'dark' }), 'off'); assert.equal(st({ image: { time_of_day: 'night' } }), 'off'); assert.equal(st({ theme: 'dark', image: { time_of_day: 'night' } }), 'partly'); assert.equal(st({}), 'off');
  const k = quick({ type: T, ...FOUR }); assert.equal(k.state(), 'on'); k.sel('theme', 'bright'); assert.equal(k.state(), 'partly'); k.tick(true); assert.deepEqual(k.tick(false), { type: T, theme: 'bright' });
  assert.deepEqual(quick({ type: T, ...FOUR }).tick(false), { type: T }, 'nothing is known of what was before: the card as it is from the start');
});
test('a memory that somebody has spoiled does no harm', () => {
  for (const bad of [5, 'x', [], null, { theme: {}, time_of_day: 'noon', weather: 'x', effects: 7 }]) { const k = quick({ type: T, ...FOUR, only_function_before: bad }); assert.equal(k.state(), 'on'); const c = k.tick(false); assert.deepEqual(c, { type: T }); }
});
test('the whole card reset, and undone, keeps the choice and its memory', () => {
  const k = quick({ type: T, theme: 'bright' }), on = k.tick(true); k.e._doReset('all'); assert.deepEqual(k.out.at(-1), { type: T }); assert.equal(k.state(), 'off'); k.e._click({ target: { closest: () => ({ dataset: { undo: '1' } }) } }); assert.deepEqual(k.out.at(-1), on); clearTimeout(k.e._undoT);
});
test('a theme written as dark is shown as dark in the list', () => { const l = quick({ type: T, theme: 'dark' }).$('[data-sel="theme"]').innerHTML ?? ''; const o = quick({ type: T, theme: 'dark' }).e.shadowRoot.querySelectorAll('[data-sel="theme"] option').filter((x) => x.hasAttribute('selected')); assert.deepEqual(o.map((x) => x.getAttribute('value')), ['isDark'], l); });

// ---------- the dashboard ----------
const DASH = [{}, { theme: 'light', far: true }, { house: { image: { time_of_day: 'dusk', weather: true, effects: 'full', plot: 'including' }, title: 'x' } }, { theme: 'dark', locks: ['lock.a'] }, { house: { image: { weather: true } }, theme: 'light' }];
async function dash(c) { const e = Object.assign(new D.DashboardEditor(), { tag: 'editor' }), out = []; e.setConfig(copy(c)); body.appendChild(e); e.dispatchEvent = (ev) => { out.push(ev.detail.config); return true; }; e.hass = home(); await ticks(5);
  const $ = (k) => e.shadowRoot.querySelectorAll('[data-k]').find((x) => x.dataset.k === k), fire = (k) => { $(k).dispatchEvent({ type: 'change', target: $(k) }); return out.at(-1); };
  return { e, $, out, tick: (v) => { $('only').checked = v; return fire('only'); }, sel: (k, v) => { $(k).value = v; return fire(k); }, state: () => ($('only').indeterminate ? 'partly' : $('only').checked ? 'on' : 'off'), said: () => e.shadowRoot.querySelector('#only-now') }; }
const shown = (c) => { const h = H.houseConfig(c), m = Q.normalize(h); return [h.theme, m.image.time, m.image.weather, m.image.effects]; };

test('the dashboard: on is dark, night, no weather and no effects, and off is the settings as they were', async () => {
  for (const c of DASH) { const k = await dash(c), on = k.tick(true); assert.deepEqual(shown(on), ['dark', 'night', false, 'off'], JSON.stringify(on)); assert.equal(k.state(), 'on');
    const again = await dash(on); assert.equal(again.state(), 'on'); assert.equal(JSON.stringify(again.tick(false)), JSON.stringify(c)); assert.equal(again.state(), 'off'); }
});
test('the dashboard: a part changed by hand, written by hand, and a dashboard that is only dark', async () => {
  const k = await dash({}); k.tick(true); k.sel('time', 'dusk'); assert.equal(k.state(), 'partly'); assert.equal(k.said().textContent, 'Partly on. Set in another way: Time of day.'); assert.equal(k.said().hidden, false);
  k.sel('theme', ''); assert.equal(k.state(), 'off'); assert.deepEqual(k.out.at(-1), { house: { image: { time_of_day: 'dusk' } } }); assert.equal(k.said().hidden, true);
  const hand = await dash({ theme: 'dark', house: { image: { time_of_day: 'night' } } }); assert.equal(hand.state(), 'on'); hand.sel('theme', 'light'); assert.equal(hand.state(), 'partly'); hand.tick(true); assert.deepEqual(hand.tick(false), { theme: 'light' });
  assert.equal((await dash({ theme: 'dark' })).state(), 'off'); assert.equal((await dash({ house: { image: { weather: true } }, theme: 'dark' })).state(), 'off');
});
test('the time of the picture has the words of the quick card, and nothing is written when it follows the sun', async () => {
  const k = await dash({ house: { title: 'x' } }), q = quick({ type: T }), words = (el) => el.querySelectorAll('option').map((o) => [o.getAttribute('value'), o.textContent]); assert.deepEqual(words(k.$('time')), words(q.$('[data-sel="time_of_day"]'))); assert.equal(words(k.$('time')).length, 5);
  assert.equal(k.$('time').value, 'auto'); assert.deepEqual(k.sel('time', 'evening'), { house: { title: 'x', image: { time_of_day: 'evening' } } }); assert.deepEqual(k.sel('time', 'auto'), { house: { title: 'x' } });
  const s = Object.freeze({ house: Object.freeze({ image: Object.freeze({ plot: 'without' }) }) }); D.setDashOnly(s, true); assert.deepEqual(s, { house: { image: { plot: 'without' } } }, 'the settings it was given are never changed');
});
test('a choice elsewhere leaves the settings as they are, and the house follows the theme of the dashboard', () => {
  const c = { theme: 'dark', locks: ['lock.a'] }; assert.equal(D.keepDashOnly({ theme: 'dark' }, c), c); assert.ok(!('theme' in H.houseConfig({}))); assert.ok(!('theme' in H.houseConfig({ theme: 'x' }))); assert.equal(H.houseConfig({ theme: 'light', house: { theme: 'isDark' } }).theme, 'isDark');
});

// ---------- the card itself ----------
const ROOM = { format: 1, modelRef: 'a', image: { width: 1920, height: 1080 }, room: [{ id: 'kitchen', nameLabel: 'Kitchen', light: ['light.k'], lamps: [], poly: [[.1, .1], [.5, .1], [.5, .5], [.1, .5]], box: [.1, .1, .5, .5], surface: .16, mask: 'mask-kitchen.webp' }] };
const STATES = { 'sun.sun': ['above_horizon', { elevation: 30 }], 'light.k': ['on', { brightness: 200 }], 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'binary_sensor.door': ['on', { device_class: 'door', friendly_name: 'Terrace door' }], 'alarm_control_panel.home': ['triggered', { friendly_name: 'Alarm' }], 'weather.home': ['rainy', { temperature: 7 }] };
/** The card in the middle of a rainy day, with the pictures that are given. */
async function card(c, files) {
  body.replaceChildren(); const k = Object.assign(new Card(), { tag: 'quick' }); k.setConfig({ type: T, ...copy(c) }); body.appendChild(k); clearInterval(k._tick);
  k._sds = { hus: { set: 'hus', room: ROOM, alt: null, t: Date.now(), stamp: 'x', url: new Map(files.map((f) => [`snabbkort-hus-${f}-960.webp`, `/p/${f}.webp`])) } }; k._sdP = Promise.resolve(); k._photoOk = true; k._followSets = () => {}; k._build();
  k.hass = home(STATES, { language: 'en', locale: { language: 'en', time_format: '24' } }); await ticks(10); k._about(); await ticks(30); return k;
}
const FULL = ['dag', 'kvall-av', 'kvall-pa', 'natt'], ground = (k) => k.shadowRoot.querySelector('img.grund').src, text = (k) => k.shadowRoot.querySelector('ul.status').textContent;

test('the picture is the night at noon, and what is lit, open and wrong is said as before', async () => {
  const day = await card({}, FULL), said = text(day), pills = day.shadowRoot.querySelector('.sk-ov.top').textContent + day.shadowRoot.querySelector('.sk-ov.bot').textContent, first = ground(day), wx = day.shadowRoot.querySelector('.s-weather').textContent; assert.equal(first, '/p/dag.webp'); assert.match(said, /Terrace door|open/i);
  const k = await card(FOUR, FULL); assert.equal(ground(k), '/p/natt.webp'); assert.equal(k.getAttribute('data-tema'), 'isDark'); assert.equal(text(k), said); assert.equal(k.shadowRoot.querySelector('.sk-ov.top').textContent + k.shadowRoot.querySelector('.sk-ov.bot').textContent, pills);
  assert.equal(k.shadowRoot.querySelector('.s-weather').textContent, wx); assert.match(wx, /7 °/); assert.equal(k.shadowRoot.querySelector('.wxl').childNodes.length, 0, 'no weather in the picture'); const lit = k.shadowRoot.querySelectorAll('.ljus img.lj'); assert.deepEqual(lit.map((x) => x.src), ['/p/kvall-pa.webp', '/p/kvall-pa.webp'], 'the lit room shines in the night: a little over its floor, and the light of its lamp');
});
test('a home whose saved pictures have no night shows its evening, and never an empty frame', async () => {
  const k = await card(FOUR, ['dag', 'kvall-av', 'kvall-pa']); assert.equal(ground(k), '/p/kvall-av.webp'); assert.ok(!k.shadowRoot.querySelector('.bild').classList.contains('utan'));
});
