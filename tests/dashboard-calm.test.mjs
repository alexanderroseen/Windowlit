// "Everything is calm" is a promise. These try to make the dashboard give it, on any tab, when it is not true.
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { page, home, later, ticks, clean, count, ROOMS, NOW, AT } from './dashboard-page.mjs';
const FN = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), get = (f) => import(FN.href + f);
const S = await get('dashboard-state.js'), H = await get('dashboard-home.js'), R = await get('dashboard-rooms.js'), L = await get('dashboard-lighting.js'), M = await get('dashboard-more.js'), D = await get('dashboard-lamps.js'), HS = await get('home-status.js');
afterEach(clean);
const now = (over, c = {}, o = {}) => S.homeNow(home(over), c, { now: NOW, ...o }), calm = (r) => /calm|Nothing to take care/.test(r.title), smoke = (s) => ({ 'binary_sensor.smoke': [s, { device_class: 'smoke', friendly_name: 'Smoke alarm' }] });
const TABS = ['', '#rooms', '#lighting', '#more'], CALM = /Everything is calm|The rest is calm|Nothing to take care|Locked and closed|No alarm/, KINDS = ['smoke', 'gas', 'moisture', 'carbon_monoxide', 'heat', 'safety'];

test('no alarm that is silent or going off is calm, whatever kind it is', () => {
  for (const k of KINDS) for (const s of ['unavailable', 'unknown', 'on']) { const r = now({ ['binary_sensor.x']: [s, { device_class: k, friendly_name: 'X' }] }); assert.ok(!calm(r), `${k} ${s}: ${r.title}`); assert.match(r.title, /X/); }
  for (const s of ['unavailable', 'unknown', 'triggered']) assert.ok(!calm(now({ 'alarm_control_panel.a': [s] })), s);
  for (const s of ['disarmed', 'armed_away']) assert.ok(calm(now({ 'alarm_control_panel.a': [s] })), s);
});

test('every tab tells about an alarm that is silent or going off, in the menu and with words, and none of them calls the home calm', async () => {
  for (const s of ['unavailable', 'on']) for (const tab of TABS) {
    const k = await page(home(smoke(s)), {}, tab), nav = k.text('nav'); assert.match(nav, s === 'on' ? /Alarm: Smoke alarm/ : /Smoke alarm is not responding/, tab); assert.equal(k.shadowRoot.querySelectorAll('nav .count.alert').length, 1);
    assert.equal(k.$('nav .count').getAttribute('aria-hidden'), 'true', 'the number is told in words beside it'); assert.ok(!CALM.test(k.text('main')), `${tab} ${s}: ${k.text('main')}`); clean(); await ticks();
  }
  const k = await page(home(), {}, '#more'); assert.equal(k.$('nav .count'), null, 'nothing is marked when all is well'); assert.match(k.text('main'), /Locked and closed/);
});

test('a new alarm brings the page to Home once; after that the bar at the top says that it goes on', async () => {
  const h = home(), k = await page(h, {}, '#lighting'); assert.equal(k.tab, 'lighting'); await k.next(later(h, smoke('on'))); assert.equal(k.tab, 'home'); assert.match(k.text('.head'), /Alarm: Smoke alarm/); assert.equal(k.$('.top button'), null);
  k.go('rooms'); await ticks(); assert.equal(k.tab, 'rooms', 'who wants to light a room may do that'); assert.match(k.text('.top'), /Alarm: Smoke alarm/);
  await k.next(later(k.hass, { 'light.k1': ['on'] })); assert.equal(k.tab, 'rooms'); k.$('.top button').click(); assert.equal(k.tab, 'home');
  k.go('rooms'); await k.next(later(k.hass, { 'binary_sensor.leak': ['on', { device_class: 'moisture', friendly_name: 'Leak' }] })); assert.equal(k.tab, 'home', 'another alarm is new');
  k.go('rooms'); await k.next(later(k.hass, { ...smoke('off'), 'binary_sensor.leak': null })); assert.equal(k.text('.top'), ''); await k.next(later(k.hass, smoke('on'))); assert.equal(k.tab, 'home', 'the same one again, later, is new as well');
  k.remove(); await ticks(); const k2 = await page(home(smoke('on')), {}, '#more'); assert.equal(k2.tab, 'more', 'Home Assistant builds a new card on the way back from another view: not thrown out again');
});

test('Security in More counts the alarms, also when the setting names only locks', () => {
  const say = (over, row = { state: 'security' }) => { const h = home(over), r = M.groupsOf(h, { groups: [{ rows: [row] }] })[0].rows[0]; return M.stateOf(h, r, NOW); };
  assert.equal(say({}).value, 'Locked and closed'); assert.deepEqual(say(smoke('unavailable')), { value: '1 not responding', alert: true }); assert.equal(say(smoke('on')).value, 'Alarm: Smoke alarm');
  assert.equal(say(smoke('unavailable'), { state: 'security', entity: 'lock.front' }).value, '1 not responding'); assert.equal(say(smoke('unavailable'), { entity: 'lock.front' }).value, 'Locked', 'a row about one lock is about that lock');
  assert.equal(say({}, { entity: 'binary_sensor.smoke' }).value, 'No alarm'); assert.equal(say(smoke('unavailable'), { entity: 'binary_sensor.smoke' }).alert, true); assert.equal(say({ 'alarm_control_panel.a': ['armed_home'] }, { entity: 'alarm_control_panel.a' }).value, 'No alarm');
});

test('the quick card does not say "Nothing needs you" while an alarm is silent, but waits out a restart', () => {
  const need = (min, over = {}) => HS.homeStatus(home({ 'binary_sensor.smoke': ['unavailable', { device_class: 'smoke', friendly_name: 'Smoke alarm' }, new Date(NOW - min * 6e4).toISOString()], 'binary_sensor.leak': ['off', { device_class: 'moisture' }], ...over }), {}, NOW).find((s) => s.id === 'need');
  assert.equal(need(16).text, 'Smoke alarm is not responding'); assert.equal(need(16).mute, 1); assert.equal(need(5).text, 'Nothing needs you');
});

test('"The rest is calm" is not said beside an alarm, whether it goes off or is silent: the locks and doors are told one by one', () => {
  const said = (over) => { const h = home(over); return H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 0); }, open = { 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] };
  assert.match(said(open), /The rest is calm/); for (const x of [said(smoke('on')), said({ ...open, ...smoke('unavailable') })]) { assert.ok(!/The rest is calm/.test(x)); assert.match(x, /Front door.*Locked/); }
});

test('an alarm that went off and then fell silent says so', () => {
  const o = { last: new Map([['binary_sensor.smoke', { state: 'on', at: Date.parse(AT) }]]) }, r = now({ ...smoke('unavailable'), 'binary_sensor.a': ['unavailable', { device_class: 'gas' }] }, {}, o); assert.equal(r.urgent[0].ent, 'binary_sensor.smoke', 'it goes before one that was just silent'); assert.match(r.urgent[0].text, /Gave an alarm 21:40, then stopped answering/);
  assert.equal(now(smoke('unavailable'), {}, { last: new Map([['binary_sensor.smoke', { state: 'off', at: Date.parse(AT) }]]) }).urgent[0].text, 'No answer since 21:40');
});

test('Home Assistant is starting: nothing is promised and nothing is called silent, on any tab, but an alarm is told', async () => {
  const conf = { config: { state: 'STARTING' } }, dead = { 'lock.front': ['unavailable', { friendly_name: 'Front door' }], 'light.k1': ['unavailable'] };
  for (const tab of TABS) { const k = await page(home(dead, conf), {}, tab), x = k.text('.dash'); assert.match(x, /Home Assistant is starting/, tab); assert.ok(!CALM.test(x) && !/The lock is not/.test(x), x); assert.equal(k.$('nav .count'), null); clean(); await ticks(); }
  const h = home({ ...dead, ...smoke('on') }, conf); assert.match(S.homeNow(h, {}, { now: NOW }).title, /Alarm: Smoke/); assert.match(S.homeNow(home({ 'lock.front': ['unlocked', { friendly_name: 'Front door' }] }, conf), {}, { now: NOW }).urgent[0].title, /Front door is unlocked/);
  for (const state of ['RUNNING', undefined]) assert.equal(S.starting({ config: { state } }), false);
});

test('should the message that it has started be lost, Home Assistant is asked', async (c) => {
  let asked = 0; const h = home({}, { config: { state: 'STARTING' }, callWS: async (m) => { if (m.type === 'get_config') { asked++; return { state: asked > 1 ? 'RUNNING' : 'STARTING' }; } return null; } });
  c.mock.timers.enable({ apis: ['setTimeout'] }); const k = await page(h); assert.match(k.text('.head'), /starting/); c.mock.timers.tick(10e3); await ticks(); assert.match(k.text('.head'), /starting/); c.mock.timers.tick(10e3); await ticks(); assert.equal(asked, 2); assert.match(k.text('.head'), /Everything is calm/);
});

test('a lock, a door or an alarm that disappears from Home Assistant has not answered, on Home and in More', async () => {
  for (const [e, name] of [['lock.front', 'Front door'], ['binary_sensor.d', 'Terrace door'], ['binary_sensor.smoke', 'Smoke alarm']]) {
    const h = home({ 'lock.b': ['locked'], 'binary_sensor.e': ['off', { device_class: 'door' }] }), k = await page(h); assert.match(k.text('.head'), /calm/); await k.next(later(h, { [e]: null })); assert.ok(!CALM.test(k.text('.head')), e); assert.match(k.text('.state'), new RegExp(name));
    k.go('more'); await ticks(); assert.match(k.text('.mer'), /1 not responding/, e); k.go('home'); await k.next(later(k.hass, { [e]: [h.states[e].state, h.states[e].attributes] })); assert.match(k.text('.head'), /calm/, e + ' is back'); clean(); await ticks();
  }
});

test('a group of doors where one is silent, and a sensor that says whether a lock is locked', () => {
  const g = { 'binary_sensor.all': ['off', { device_class: 'door', entity_id: ['binary_sensor.d', 'binary_sensor.b'] }], 'binary_sensor.b': ['unavailable', { device_class: 'door', friendly_name: 'Back' }] }, c = { openings: ['binary_sensor.all'] }, f = new S.Few(c);
  assert.equal(S.homeNow(f.take(home(g), NOW).h, c, { now: NOW }).title, 'Back is not responding'); assert.ok(calm(now({ ...g, 'binary_sensor.b': ['off', { device_class: 'door' }] }, c)));
  const bolt = (s) => now({ 'binary_sensor.bolt': [s, { device_class: 'lock', friendly_name: 'Bolt' }] }); assert.equal(bolt('on').title, 'Bolt is unlocked'); assert.equal(bolt('on').urgent[0].button, null, 'a sensor cannot lock'); assert.ok(calm(bolt('off'))); assert.equal(bolt('unknown').title, 'The lock is not responding');
});

test('after a restart no time is said, and the times are back for what has happened since', () => {
  const many = Object.fromEntries(['a', 'b', 'c', 'e', 'f'].map((x) => ['sensor.' + x, ['1']])), door = (at) => home({ ...many, 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }, at] }), text = (h) => { const f = new S.Few({}).take(h, NOW); return S.homeNow(f.h, {}, { now: NOW, start: f.start }).urgent[0].text; };
  assert.equal(text(door(AT)), 'Open'); assert.equal(text(door(new Date(Date.parse(AT) + 6e5).toISOString())), 'Open since 21:50');
});

test('a sensor that came back after a gap has not been opened then: the recorder says when, and until it has answered no time is said', async () => {
  const ago = (m) => new Date(Date.now() - m * 6e4), at = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), h = home({ 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }, ago(3).toISOString()] }), ask = h.callWS, row = (s, m) => ({ s, lu: ago(m) / 1000 });
  let give; h.callWS = (m) => (m.type === 'history/history_during_period' && m.entity_ids.includes('binary_sensor.d') ? new Promise((r) => { give = () => r({ 'binary_sensor.d': [row('off', 900), row('on', 20), row('unavailable', 5), row('on', 3)] }); }) : ask(m));
  const k = await page(h); await ticks(); assert.match(k.text('.state'), /Terrace door/); assert.doesNotMatch(k.text('.state'), /since/); give(); await ticks(); await ticks();
  assert.match(k.text('.state'), new RegExp('Open since (yesterday )?' + at(ago(20)))); clean(); await ticks();
});

test('what does not answer is told also when it does not take the calm away', () => {
  const c = { chores: ['input_boolean.a', 'input_boolean.b'], bins: { entity: 'calendar.bins', name: 'Bins' }, parcels: 'sensor.p', silent: { entity: 'sensor.q', name: 'The counter' } }, r = now({ 'input_boolean.a': ['off'], 'calendar.bins': ['unavailable'], 'sensor.p': ['unknown'] }, c);
  assert.deepEqual(r.extra.map((x) => `${x.name}: ${x.value}`), ['Bins: Not responding', 'Parcels: Not responding', 'To do: 1 not responding']); assert.equal(r.tasks, null); assert.match(r.under, /The counter is not responding/);
  assert.match(H.tilesHtml(home({ 'media_player.a': ['unavailable'], 'media_player.b': ['off'] }), { media: ['media_player.a', 'media_player.b'] }, NOW), /Nothing is playing/); assert.match(H.tilesHtml(home({ 'media_player.a': ['unavailable'] }), { media: ['media_player.a'] }, NOW), /Not responding/);
});

test('the lamps are counted in one way: "All off" only when every lamp has answered', async () => {
  const words = (over, o = {}) => { const h = home(over, o.more), out = new Set(o.out || []); return D.lampWords(h, D.lampSum(h, D.rows(h, ROOMS, out), out), true); }, off = { 'light.k1': ['off'], 'light.k2': ['off'], 'light.b1': ['off'] };
  assert.equal(words(off), 'All off'); assert.equal(words({ ...off, 'light.k1': ['unavailable'] }), '1 not responding'); assert.equal(words({ ...off, 'light.k1': ['on'], 'light.k2': ['unknown'] }), '1 on, 1 not responding'); assert.equal(words({ ...off, 'light.y': ['on'] }, { out: ['light.y'] }), 'Off indoors, 1 outside'); assert.equal(words({ ...off, 'light.z': ['on'] }), 'Off indoors, 1 elsewhere');
  const more = { entities: { 'light.led': { entity_category: 'config' }, 'light.h': { hidden: true } } }; assert.equal(words({ ...off, 'light.led': ['on'], 'light.h': ['on'], 'light.group': ['on', { entity_id: ['light.k1'] }] }, { more }), 'All off', 'an indicator, a hidden lamp and a group are not lamps of their own');
  const h = home({ ...off, 'light.k1': ['on'], 'light.b1': ['unavailable'], 'light.z': ['on'] }), k = await page(h); assert.match(k.text('.state'), /1 on, 1 elsewhere, 1 not responding/); k.go('lighting'); for (let i = 0; i < 50 && !k.$('.lights .rooms-l li'); i++) await ticks(5); assert.match(k.text('.lights .rooms-h'), /1 light on, 1 elsewhere, 1 not responding/);
});

const lamp = (s) => [s, { supported_color_modes: ['onoff'] }], screen = (over) => { const o = { h: home(over), said: [] }; o.S = new R.RoomList({ hass: () => o.h, lost: () => !!o.lost, say: (text, undo) => o.said.push({ text, undo }), redraw() {} }); o.read = () => o.S.read(o.h, ROOMS); o.read(); return o; };
test('Turn everything off: the rooms still lit are named, with time to undo, and not those someone has lit since', (c) => {
  const on = { 'light.k1': lamp('on'), 'light.k2': lamp('on'), 'light.b1': lamp('on') }; c.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  const o = screen(on); o.S.allOff(); o.h = later(o.h, { 'light.k1': lamp('off') }); o.read(); c.mock.timers.tick(8e3); assert.equal(o.said.at(-1).text, 'Still lit: Bathroom and Kitchen'); assert.equal(o.said.at(-1).undo.ms, R.UNDO_MS); o.S.closed();
  const p = screen(on); p.S.allOff(); p.h = later(p.h, { 'light.k1': lamp('off'), 'light.k2': lamp('off'), 'light.b1': lamp('unavailable') }); p.read(); p.S.toggle('kitchen'); p.h = later(p.h, { 'light.k1': lamp('on'), 'light.k2': lamp('on') }); p.read(); c.mock.timers.tick(9e3); assert.equal(p.said.length, 1, p.said.map((x) => x.text).join()); p.S.closed();
  const q = screen(on); q.S.allOff(); q.said[0].undo.run(); c.mock.timers.tick(9e3); assert.equal(q.said.length, 1, 'undone: they are meant to be lit'); q.S.closed();
});

test('pause means pause, and play means play', async () => {
  const pl = (s) => ({ 'media_player.a': [s, { supported_features: 16385, media_title: 'Song' }] }), h = home(pl('playing')), k = await page(h, { media: ['media_player.a'] }), b = () => k.$('[data-act=play]'); b().click(); b().click(); assert.deepEqual(h.calls.map((x) => x[1]), ['media_pause']); await k.next(later(h, pl('paused'))); b().click(); assert.deepEqual(h.calls.map((x) => x[1]), ['media_pause', 'media_play']);
});

test('the camera: every ten seconds while someone is there, once a minute when the wall is alone, and at once after a touch it goes on', async (c) => {
  const h = home({ 'camera.d': ['idle', { entity_picture: '/c?x=1' }] }), k = await page(h, { camera: 'camera.d' }), v = k._views.home; v.hide(); count.images.length = 0; c.mock.timers.enable({ apis: ['setInterval', 'Date'] }); v.snapping = false; v.show();
  const run = (min) => { let n = 0; for (let i = 0; i < min * 6; i++) { c.mock.timers.tick(10e3); while (count.images.length) { n++; count.images.shift().onload(); } } return n; }; assert.ok(run(5) >= 29); const alone = run(60); assert.ok(alone >= 50 && alone <= 62, String(alone)); k.dispatchEvent({ type: 'pointerdown', target: k }); assert.ok(run(4) >= 23); v.hide(); c.mock.timers.reset();
});

test('More is drawn again when something it shows has changed, also inside a group, and not otherwise', async () => {
  const h = home({ 'sensor.w': ['1'], 'binary_sensor.g': ['off', { device_class: 'door', entity_id: ['cover.m'] }], 'cover.m': ['closed'] }, { entities: { 'sensor.w': { device_id: 'x' } } }), k = await page(h, {}, '#more'), v = k._views.more; let n = 0; const plan = v.plan.bind(v); v.plan = (...a) => { n++; return plan(...a); };
  await k.next(later(k.hass, { 'sensor.w': ['2'] })); assert.equal(n, 0); await k.next(later(k.hass, { 'cover.m': ['unavailable'] })); assert.equal(n, 1); assert.match(k.text('.mer'), /1 not responding/); await k.next(later(k.hass, { 'sensor.w': ['unavailable'] })); assert.equal(n, 2);
});

test('a tab that is fetched says so, and a view that did not come leaves a button behind', async () => {
  const k = await page(home()); k.go('rooms'); assert.match(k.text('main'), /Loading/); for (let i = 0; i < 50 && k.$('.wait.tab'); i++) await ticks(5); assert.equal(k.$('.wait.tab'), null); Object.values(k._views).forEach((v) => v.hide?.()); k._views = {}; k._loading = { more: Promise.resolve() }; k.tab = ''; k.go('more'); k._noView('more'); assert.match(k.text('.wait.tab'), /could not be loaded/); assert.equal(k.$('.wait.tab button').textContent, 'Try again');
});

test('without contact pictures and icons are dimmed, never text', () => {
  const css = ['card', 'home', 'rooms', 'lighting', 'more'].map((f) => readFileSync(new URL(`dashboard-${f}.js`, FN), 'utf8')).join('\n'), rules = [...css.matchAll(/([^{}\n]*\.lost[^{}\n]*)\{[^}]*opacity:([\d.]+)/g)]; assert.ok(rules.length > 1);
  for (const [, sel] of rules) for (const s of sel.split(',')) if (s.includes('.lost')) assert.match(s.trim(), /(\.house|img|svg|\.sg-i|\.sw|\.dim)$/, s);
});

const N = await get('dashboard-names.js');
const reg = (over, of, devices) => Object.assign(home(over), { entities: Object.fromEntries(Object.entries(of).map(([e, d]) => [e, { entity_id: e, ...(typeof d === 'string' ? { device_id: d } : d) }])), devices });
test('a device is called by its own name when that says enough, and by the whole name when it does not', () => {
  const s = (c, n, v = 'off') => [v, { device_class: c, friendly_name: n }];
  const h = reg({ 'binary_sensor.smoke': s('smoke', 'Alarm garage Smoke', 'unavailable'), 'sensor.batt': s('battery', 'Alarm garage Battery', '9'), 'binary_sensor.d': s('door', 'Hall sensor Contact'), 'binary_sensor.own': s('door', 'Bedroom door'), 'binary_sensor.c1': s('door', 'Car Left door'), 'binary_sensor.c2': s('window', 'Car Roof'), 'binary_sensor.hex': s('smoke', '0xa4c13817ba7dd800 Smoke'), 'binary_sensor.near': s('door', 'Hallway Contact'), 'switch.s': ['on', { friendly_name: 'Alarm garage Test' }], 'binary_sensor.free': s('smoke', 'Loose Smoke'), 'event.b': ['unknown', { friendly_name: '0xa4c13817ba7dd800 Action' }], 'binary_sensor.r': s('door', 'New name Contact') },
    { 'binary_sensor.smoke': 'a', 'sensor.batt': 'a', 'switch.s': 'a', 'binary_sensor.d': 'h', 'binary_sensor.own': 'b', 'binary_sensor.c1': 'c', 'binary_sensor.c2': 'c', 'binary_sensor.hex': 'x', 'event.b': 'x', 'binary_sensor.near': 'n', 'binary_sensor.free': {}, 'binary_sensor.r': 'r' }, { a: { name: 'Alarm garage' }, h: { name: 'Hall sensor' }, b: { name: 'Sensor 7' }, c: { name: 'Car' }, x: { name: '0xa4c13817ba7dd800' }, n: { name: 'Hall' }, r: { name: 'Old', name_by_user: 'New name' } });
  const want = { 'binary_sensor.smoke': 'Alarm garage', 'sensor.batt': 'Alarm garage', 'binary_sensor.d': 'Hall sensor', 'binary_sensor.own': 'Bedroom door', 'binary_sensor.c1': 'Car Left door', 'binary_sensor.c2': 'Car Roof', 'binary_sensor.hex': '0xa4c13817ba7dd800 Smoke', 'binary_sensor.near': 'Hallway Contact', 'switch.s': 'Alarm garage Test', 'binary_sensor.free': 'Loose Smoke', 'event.b': '0xa4c13817ba7dd800', 'binary_sensor.r': 'New name' };
  for (const [e, n] of Object.entries(want)) assert.equal(N.deviceLabel(h, e), n, e);
  assert.deepEqual([...N.labels(h, [{ entity: 'binary_sensor.smoke' }, { entity: 'sensor.batt' }, { entity: 'binary_sensor.d', name: 'Hall' }]).values()], ['Alarm garage Smoke', 'Alarm garage Battery', 'Hall'], 'two that would be called the same keep their own names');
  assert.equal(N.deviceLabel({ states: {} }, 'lock.front_door'), 'front door');
});
test('the headline, the row, the menu and the battery say the device, not its sensor', async () => {
  const smokes = (v, b) => reg({ 'binary_sensor.smoke': [v, { device_class: 'smoke', friendly_name: 'Alarm garage Smoke' }], 'sensor.batt': [b, { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Alarm garage Battery' }], 'sensor.t': ['9', { device_class: 'battery', unit_of_measurement: '%', friendly_name: 'Thermometer Battery level' }] }, { 'binary_sensor.smoke': 'a', 'sensor.batt': 'a', 'sensor.t': 't' }, { a: { name: 'Alarm garage' }, t: { name: 'Thermometer' } });
  const r = S.homeNow(smokes('unavailable', '80'), {}, { now: NOW }), row = r.urgent.find((x) => x.kind === 'alarm'); assert.equal(r.title, 'Alarm garage is not responding'); assert.equal(row.name, 'Alarm garage');
  assert.equal(S.homeNow(smokes('off', '80'), {}, { now: NOW }).tasks.name, 'Thermometer'); assert.ok(S.homeNow(smokes('off', '7'), {}, { now: NOW }).urgent.some((x) => x.name === 'Alarm garage'));
  const k = await page(smokes('unavailable', '80'), {}, '#rooms'); assert.match(k.text('nav'), /Alarm garage is not responding/); assert.ok(!/Smoke/.test(k.text('nav')));
});
test('a line breaks after a comma, and says the same as before', () => {
  assert.equal(N.phrases('28 lit, 4 not responding'), '<span class="ph">28 lit,</span> <span class="ph">4 not responding</span>'); assert.equal(N.phrases('20,4\u00b0'), '20,4\u00b0'); assert.equal(N.phrases('<b>'), '&lt;b&gt;'); assert.equal(N.phrases('<b>, x').includes('<b>'), false); assert.equal(N.phrases(undefined), '');
});

test('a door that is locked but stands open gets no green tick, and other doors do not take it away', () => {
  const door = (name) => ({ 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: name }] }), locks = (over) => { const h = home(over); return S.homeNow(h, {}, { now: NOW }).calm.find((r) => r.id === 'locks'); };
  assert.deepEqual([locks(door('Front door')).ok, locks(door('Front door')).value], [false, 'Locked, but the door is open']); assert.deepEqual([locks(door('Terrace door')).ok, locks(door('Terrace door')).value], [true, 'Locked']);
});
test('what the headline says is not said once more in the row below, but its button and its name for a screen reader stay', () => {
  const html = (over) => { const h = home(over); return H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 0); }, one = html({ 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] });
  assert.ok(!one.includes('<b>Terrace door</b>')); assert.match(one, /aria-label="Terrace door: /); assert.equal(one.split('Terrace door').length - 1, 2, 'the headline and the label');
  const two = html({ 'lock.front': ['unlocked', { friendly_name: 'Front door' }], 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: 'Terrace door' }] }); assert.ok(two.includes('<b>Terrace door</b>'), 'the second is not in the headline');
});
test('a paused player without a title does not say that it plays', () => {
  const said = (s) => S.player(home({ 'media_player.m': [s, { friendly_name: 'Lounge' }] }), {}).title; assert.equal(said('paused'), 'Paused'); assert.equal(said('playing'), 'Playing');
});
test('a door that is locked but open is never part of "the rest is calm"', () => {
  const html = (name) => { const h = home({ 'binary_sensor.d': ['on', { device_class: 'door', friendly_name: name }] }); return H.stateHtml(h, S.homeNow(h, {}, { now: NOW }), 0); };
  assert.ok(html('Terrace door').includes('The rest is calm')); assert.ok(!html('Front door').includes('The rest is calm')); assert.match(html('Front door').replace(/<[^>]*>/g, '').replace(/\s+/g, ' '), /Locked, but the door is open/);
});
